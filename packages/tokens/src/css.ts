import { toHex } from "./color.ts";
import {
  aliasTarget,
  assertNoVariantCycles,
  dtcgToRgb,
  fontWeightNumber,
  isPlainObject,
  SYSTEM_COLORS,
  type Token,
  TokenError,
  type TokenType,
  VARIANTS,
  type Variant,
} from "./dtcg.ts";
import { MODES, type TokenSet, tokensForMode } from "./token-set.ts";

export const CSS_PREFIX = "--bd-";

const PATH = /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/;

/** The CSS custom property of a token: "color.text.default" → "--bd-color-text-default". */
export function cssVar(path: string): string {
  if (!PATH.test(path)) {
    throw new TokenError(
      path,
      'a token path is names of letters, digits, "-" and "_" joined by dots',
    );
  }
  return `${CSS_PREFIX}${path.replaceAll(".", "-")}`;
}

const IDENTIFIER = /^-?[A-Za-z_][A-Za-z0-9_-]*$/;

/** Unquoted, these would be read as keywords instead of a family name. */
const RESERVED_FAMILY_NAMES = new Set([
  "initial",
  "inherit",
  "unset",
  "revert",
  "revert-layer",
  "default",
]);

/**
 * Family names are the only free text that reaches the CSS, so they are written as escaped
 * strings: a theme from a shared link cannot close the declaration or the style element.
 */
function fontFamily(name: string): string {
  if (IDENTIFIER.test(name) && !RESERVED_FAMILY_NAMES.has(name.toLowerCase())) return name;
  const escaped = name.replace(/[\\"<>{};\p{Cc}]/gu, (c) => `\\${c.charCodeAt(0).toString(16)} `);
  return `"${escaped}"`;
}

function number(value: number): string {
  const rounded = Math.round(value * 10000) / 10000;
  return String(Number.isFinite(rounded) ? rounded : value);
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const UNITS: Record<"dimension" | "duration", readonly string[]> = {
  dimension: ["px", "rem"],
  duration: ["ms", "s"],
};

const EXPECTED: Record<TokenType, string> = {
  color: 'an object such as {"colorSpace": "srgb", "components": [0.2, 0.4, 0.8]}',
  dimension: '{"value": <number>, "unit": "px" | "rem"}',
  duration: '{"value": <number>, "unit": "ms" | "s"}',
  fontFamily: "a name or a list of names",
  fontWeight: "a number or a keyword such as bold",
  cubicBezier: "four numbers [x1, y1, x2, y2]",
  number: "a finite number",
};

function literal(type: TokenType, value: unknown): string | undefined {
  switch (type) {
    case "color": {
      if (!isPlainObject(value) || !Array.isArray(value.components)) return undefined;
      const hex = toHex(dtcgToRgb(value));
      return /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/.test(hex) ? hex : undefined;
    }
    case "dimension":
    case "duration": {
      if (!isPlainObject(value)) return undefined;
      const { value: amount, unit } = value;
      return isFiniteNumber(amount) && typeof unit === "string" && UNITS[type].includes(unit)
        ? `${number(amount)}${unit}`
        : undefined;
    }
    case "fontFamily": {
      const names: unknown[] = Array.isArray(value) ? value : [value];
      return names.length > 0 && names.every((name): name is string => typeof name === "string")
        ? names.map(fontFamily).join(", ")
        : undefined;
    }
    case "fontWeight": {
      const weight =
        typeof value === "number" || typeof value === "string" ? fontWeightNumber(value) : NaN;
      return isFiniteNumber(weight) ? String(weight) : undefined;
    }
    case "cubicBezier":
      return Array.isArray(value) && value.length === 4 && value.every(isFiniteNumber)
        ? `cubic-bezier(${value.map(number).join(", ")})`
        : undefined;
    case "number":
      return isFiniteNumber(value) ? number(value) : undefined;
  }
}

/**
 * Writes a literal token value as CSS. Tokens are validated when they are read; these checks
 * make sure that a value passed here directly still cannot write anything but its type.
 */
export function cssValue(type: TokenType, value: unknown, path = ""): string {
  const css = literal(type, value);
  if (css === undefined) throw new TokenError(path, `a ${type} must be ${EXPECTED[type]}`);
  return css;
}

function reference(token: Token, value: unknown = token.value): string {
  const target = aliasTarget(value);
  return target ? `var(${cssVar(target)})` : cssValue(token.type, value, token.path);
}

// localeCompare with options builds a collator on every call, which made sorting the slowest step.
const byPath = new Intl.Collator("en", { numeric: true }).compare;

/**
 * The declarations of every token, or with a variant only those of the tokens that set it, a
 * mode color taking its usual value in the modes that do not.
 */
function declarations(set: TokenSet, variant?: Variant): string[] {
  const lines: string[] = [];
  for (const path of [...set.shared.keys()].sort(byPath)) {
    const token = set.shared.get(path) as Token;
    if (!variant) {
      lines.push(`${cssVar(path)}: ${reference(token)};`);
      continue;
    }
    const value = token.extensions?.[variant];
    if (value === undefined) continue;
    const target = aliasTarget(value);
    if (target && MODES.some((mode) => set.modes[mode].has(target))) {
      throw new TokenError(
        path,
        `is the same in both modes, so its ${variant} cannot reference {${target}}, which changes with the mode; reference a token that is the same in both modes`,
      );
    }
    lines.push(`${cssVar(path)}: ${reference(token, value)};`);
  }
  for (const path of [...set.modes.light.keys()].sort(byPath)) {
    const light = set.modes.light.get(path) as Token;
    const dark = set.modes.dark.get(path) as Token;
    const own = (token: Token) => (variant ? token.extensions?.[variant] : undefined);
    if (variant && own(light) === undefined && own(dark) === undefined) continue;
    const lightValue = reference(light, own(light) ?? light.value);
    const darkValue = reference(dark, own(dark) ?? dark.value);
    const value = lightValue === darkValue ? lightValue : `light-dark(${lightValue}, ${darkValue})`;
    lines.push(`${cssVar(path)}: ${value};`);
  }
  return lines;
}

function systemColor(path: string, value: unknown): string {
  if (typeof value !== "string" || !(SYSTEM_COLORS as readonly string[]).includes(value)) {
    throw new TokenError(
      path,
      `forcedColors must be a CSS system color: ${SYSTEM_COLORS.join(", ")}`,
    );
  }
  return value;
}

function forcedColorDeclarations(set: TokenSet): string[] {
  const lines: string[] = [];
  for (const path of [...set.shared.keys()].sort(byPath)) {
    const value = set.shared.get(path)?.extensions?.forcedColors;
    if (value !== undefined) lines.push(`${cssVar(path)}: ${systemColor(path, value)};`);
  }
  for (const path of [...set.modes.light.keys()].sort(byPath)) {
    const light = set.modes.light.get(path)?.extensions?.forcedColors;
    const dark = set.modes.dark.get(path)?.extensions?.forcedColors;
    if (light !== undefined && dark !== undefined && light !== dark) {
      throw new TokenError(
        path,
        `forcedColors is ${systemColor(path, light)} in light mode and ${systemColor(path, dark)} in dark mode; forced colors ignore the mode, so give both the same system color`,
      );
    }
    const value = light ?? dark;
    if (value !== undefined) lines.push(`${cssVar(path)}: ${systemColor(path, value)};`);
  }
  return lines;
}

/** Fails when two token paths would produce the same custom property name. */
export function assertUniqueCssNames(set: TokenSet): void {
  const seen = new Map<string, string>();
  for (const path of [...set.shared.keys(), ...set.modes.light.keys()]) {
    const name = cssVar(path);
    const other = seen.get(name);
    if (other !== undefined && other !== path) {
      throw new TokenError(path, `has the same CSS name as ${other} (${name})`);
    }
    seen.set(name, path);
  }
}

/** The theme name as it can appear inside a comment: no character can end it or the style. */
function headerTitle(name: string): string {
  const kept = name
    .replace(/[^\p{L}\p{N} ._,()'&+-]/gu, "")
    .replace(/ {2,}/g, " ")
    .trim();
  return Array.from(kept).slice(0, 80).join("").trim();
}

const SELECTOR_CHARACTERS = /^[\p{L}\p{N} _.#:*>+~,=^$|()[\]-]+$/u;

function isBalanced(text: string): boolean {
  const closers: string[] = [];
  for (const c of text) {
    if (c === "(") closers.push(")");
    else if (c === "[") closers.push("]");
    else if ((c === ")" || c === "]") && closers.pop() !== c) return false;
  }
  return closers.length === 0;
}

/**
 * Selectors are built only from characters that cannot start a string, comment, escape, block,
 * at-rule or tag, so a selector can never reach past its own rule.
 */
function checkSelector(selector: string): string {
  if (
    selector.trim() === "" ||
    selector.length > 200 ||
    !SELECTOR_CHARACTERS.test(selector) ||
    !isBalanced(selector)
  ) {
    throw new Error(
      "invalid selector: use 1 to 200 letters, digits, spaces and - _ . # : * > + ~ , = ^ $ |, with ( ) and [ ] balanced; attribute values go without quotes, as in [data-theme=acme]",
    );
  }
  return selector;
}

export interface CssOptions {
  /** Theme name, written in the file header. */
  name: string;
  /**
   * Element the variables are defined on (default ":root"), e.g. a preview container. Letters,
   * digits, spaces, - _ . # : * > + ~ , = ^ $ | and balanced ( ) [ ]; no quotes.
   */
  selector?: string;
}

/** Declared first, so the layers of every design-bedrock package keep this order. */
export const LAYER_ORDER =
  "@layer bedrock.tokens, bedrock.base, bedrock.components, bedrock.utilities;";

/** The declarations of one component's tokens, written on the component itself. */
export interface ComponentRule {
  /** The component's name: its root class is `.bd-<name>`. */
  component: string;
  declarations: string[];
}

const COMPONENT_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/**
 * The elements of a component inside the theme's scope, or on it. Without a selector, or with
 * :root, every element of the component.
 */
function componentScope(component: string, selector: string | undefined): string {
  if (!COMPONENT_NAME.test(component)) throw new Error(`invalid component name ${component}`);
  const own = `:where(.bd-${component})`;
  if (selector === undefined || selector === ":root") return own;
  const scope = `:where(${checkSelector(selector)})`;
  return `${scope} ${own}, ${scope}${own}`;
}

/**
 * Writes every token as a custom property inside the `bedrock.tokens` cascade layer, so any
 * unlayered style in a project wins without !important. Mode colors use light-dark(), which
 * follows `color-scheme`: the system setting by default, or `data-bd-mode` on any element.
 * Tokens with design-bedrock extensions are declared again under the matching media query.
 * `components` hold the component tokens a theme sets (resolveComponents). They are declared on
 * the component's own elements, so an alias is computed there: one that points at a control
 * token follows the `data-bd-size` scope the component is in.
 */
export function toCss(
  set: TokenSet,
  options: CssOptions,
  components: readonly ComponentRule[] = [],
): string {
  const scope = `:where(${checkSelector(options.selector ?? ":root")})`;
  assertUniqueCssNames(set);
  assertNoVariantCycles(MODES.map((mode) => tokensForMode(set, mode)));
  const rule = (lines: string[], indent: string) => [
    `${indent}${scope} {`,
    ...lines.map((line) => `${indent}  ${line}`),
    `${indent}}`,
  ];
  const media = (query: string, lines: string[]) =>
    lines.length === 0 ? [] : [`  @media ${query} {`, ...rule(lines, "    "), "  }"];
  const header = ["design-bedrock tokens", headerTitle(options.name), "generated file, do not edit"]
    .filter(Boolean)
    .join(" · ");
  // The scope rules have no specificity, so a data-bd-mode on the scoped element itself wins,
  // and a data-bd-mode on an ancestor is inherited instead of being reset to the system setting.
  // A variable declared again on the same element also changes every alias declared there, so
  // the media blocks reach the tokens that reference the ones they change.
  return [
    `/* ${header} */`,
    LAYER_ORDER,
    "@layer bedrock.tokens {",
    ...rule(declarations(set), "  "),
    ...components.flatMap(({ component, declarations: lines }) => [
      `  ${componentScope(component, options.selector)} {`,
      ...lines.map((line) => `    ${line}`),
      "  }",
    ]),
    `  ${scope}:not(:where([data-bd-mode="light"] *, [data-bd-mode="dark"] *)) {`,
    "    color-scheme: light dark;",
    "  }",
    '  [data-bd-mode="light"] {',
    "    color-scheme: light;",
    "  }",
    '  [data-bd-mode="dark"] {',
    "    color-scheme: dark;",
    "  }",
    ...VARIANTS.flatMap(([variant, query]) => media(query, declarations(set, variant))),
    ...media("(forced-colors: active)", forcedColorDeclarations(set)),
    "}",
    "",
  ].join("\n");
}
