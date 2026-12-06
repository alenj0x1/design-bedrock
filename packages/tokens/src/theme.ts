import { contrastRatio, parseHex, type Rgb } from "./color.ts";
import { over } from "./contrast.ts";
import {
  aliasTarget,
  dtcgToRgb,
  flattenTree,
  isPlainObject,
  isSafeText,
  quoted,
  type RawToken,
  resolveAll,
  rgbToDtcg,
  TokenError,
  type TokenMap,
} from "./dtcg.ts";
import { generatePalette, PALETTE_STEPS, seedStates } from "./palette.ts";
import { MODES, type Mode, type TokenSet, tokensForMode } from "./token-set.ts";

/** The roles a theme gives a seed color to. */
export const COLOR_ROLES = ["accent", "danger", "warning", "success"] as const;
export type ColorRole = (typeof COLOR_ROLES)[number];

/** Roles with solid colors: the seeded ones and neutral, whose solids are grays. */
const SOLID_ROLES = [...COLOR_ROLES, "neutral"] as const;
type SolidRole = (typeof SOLID_ROLES)[number];
const SOLID_STATES = ["solid", "solid-hover", "solid-active"] as const;
/** Solid colors get darker under the pointer in light mode and lighter in dark mode. */
const SEED_STATES: Record<Mode, readonly string[]> = {
  light: ["seed", "seed-darker", "seed-darkest"],
  dark: ["seed", "seed-lighter", "seed-lightest"],
};

/** WCAG 2.2: 4.5:1 for text, 3:1 for a control against what is around it. */
const TEXT_CONTRAST = 4.5;
const CONTROL_CONTRAST = 3;
/** Hover and active differ at least as much as the soft states do (steps 100, 150, 200). */
const STATE_CONTRAST = 1.075;

/** A theme: a name, seed colors for the palettes, and overrides of existing tokens. */
export interface Theme {
  name: string;
  colors: Partial<Record<ColorRole, string>>;
  tokens: RawToken[];
  modes: Record<Mode, RawToken[]>;
}

const THEME_KEYS = new Set(["$schema", "name", "version", "colors", "tokens", "modes"]);
const SEED = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Validates a theme document (for example a parsed theme.json) and reads it. */
export function parseTheme(input: unknown): Theme {
  if (!isPlainObject(input)) throw new TokenError("", "a theme must be a JSON object");
  for (const key of Object.keys(input)) {
    if (!THEME_KEYS.has(key)) throw new TokenError("", `${quoted(key)} is not a theme property`);
  }
  const { $schema, name, version, colors, tokens, modes } = input;
  if ($schema !== undefined && typeof $schema !== "string") {
    throw new TokenError("$schema", "must be text: the address of the theme schema");
  }
  if (!isSafeText(name, 80)) {
    throw new TokenError("name", "must be text of 1 to 80 characters, without control characters");
  }
  if (version !== undefined && version !== 1) {
    throw new TokenError("version", "only version 1 is supported");
  }

  const seeds: Partial<Record<ColorRole, string>> = {};
  if (colors !== undefined) {
    if (!isPlainObject(colors)) throw new TokenError("colors", "must be an object");
    for (const [role, seed] of Object.entries(colors)) {
      if (!(COLOR_ROLES as readonly string[]).includes(role)) {
        throw new TokenError(
          "colors",
          `${quoted(role)} is not a color role (${COLOR_ROLES.join(", ")})`,
        );
      }
      if (typeof seed !== "string" || !SEED.test(seed)) {
        throw new TokenError(`colors.${role}`, "must be a hex color such as #3b6fd4");
      }
      seeds[role as ColorRole] = seed;
    }
  }

  const modeTokens: Record<Mode, RawToken[]> = { light: [], dark: [] };
  if (modes !== undefined) {
    if (!isPlainObject(modes)) throw new TokenError("modes", "must be an object");
    for (const [mode, tree] of Object.entries(modes)) {
      if (!(MODES as readonly string[]).includes(mode)) {
        throw new TokenError("modes", `${quoted(mode)} is not a mode (${MODES.join(", ")})`);
      }
      modeTokens[mode as Mode] = flattenTree(tree);
    }
  }

  return {
    name,
    colors: seeds,
    tokens: tokens === undefined ? [] : flattenTree(tokens),
    modes: modeTokens,
  };
}

/**
 * Applies a theme to the base tokens: generates a palette for every color role, replaces the
 * values the theme overrides, draws solid colors in the exact seed where it reads well, then
 * picks the most readable text color for each solid color.
 */
export function applyTheme(
  base: TokenSet,
  theme: Theme,
  fallbackColors: Record<ColorRole, string>,
): TokenSet {
  const shared: TokenMap = new Map(base.shared);
  const addColor = (path: string, color: Rgb, description?: string) =>
    shared.set(path, { path, type: "color", value: rgbToDtcg(color), description });
  for (const role of COLOR_ROLES) {
    const seed = parseHex(theme.colors[role] ?? fallbackColors[role]);
    const palette = generatePalette(seed);
    for (const step of PALETTE_STEPS) addColor(`palette.${role}.${step}`, palette[step]);
    const darker = seedStates(seed, "darker");
    const lighter = seedStates(seed, "lighter");
    const seedPath = `palette.${role}.seed`;
    addColor(seedPath, seed, `The ${role} seed color, exactly as the theme gives it.`);
    addColor(`${seedPath}-darker`, darker.hover, `${seedPath} a step darker, for hover.`);
    addColor(`${seedPath}-darkest`, darker.active, `${seedPath} two steps darker, for active.`);
    addColor(`${seedPath}-lighter`, lighter.hover, `${seedPath} a step lighter, for hover.`);
    addColor(`${seedPath}-lightest`, lighter.active, `${seedPath} two steps lighter, for active.`);
  }
  const set: TokenSet = {
    shared,
    modes: { light: new Map(base.modes.light), dark: new Map(base.modes.dark) },
  };

  override(set, theme.tokens, undefined);
  for (const mode of MODES) override(set, theme.modes[mode], mode);

  for (const mode of MODES) {
    useSeeds(set, theme, mode);
    pickTextOnSolids(set, theme, mode);
  }
  return set;
}

type ColorLookup = (path: string) => Rgb | undefined;

function colorsIn(set: TokenSet, mode: Mode): ColorLookup {
  const resolved = resolveAll(tokensForMode(set, mode));
  return (path) => {
    const token = resolved.get(path);
    return token?.type === "color" ? dtcgToRgb(token.value) : undefined;
  };
}

function themeSets(theme: Theme, mode: Mode, path: string): boolean {
  return theme.modes[mode].some((token) => token.path === path);
}

/**
 * Points a role's solid colors at its seed tokens in this mode when the seed works as a solid:
 * its text reaches 4.5:1 on every state, the seed reaches 3:1 against the page, and hover and
 * active can be told apart. A theme that sets any of the role's solid colors in this mode keeps
 * them.
 */
function useSeeds(set: TokenSet, theme: Theme, mode: Mode): void {
  const color = colorsIn(set, mode);
  const canvas = color("color.bg.canvas");
  if (!canvas) return;
  const surface = color("color.bg.surface");
  const page = surface ? [canvas, over(surface, canvas)] : [canvas];
  const tokens = set.modes[mode];
  for (const role of COLOR_ROLES) {
    const paths = SOLID_STATES.map((state) => `color.${role}.${state}`);
    if (!paths.some((path) => tokens.has(path))) continue;
    if (paths.some((path) => themeSets(theme, mode, path))) continue;
    const seeds = SEED_STATES[mode].map((state) => `palette.${role}.${state}`);
    const states = seeds.map(color);
    if (states.some((state) => state === undefined)) continue;
    const [seed, hover, active] = (states as Rgb[]).map((state) => over(state, canvas)) as [
      Rgb,
      Rgb,
      Rgb,
    ];
    if (page.some((background) => contrastRatio(seed, background) < CONTROL_CONTRAST)) continue;
    if (contrastRatio(seed, hover) < STATE_CONTRAST) continue;
    if (contrastRatio(hover, active) < STATE_CONTRAST) continue;
    if (bestText(color, role, [seed, hover, active]).ratio < TEXT_CONTRAST) continue;
    paths.forEach((path, i) => {
      const token = tokens.get(path);
      if (token) tokens.set(path, { ...token, value: `{${seeds[i]}}` });
    });
  }
}

/**
 * Sets each role's text on solid colors, and on its indicator states, to the candidate that reads
 * best on all of them.
 */
function pickTextOnSolids(set: TokenSet, theme: Theme, mode: Mode): void {
  const color = colorsIn(set, mode);
  const canvas = color("color.bg.canvas");
  for (const role of SOLID_ROLES) {
    const pairs: [string, string[]][] = [
      [`color.${role}.on-solid`, SOLID_STATES.map((state) => `color.${role}.${state}`)],
      [
        `color.${role}.on-indicator`,
        ["indicator", "indicator-hover", "indicator-active"].map((s) => `color.${role}.${s}`),
      ],
    ];
    for (const [path, backgrounds] of pairs) {
      const token = set.modes[mode].get(path);
      if (!token || themeSets(theme, mode, path)) continue;
      const solids = backgrounds
        .map(color)
        .filter((solid) => solid !== undefined)
        .map((solid) => (canvas ? over(solid, canvas) : solid));
      if (solids.length === 0) continue;
      set.modes[mode].set(path, { ...token, value: `{${bestText(color, role, solids).path}}` });
    }
  }
}

/**
 * Of white and the role's darkest step, the text color with the best lowest contrast on these
 * opaque colors.
 */
function bestText(
  color: ColorLookup,
  role: SolidRole,
  solids: Rgb[],
): { path: string; ratio: number } {
  const candidates = ["palette.gray.0", `palette.${role === "neutral" ? "gray" : role}.950`];
  let best = { path: "palette.gray.0", ratio: -1 };
  for (const path of candidates) {
    const text = color(path);
    if (!text) continue;
    const ratio = Math.min(...solids.map((solid) => contrastRatio(over(text, solid), solid)));
    if (ratio > best.ratio) best = { path, ratio };
  }
  return best;
}

function override(set: TokenSet, tokens: RawToken[], mode: Mode | undefined): void {
  const target = mode ? set.modes[mode] : set.shared;
  for (const token of tokens) {
    const current = target.get(token.path);
    if (!current) throw unknownToken(set, token.path, mode);
    // As in DTCG, an alias takes the type of its target before the type of its group.
    const declared = token.type ?? (aliasTarget(token.value) ? undefined : token.groupType);
    if (declared && declared !== current.type) {
      throw new TokenError(token.path, `is a ${current.type} token, not ${declared}`);
    }
    const extensions = token.extensions ?? current.extensions;
    target.set(token.path, {
      ...current,
      value: token.value,
      description: token.description ?? current.description,
      ...(extensions ? { extensions } : {}),
    });
  }
}

function unknownToken(set: TokenSet, path: string, mode: Mode | undefined): TokenError {
  const target = mode ? set.modes[mode] : set.shared;
  const other = mode ? set.shared : set.modes.light;
  const message = `is not a token that ${mode ? `modes.${mode}` : "tokens"} can change`;
  const where = mode
    ? 'is the same in both modes, so set it under "tokens"'
    : 'changes with the mode, so set it under "modes.light" or "modes.dark"';
  if (other.has(path)) return new TokenError(path, `${message}: it ${where}`);
  const guess = closestPath(path, [...target.keys(), ...other.keys()]);
  if (!guess) return new TokenError(path, message);
  const hint = target.has(guess) ? "" : ` It ${where}`;
  return new TokenError(path, `${message}; did you mean ${guess}?${hint}`);
}

/** The path a typo away from `path`: the closest within a few edits, the first on a tie. */
function closestPath(path: string, candidates: string[]): string | undefined {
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
