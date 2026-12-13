import { isHex, parseHex, type Rgb, toHex } from "./color.ts";

/** Token types this package understands, as named by the DTCG format. */
export const TOKEN_TYPES = [
  "color",
  "dimension",
  "fontFamily",
  "fontWeight",
  "duration",
  "cubicBezier",
  "number",
] as const;
export type TokenType = (typeof TOKEN_TYPES)[number];

/** The vendor key of design-bedrock's own data in a token's $extensions. */
export const EXTENSION = "dev.design-bedrock";

/** The CSS system colors a token may take in forced-colors mode. */
export const SYSTEM_COLORS = [
  "Canvas",
  "CanvasText",
  "LinkText",
  "VisitedText",
  "ActiveText",
  "ButtonFace",
  "ButtonText",
  "ButtonBorder",
  "Field",
  "FieldText",
  "Highlight",
  "HighlightText",
  "SelectedItem",
  "SelectedItemText",
  "Mark",
  "MarkText",
  "GrayText",
  "AccentColor",
  "AccentColorText",
] as const;

/** The values a token takes under the user's preferences, from $extensions["dev.design-bedrock"]. */
export interface TokenExtensions {
  /** A system color from SYSTEM_COLORS, used in forced-colors mode. Color tokens only. */
  forcedColors?: string;
  /** An alias or a literal of the token's type, used when the user prefers reduced motion. */
  reducedMotion?: unknown;
  /** An alias or a literal of the token's type, used when the user prefers more contrast. */
  contrastMore?: unknown;
}

/** The extensions that replace a token's value under a media query, and that query. */
export const VARIANTS = [
  ["contrastMore", "(prefers-contrast: more)"],
  ["reducedMotion", "(prefers-reduced-motion: reduce)"],
] as const;
export type Variant = (typeof VARIANTS)[number][0];

/** A token read from a file, before its type is known for sure. */
export interface RawToken {
  path: string;
  /** The token's own $type. */
  type: TokenType | undefined;
  /** The $type of the nearest group that sets one. */
  groupType: TokenType | undefined;
  value: unknown;
  description: string | undefined;
  extensions?: TokenExtensions;
}

/** A token whose value is either a literal of its type or an alias such as "{space.4}". */
export interface Token {
  path: string;
  type: TokenType;
  value: unknown;
  description: string | undefined;
  extensions?: TokenExtensions;
}

export type TokenMap = Map<string, Token>;

export interface Resolved {
  type: TokenType;
  value: unknown;
}

export class TokenError extends Error {
  readonly path: string;

  constructor(path: string, message: string) {
    super(path ? `${path}: ${message}` : message);
    this.name = "TokenError";
    this.path = path;
  }
}

const MAX_DEPTH = 32;
const MAX_NAME = 100;
const MAX_TEXT = 300;
const MAX_NUMBER = 1e6;
const MAX_FAMILIES = 32;
/** Tokens and groups in one tree: the base files hold a few hundred. */
const MAX_NODES = 2000;

/** Names double as CSS custom property segments, so only characters safe there are allowed. */
const NAME = /^[A-Za-z0-9_-]+$/;
const ALIAS = /^\{([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)\}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
/** Text that reads like a token path, such as palette.gray.900, written without its braces. */
const PATH_LIKE = /^[A-Za-z][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)+$/;
const QUOTED_HEAD = /^.{0,60}/su;
const EXTENSION_KEYS = new Set(["forcedColors", "reducedMotion", "contrastMore"]);
const EXTENSION_PATH = `$extensions[${JSON.stringify(EXTENSION)}]`;
const GROUP_KEYS = new Set(["$type", "$description", "$extensions", "$deprecated"]);
const TOKEN_KEYS = new Set(["$value", "$type", "$description", "$extensions", "$deprecated"]);
/** Valid in DTCG 2025.10, but not implemented here. */
const UNSUPPORTED_KEYS = new Set(["$root", "$extends", "$ref"]);
const COLOR_KEYS = new Set(["colorSpace", "components", "alpha", "hex"]);

const FONT_WEIGHT_KEYWORDS = new Map<string, number>([
  ["thin", 100],
  ["hairline", 100],
  ["extra-light", 200],
  ["ultra-light", 200],
  ["light", 300],
  ["normal", 400],
  ["regular", 400],
  ["book", 400],
  ["medium", 500],
  ["semi-bold", 600],
  ["demi-bold", 600],
  ["bold", 700],
  ["extra-bold", 800],
  ["ultra-bold", 800],
  ["black", 900],
  ["heavy", 900],
  ["extra-black", 950],
  ["ultra-black", 950],
]);

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Returns the referenced path when the value is an alias like "{color.text.default}". */
export function aliasTarget(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > MAX_TEXT) return undefined;
  return ALIAS.exec(value)?.[1];
}

/**
 * C0 and C1 controls (line breaks, tabs, NUL, ESC…), the Unicode line and paragraph separators,
 * and the bidi embeddings, overrides and isolates that can reorder how text is shown.
 */
function isControl(code: number): boolean {
  return (
    code < 0x20 ||
    (code >= 0x7f && code <= 0x9f) ||
    code === 0x2028 ||
    code === 0x2029 ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069)
  );
}

/** True when the text holds a control character, a line or paragraph separator or a bidi control. */
export function hasControlCharacters(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (isControl(text.charCodeAt(i))) return true;
  }
  return false;
}

/**
 * True for text that is not blank, has at most `max` characters (counted in code points, as JSON
 * Schema counts them), no control or bidi characters and no unpaired surrogates.
 */
export function isSafeText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    // A code point takes at most two UTF-16 units: a cheap bound before counting them.
    value.length <= max * 2 &&
    [...value].length <= max &&
    value.trim() !== "" &&
    value.isWellFormed() &&
    !hasControlCharacters(value)
  );
}

/**
 * Quotes untrusted text for an error message: escaped as a JSON string, with the controls that
 * JSON.stringify leaves alone escaped too, and cut to 60 characters.
 */
export function quoted(text: string): string {
  const head = QUOTED_HEAD.exec(text)?.[0] ?? "";
  const shown = head.length < text.length ? `${head}…` : text;
  return JSON.stringify(shown).replace(/[\u007f-\u2069]/g, (c) => {
    const code = c.charCodeAt(0);
    return isControl(code) ? `\\u${code.toString(16).padStart(4, "0")}` : c;
  });
}

function parseType(value: unknown, path: string): TokenType {
  if (typeof value === "string" && (TOKEN_TYPES as readonly string[]).includes(value)) {
    return value as TokenType;
  }
  const shown = typeof value === "string" ? `${quoted(value)} ` : "";
  throw new TokenError(path, `unsupported $type ${shown}(supported: ${TOKEN_TYPES.join(", ")})`);
}

/** Checks the properties groups and tokens share, and returns the description. */
function readMetadata(node: Record<string, unknown>, path: string): string | undefined {
  const { $description, $extensions, $deprecated } = node;
  if ($extensions !== undefined && !isPlainObject($extensions)) {
    throw new TokenError(path, "$extensions must be an object");
  }
  if (
    $deprecated !== undefined &&
    typeof $deprecated !== "boolean" &&
    !isSafeText($deprecated, MAX_TEXT)
  ) {
    throw new TokenError(
      path,
      `$deprecated must be true, false or a reason of 1 to ${MAX_TEXT} characters with no control characters`,
    );
  }
  if ($description === undefined) return undefined;
  if (!isSafeText($description, MAX_TEXT)) {
    throw new TokenError(
      path,
      `$description must be text of 1 to ${MAX_TEXT} characters with no control characters`,
    );
  }
  return $description;
}

function checkForcedColors(value: unknown, path: string): asserts value is string {
  if (typeof value === "string" && (SYSTEM_COLORS as readonly string[]).includes(value)) return;
  let shown = "";
  if (typeof value === "string") {
    const match = SYSTEM_COLORS.find((name) => name.toLowerCase() === value.toLowerCase());
    shown = match
      ? `${quoted(value)} is written ${quoted(match)}; `
      : `${quoted(value)} is not a system color; `;
  }
  throw new TokenError(
    path,
    `${EXTENSION_PATH}.forcedColors: ${shown}use one of ${SYSTEM_COLORS.join(", ")}`,
  );
}

/** Reads design-bedrock's own extensions; other vendors' keys are left alone. */
function readExtensions(extensions: unknown, path: string): TokenExtensions | undefined {
  if (!isPlainObject(extensions) || !Object.hasOwn(extensions, EXTENSION)) return undefined;
  const own = extensions[EXTENSION];
  if (!isPlainObject(own)) {
    throw new TokenError(
      path,
      `${EXTENSION_PATH} must be an object with forcedColors, reducedMotion or contrastMore`,
    );
  }
  for (const key of Object.keys(own)) {
    if (!EXTENSION_KEYS.has(key)) {
      throw new TokenError(
        path,
        `${EXTENSION_PATH}: ${quoted(key)} is not a design-bedrock extension (use forcedColors, reducedMotion or contrastMore)`,
      );
    }
  }
  const { forcedColors, reducedMotion, contrastMore } = own;
  const read: TokenExtensions = {};
  if (forcedColors !== undefined) {
    checkForcedColors(forcedColors, path);
    read.forcedColors = forcedColors;
  }
  if (reducedMotion !== undefined) read.reducedMotion = reducedMotion;
  if (contrastMore !== undefined) read.contrastMore = contrastMore;
  return read;
}

function unknownProperty(key: string, kind: "group" | "token"): string {
  return UNSUPPORTED_KEYS.has(key)
    ? `${quoted(key)} is not supported in design-bedrock themes`
    : `unknown ${kind} property ${quoted(key)}`;
}

/**
 * Walks a DTCG tree and lists its tokens, with their own $type and their nearest group's. `root`
 * is the tree's place in the theme, put before every path, such as "components".
 */
export function flattenTree(tree: unknown, root = ""): RawToken[] {
  const tokens: RawToken[] = [];
  let nodes = 0;
  const walk = (
    node: unknown,
    path: string,
    groupType: TokenType | undefined,
    depth: number,
  ): void => {
    if (depth > MAX_DEPTH) {
      throw new TokenError(path, `is nested too deeply (at most ${MAX_DEPTH} levels)`);
    }
    if (++nodes > MAX_NODES) {
      throw new TokenError(root, `a token tree holds at most ${MAX_NODES} tokens and groups`);
    }
    if (!isPlainObject(node)) throw new TokenError(path, "expected a group or a token object");
    if (Object.hasOwn(node, "$value")) {
      if (depth === 0) throw new TokenError(root, "the root of a token file must be a group");
      for (const key of Object.keys(node)) {
        if (!TOKEN_KEYS.has(key)) throw new TokenError(path, unknownProperty(key, "token"));
      }
      const token: RawToken = {
        path,
        type: node.$type === undefined ? undefined : parseType(node.$type, path),
        groupType,
        value: node.$value,
        description: readMetadata(node, path),
      };
      const extensions = readExtensions(node.$extensions, path);
      if (extensions) token.extensions = extensions;
      tokens.push(token);
      return;
    }
    const type = node.$type === undefined ? groupType : parseType(node.$type, path);
    readMetadata(node, path);
    if (isPlainObject(node.$extensions) && Object.hasOwn(node.$extensions, EXTENSION)) {
      throw new TokenError(
        path,
        `${EXTENSION_PATH} goes on a token, next to its $value; a group cannot hold it`,
      );
    }
    const children: string[] = [];
    for (const key of Object.keys(node)) {
      if (!key.startsWith("$")) children.push(key);
      else if (!GROUP_KEYS.has(key)) throw new TokenError(path, unknownProperty(key, "group"));
    }
    // A token object that lost its $value would otherwise be read as a group.
    if (
      depth > 0 &&
      (node.$type !== undefined || node.$description !== undefined) &&
      (children.length === 0 || children.some((key) => !isPlainObject(node[key])))
    ) {
      throw new TokenError(
        path,
        'has no $value: a token keeps its value in "$value", and a group holds tokens or groups',
      );
    }
    for (const key of children) {
      if (key.length > MAX_NAME || !NAME.test(key)) {
        throw new TokenError(
          path,
          `invalid name ${quoted(key)}: use up to ${MAX_NAME} letters, digits, "-" or "_"`,
        );
      }
      walk(node[key], path ? `${path}.${key}` : key, type, depth + 1);
    }
  };
  walk(tree, root, undefined, 0);
  return tokens;
}

/**
 * Gives every token its type, in the order DTCG 2025.10 sets: its own $type, else the type of
 * the token it references, else its nearest group's $type.
 * `context` holds tokens defined elsewhere that aliases may point to. A reference to a token
 * that is in neither (such as a palette step a theme generates later) takes the group's $type,
 * and resolveAll checks it once every token is known.
 */
export function toTokenMap(raws: RawToken[], context: TokenMap = new Map()): TokenMap {
  const byPath = new Map<string, RawToken>();
  for (const raw of raws) {
    if (byPath.has(raw.path) || context.has(raw.path)) {
      throw new TokenError(raw.path, "is defined more than once");
    }
    byPath.set(raw.path, raw);
  }
  const typeOf = (raw: RawToken, chain: string[]): TokenType => {
    if (raw.type) return raw.type;
    const target = aliasTarget(raw.value);
    if (target !== undefined) {
      const known = context.get(target);
      if (known) return known.type;
      const referenced = byPath.get(target);
      if (referenced) {
        const next = [...chain, raw.path];
        if (next.includes(target)) {
          throw new TokenError(raw.path, `circular reference: ${[...next, target].join(" → ")}`);
        }
        return typeOf(referenced, next);
      }
    }
    if (raw.groupType) return raw.groupType;
    if (target !== undefined) {
      throw new TokenError(raw.path, `references unknown token {${target}}`);
    }
    throw new TokenError(raw.path, "has no $type (set it on the token or a parent group)");
  };
  const map: TokenMap = new Map();
  for (const raw of raws) {
    const token: Token = {
      path: raw.path,
      type: typeOf(raw, []),
      value: raw.value,
      description: raw.description,
    };
    if (raw.extensions) token.extensions = raw.extensions;
    map.set(raw.path, token);
  }
  return map;
}

/**
 * Follows aliases to literal values and validates each literal against its type, then checks
 * each token's design-bedrock extensions against its type and the other tokens.
 */
export function resolveAll(tokens: TokenMap): Map<string, Resolved> {
  const done = new Map<string, Resolved>();
  const resolve = (path: string, chain: string[]): Resolved => {
    const cached = done.get(path);
    if (cached) return cached;
    if (chain.includes(path)) {
      throw new TokenError(chain[0] ?? path, `circular reference: ${[...chain, path].join(" → ")}`);
    }
    const token = tokens.get(path);
    if (!token) throw new TokenError(chain.at(-1) ?? path, `references unknown token {${path}}`);
    const target = aliasTarget(token.value);
    let result: Resolved;
    if (target) {
      const referenced = resolve(target, [...chain, path]);
      if (referenced.type !== token.type) {
        throw new TokenError(
          path,
          `is a ${token.type} token but references {${target}}, which is ${referenced.type}`,
        );
      }
      result = referenced;
    } else {
      validateValue(token.type, token.value, path);
      result = { type: token.type, value: token.value };
    }
    done.set(path, result);
    return result;
  };
  for (const path of tokens.keys()) resolve(path, []);
  for (const token of tokens.values()) checkExtensions(token, done);
  assertNoVariantCycles([tokens]);
  return done;
}

function checkExtensions(token: Token, resolved: Map<string, Resolved>): void {
  if (!token.extensions) return;
  const { path, type } = token;
  const { forcedColors } = token.extensions;
  if (forcedColors !== undefined) {
    checkForcedColors(forcedColors, path);
    if (type !== "color") {
      throw new TokenError(
        path,
        `${EXTENSION_PATH}.forcedColors only applies to color tokens, and this is a ${type} token`,
      );
    }
  }
  for (const [variant] of VARIANTS) {
    const value = token.extensions[variant];
    if (value === undefined) continue;
    const where = `${EXTENSION_PATH}.${variant}`;
    const target = aliasTarget(value);
    if (target === undefined) {
      validateValue(type, value, path, where);
      continue;
    }
    const referenced = resolved.get(target);
    if (!referenced) throw new TokenError(path, `${where} references unknown token {${target}}`);
    if (referenced.type !== type) {
      throw new TokenError(
        path,
        `${where} references {${target}}, which is ${referenced.type}; a ${type} token needs a ${type}`,
      );
    }
  }
}

/**
 * Under each preference's media query, the variables of tokens with that extension hold it
 * instead of their value, and every other token keeps its value. Fails when those references
 * make a loop, which would leave every variable in it invalid. Pass the tokens of every mode:
 * a mode color is one variable holding all modes in light-dark(), and each var() in it counts.
 */
export function assertNoVariantCycles(maps: readonly TokenMap[]): void {
  for (const [variant, media] of VARIANTS) {
    const references = new Map<string, Set<string>>();
    const changed = new Set<string>();
    for (const map of maps) {
      for (const token of map.values()) {
        const own = token.extensions?.[variant];
        if (own !== undefined) changed.add(token.path);
        const target = aliasTarget(own ?? token.value);
        if (target === undefined) continue;
        const targets = references.get(token.path) ?? new Set<string>();
        targets.add(target);
        references.set(token.path, targets);
      }
    }
    if (changed.size === 0) continue;
    const done = new Set<string>();
    const chain: string[] = [];
    const visit = (path: string): void => {
      if (done.has(path)) return;
      const start = chain.indexOf(path);
      if (start !== -1) {
        const cycle = [...chain.slice(start), path];
        const culprit = cycle.find((step) => changed.has(step));
        const steps = cycle.join(" → ");
        throw culprit === undefined
          ? new TokenError(path, `circular reference: ${steps}`)
          : new TokenError(
              culprit,
              `${EXTENSION_PATH}.${variant} makes a circular reference under ${media}: ${steps}; point it at a token that does not lead back to ${culprit}`,
            );
      }
      chain.push(path);
      for (const target of references.get(path) ?? []) visit(target);
      chain.pop();
      done.add(path);
    };
    for (const path of references.keys()) visit(path);
  }
}

function isBoundedNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= MAX_NUMBER;
}

function hasUnit(
  value: unknown,
  units: readonly string[],
): value is { value: number; unit: string } {
  return (
    isPlainObject(value) &&
    Object.keys(value).length === 2 &&
    isBoundedNumber(value.value) &&
    typeof value.unit === "string" &&
    units.includes(value.unit)
  );
}

function isUnitInterval(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 1;
}

/** The array form of a font family written as one text with commas, for an error message. */
function familyList(names: string[]): string {
  const parts = names
    .flatMap((name) => name.split(","))
    .map((part) =>
      part
        .trim()
        .replace(/^(["'])(.*)\1$/s, "$2")
        .trim(),
    )
    .filter((part) => part !== "");
  return `[${parts.map(quoted).join(", ")}]`;
}

/**
 * Throws a TokenError when a literal value does not match its token type. `where` names the
 * property that holds the value when it is not the token's $value.
 */
export function validateValue(type: TokenType, value: unknown, path: string, where = ""): void {
  const fail = (message: string): never => {
    throw new TokenError(path, where ? `${where}: ${message}` : message);
  };
  if (
    typeof value === "string" &&
    type !== "fontFamily" &&
    value.length <= MAX_TEXT &&
    PATH_LIKE.test(value)
  ) {
    fail(`${quoted(value)} is text, not a ${type}; did you mean ${quoted(`{${value}}`)}?`);
  }
  switch (type) {
    case "color": {
      if (typeof value === "string") {
        if (isHex(value)) {
          fail(
            `a color is an object, not text: write ${JSON.stringify(rgbToDtcg(parseHex(value)))}`,
          );
        }
        fail(
          'a color is an object such as {"colorSpace": "srgb", "components": [0.2, 0.4, 0.8], "hex": "#3366cc"}, not text',
        );
      }
      if (!isPlainObject(value)) {
        fail("a color must be an object");
        return;
      }
      for (const key of Object.keys(value)) {
        if (!COLOR_KEYS.has(key)) fail(`unknown color property ${quoted(key)}`);
      }
      if (value.colorSpace !== "srgb") fail('only the "srgb" color space is supported');
      const { components, alpha, hex } = value;
      if (
        !Array.isArray(components) ||
        components.length !== 3 ||
        !components.every((c) => c === "none" || isUnitInterval(c))
      ) {
        fail("components must be three numbers between 0 and 1");
      }
      if (alpha !== undefined && !isUnitInterval(alpha)) fail("alpha must be between 0 and 1");
      if (hex !== undefined && !(typeof hex === "string" && HEX.test(hex))) {
        fail("hex must be a six-digit color such as #3366cc");
      }
      if (typeof hex === "string") {
        const made = toHex({ ...dtcgToRgb(value), alpha: 1 });
        if (made !== hex.toLowerCase()) {
          fail(
            `hex ${quoted(hex)} does not match components ${JSON.stringify(components)}, which make ${quoted(made)}: if the components are right, change hex to ${quoted(made)}; if hex is right, fix the components`,
          );
        }
      }
      return;
    }
    case "dimension":
      if (!hasUnit(value, ["px", "rem"])) {
        fail(
          `a dimension is {"value": <number from -${MAX_NUMBER} to ${MAX_NUMBER}>, "unit": "px" | "rem"}`,
        );
      }
      return;
    case "duration":
      if (!hasUnit(value, ["ms", "s"]) || value.value < 0) {
        fail(`a duration is {"value": <number from 0 to ${MAX_NUMBER}>, "unit": "ms" | "s"}`);
      }
      return;
    case "fontFamily": {
      const names: unknown[] = Array.isArray(value) ? value : [value];
      if (names.length > MAX_FAMILIES) {
        fail(
          `a font family list holds at most ${MAX_FAMILIES} names; this one has ${names.length}`,
        );
      }
      const texts = names.filter(
        (name): name is string => typeof name === "string" && name.length <= MAX_TEXT,
      );
      if (texts.length === names.length && texts.some((name) => name.includes(","))) {
        fail(
          `each font family is its own name: write them as a list, such as ${familyList(texts)}`,
        );
      }
      if (
        !isSafeText(value, MAX_NAME) &&
        !(
          Array.isArray(value) &&
          value.length > 0 &&
          value.every((name) => isSafeText(name, MAX_NAME))
        )
      ) {
        fail(
          `a font family is a name or a list of names, each up to ${MAX_NAME} characters with no control characters`,
        );
      }
      return;
    }
    case "fontWeight":
      if (
        !(typeof value === "number" && value >= 1 && value <= 1000) &&
        !(typeof value === "string" && FONT_WEIGHT_KEYWORDS.has(value))
      ) {
        fail("a font weight is a number from 1 to 1000 or a keyword such as bold");
      }
      return;
    case "cubicBezier":
      if (
        !Array.isArray(value) ||
        value.length !== 4 ||
        !value.every(isBoundedNumber) ||
        !isUnitInterval(value[0]) ||
        !isUnitInterval(value[2])
      ) {
        fail(
          `a cubic Bézier is [x1, y1, x2, y2] with x1 and x2 between 0 and 1, and y1 and y2 from -${MAX_NUMBER} to ${MAX_NUMBER}`,
        );
      }
      return;
    case "number":
      if (!isBoundedNumber(value)) fail(`must be a number from -${MAX_NUMBER} to ${MAX_NUMBER}`);
      return;
  }
}

export function fontWeightNumber(value: number | string): number {
  return typeof value === "number" ? value : (FONT_WEIGHT_KEYWORDS.get(value) ?? 400);
}

/** Reads an already validated DTCG color; "none" components count as 0. */
export function dtcgToRgb(value: unknown): Rgb {
  const color = value as { components: (number | "none")[]; alpha?: number };
  const [r, g, b] = color.components.map((c) => (c === "none" ? 0 : c));
  return { r: r ?? 0, g: g ?? 0, b: b ?? 0, alpha: color.alpha ?? 1 };
}

export function rgbToDtcg(color: Rgb): Record<string, unknown> {
  const round = (v: number) => Math.round(v * 10000) / 10000;
  const r = round(color.r);
  const g = round(color.g);
  const b = round(color.b);
  return {
    colorSpace: "srgb",
    components: [r, g, b],
    ...(color.alpha < 1 ? { alpha: round(color.alpha) } : {}),
    hex: toHex({ r, g, b, alpha: 1 }),
  };
}

/** The name a typo away from `path`: the closest within a few edits, the first on a tie. */
export function closestPath(path: string, candidates: string[]): string | undefined {
  const limit = Math.min(3, Math.max(1, Math.floor(path.length / 6)));
  let best: string | undefined;
  let bestDistance = limit + 1;
  for (const candidate of candidates) {
    // Paths whose lengths differ by more than the limit cannot be closer, so long input is cheap.
    if (Math.abs(candidate.length - path.length) >= bestDistance) continue;
    const distance = editDistance(path, candidate);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/** Insertions, deletions, substitutions and swaps of neighbors that turn `a` into `b`. */
function editDistance(a: string, b: string): number {
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let distance = Math.min(
        (previous[j] as number) + 1,
        (current[j - 1] as number) + 1,
        (previous[j - 1] as number) + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        distance = Math.min(distance, (before[j - 2] as number) + 1);
      }
      current.push(distance);
    }
    before = previous;
    previous = current;
  }
  return previous[b.length] as number;
}
