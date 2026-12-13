import { baseTokenSet, DEFAULT_THEME } from "./base.ts";
import { parseHex, rgbToOklch } from "./color.ts";
import { COMPONENT_CONTRAST_RULES, resolveComponents } from "./components.ts";
import { CONTRAST_RULES, type ContrastResult, checkContrast } from "./contrast.ts";
import { toCss } from "./css.ts";
import { TokenError } from "./dtcg.ts";
import { type TokensJson, toJson } from "./json.ts";
import { applyTheme, COLOR_ROLES, type ColorRole, parseTheme, type Theme } from "./theme.ts";
import { resolveSet, type TokenSet } from "./token-set.ts";

export interface BuildOptions {
  /** Element the CSS variables are defined on (default ":root"). */
  selector?: string;
}

/** Something in a theme that builds but may not work as its author expects. */
export interface BuildWarning {
  /** Where in the theme the cause is, such as "colors.danger". */
  path: string;
  message: string;
}

export interface BuildResult {
  theme: Theme;
  tokens: TokenSet;
  css: string;
  json: TokensJson;
  contrast: ContrastResult[];
  warnings: BuildWarning[];
}

/** The pairs of the global tokens, then the pairs the component specs add. */
const ALL_RULES = [...CONTRAST_RULES, ...COMPONENT_CONTRAST_RULES];

/** Below this OKLCH chroma a color reads as gray, as Tailwind's slate-500 (0.041) does. */
const GRAY_CHROMA = 0.045;
/** Two seeds above this chroma whose OKLCH hues are this many degrees apart or less look alike. */
const ALIKE_CHROMA = 0.05;
const ALIKE_HUE = 25;

const MEANINGS: Record<Exclude<ColorRole, "accent">, string> = {
  danger: "errors and destructive actions",
  warning: "warnings",
  success: "success messages",
};

const LOOK_ALIKE: readonly [ColorRole, ColorRole, string][] = [
  ["accent", "danger", "people may read accent actions as destructive"],
  ["accent", "warning", "people may read accent actions as warnings"],
  ["accent", "success", "people may read accent actions as signs of success"],
  ["danger", "warning", "people may not tell errors from warnings"],
  ["danger", "success", "people may not tell errors from success messages"],
  ["warning", "success", "people may not tell warnings from success messages"],
];

function defaultColors(defaults: Theme): Record<ColorRole, string> {
  const colors = {} as Record<ColorRole, string>;
  for (const role of COLOR_ROLES) {
    const seed = defaults.colors[role];
    if (!seed) throw new TokenError(`colors.${role}`, "is missing from the default theme");
    colors[role] = seed;
  }
  return colors;
}

/** Seed colors whose meaning may get lost: status colors that read as gray, roles that look alike. */
function seedWarnings(theme: Theme, defaults: Record<ColorRole, string>): BuildWarning[] {
  const seed = (role: ColorRole) => {
    const hex = theme.colors[role] ?? defaults[role];
    return { hex, own: theme.colors[role] !== undefined, ...rgbToOklch(parseHex(hex)) };
  };
  const warnings: BuildWarning[] = [];
  for (const [role, meaning] of Object.entries(MEANINGS)) {
    if (seed(role as ColorRole).c >= GRAY_CHROMA) continue;
    warnings.push({
      path: `colors.${role}`,
      message: `is nearly gray, so ${meaning} do not stand out by color and their meaning rests on text alone; choose a more saturated color`,
    });
  }
  for (const [first, second, risk] of LOOK_ALIKE) {
    const a = seed(first);
    const b = seed(second);
    const apart = Math.abs(a.h - b.h);
    if (a.c <= ALIKE_CHROMA || b.c <= ALIKE_CHROMA || Math.min(apart, 360 - apart) > ALIKE_HUE) {
      continue;
    }
    const [role, other, otherSeed] = b.own && !a.own ? [second, first, a] : [first, second, b];
    const shown = otherSeed.own ? otherSeed.hex : `${otherSeed.hex}, the default`;
    warnings.push({
      path: `colors.${role}`,
      message: `has nearly the same hue as colors.${other} (${shown}), so ${risk}; choose colors whose hues are further apart`,
    });
  }
  return warnings;
}

/**
 * Builds the tokens of a theme (the built-in one when none is given). Runs in Node and in the
 * browser: it only needs the theme object, never the file system.
 */
export function buildTheme(input?: unknown, options: BuildOptions = {}): BuildResult {
  const defaults = parseTheme(DEFAULT_THEME);
  const theme = input === undefined ? defaults : parseTheme(input);
  const colors = defaultColors(defaults);
  const tokens = applyTheme(baseTokenSet(), theme, colors);
  const resolved = resolveSet(tokens);
  const components = resolveComponents(theme.components, theme.componentModes, resolved);
  return {
    theme,
    tokens,
    css: toCss(tokens, { name: theme.name, ...options }, components.declarations),
    json: toJson(tokens, resolved, theme.name, {
      components: components.json,
      behavior: theme.behavior,
    }),
    contrast: checkContrast(resolved, ALL_RULES, components.colors),
    warnings: seedWarnings(theme, colors),
  };
}
