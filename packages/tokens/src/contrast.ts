import { contrastRatio, type Rgb } from "./color.ts";
import { dtcgToRgb, TokenError } from "./dtcg.ts";
import { MODES, type Mode, type ResolvedSet } from "./token-set.ts";

export interface ContrastRule {
  foreground: string;
  background: string;
  /** WCAG 2 contrast ratio the pair must reach. */
  minimum: number;
}

export interface ContrastResult extends ContrastRule {
  mode: Mode;
  ratio: number;
  pass: boolean;
}

/** WCAG 2.2: 4.5:1 for text (1.4.3), 3:1 for the parts of a control people need to see (1.4.11). */
const TEXT = 4.5;
const NON_TEXT = 3;
/** Body text aims higher, at the 7:1 of WCAG's enhanced level. */
const BODY_TEXT = 7;

/** Everything is drawn over it, so it is the one color that must be opaque. */
const PAGE_BACKGROUND = "color.bg.canvas";

const PAGE_BACKGROUNDS = [PAGE_BACKGROUND, "color.bg.surface"];
/** Where controls are placed: their outlines, focus ring and indicators must stand out on each. */
const CONTROL_BACKGROUNDS = [
  ...PAGE_BACKGROUNDS,
  "color.bg.subtle",
  "color.bg.field",
  "color.bg.overlay",
];
/** Rows that light up on hover or selection, with checkboxes and radios inside. */
const ROW_BACKGROUNDS = ["color.bg.subtle-hover", "color.bg.selected"];
/** Pressed fills hold labels, not hints, so muted text is not checked on them. */
const MUTED_TEXT_BACKGROUNDS = [...CONTROL_BACKGROUNDS, ...ROW_BACKGROUNDS];
const READING_BACKGROUNDS = [...MUTED_TEXT_BACKGROUNDS, "color.bg.subtle-active"];

const ROLES = ["accent", "danger", "warning", "success", "neutral"];
const SOFT_FILLS = ROLES.map((role) => `color.${role}.soft`);
const INDICATOR_STATES = [
  "color.accent.indicator",
  "color.accent.indicator-hover",
  "color.accent.indicator-active",
];

function pairs(foregrounds: string[], backgrounds: string[], minimum: number): ContrastRule[] {
  return foregrounds.flatMap((foreground) =>
    backgrounds.map((background) => ({ foreground, background, minimum })),
  );
}

/** Every pair of colors the components draw together, with the contrast it needs. */
export const CONTRAST_RULES: readonly ContrastRule[] = [
  // Alerts draw their text on the soft fill of their role, autofilled fields on accent.soft.
  ...pairs(["color.text.default"], [...READING_BACKGROUNDS, ...SOFT_FILLS], BODY_TEXT),
  ...pairs(["color.text.secondary"], READING_BACKGROUNDS, TEXT),
  ...pairs(["color.text.muted"], MUTED_TEXT_BACKGROUNDS, TEXT),
  ...pairs(["color.text.placeholder"], ["color.bg.field"], TEXT),
  ...pairs(["color.text.inverse"], ["color.bg.inverse"], TEXT),
  ...ROLES.flatMap((role) => [
    ...pairs(
      [`color.${role}.text`],
      [
        ...PAGE_BACKGROUNDS,
        "color.bg.subtle",
        "color.bg.overlay",
        `color.${role}.soft`,
        `color.${role}.soft-hover`,
        `color.${role}.soft-active`,
      ],
      TEXT,
    ),
    ...pairs(
      [`color.${role}.on-solid`],
      [`color.${role}.solid`, `color.${role}.solid-hover`, `color.${role}.solid-active`],
      TEXT,
    ),
    ...pairs([`color.${role}.border`], CONTROL_BACKGROUNDS, NON_TEXT),
  ]),
  ...pairs(["color.border.control", "color.border.strong"], CONTROL_BACKGROUNDS, NON_TEXT),
  ...pairs(
    ["color.focus-ring", "color.border.control-hover", ...INDICATOR_STATES],
    [...CONTROL_BACKGROUNDS, ...ROW_BACKGROUNDS],
    NON_TEXT,
  ),
  ...pairs(["color.accent.on-indicator"], INDICATOR_STATES, NON_TEXT),
  ...pairs(["color.focus-ring"], SOFT_FILLS, NON_TEXT),
  // Progress bars: the fill against the bg.subtle track (accent.indicator is checked above).
  ...pairs(["color.success.solid", "color.danger.solid"], ["color.bg.subtle"], NON_TEXT),
];

/** Blends a color with transparency over the color behind it, as the browser draws it. */
export function over(top: Rgb, bottom: Rgb): Rgb {
  const a = top.alpha;
  return {
    r: top.r * a + bottom.r * (1 - a),
    g: top.g * a + bottom.g * (1 - a),
    b: top.b * a + bottom.b * (1 - a),
    alpha: 1,
  };
}

/**
 * Checks each rule in both modes. `components` holds the final colors of component tokens, such
 * as button.pressed-fg, for the rules that name them.
 */
export function checkContrast(
  resolved: ResolvedSet,
  rules: readonly ContrastRule[] = CONTRAST_RULES,
  components?: ResolvedSet,
): ContrastResult[] {
  const results: ContrastResult[] = [];
  for (const mode of MODES) {
    const color = (path: string): Rgb => {
      const token = resolved[mode].get(path) ?? components?.[mode].get(path);
      if (token?.type !== "color") throw new Error(`contrast rule refers to unknown color ${path}`);
      return dtcgToRgb(token.value);
    };
    const canvas = color(PAGE_BACKGROUND);
    if (canvas.alpha < 1) {
      throw new TokenError(
        PAGE_BACKGROUND,
        `is the page background, so it must be opaque for contrast to be checked; remove its alpha in ${mode} mode`,
      );
    }
    for (const rule of rules) {
      const background = over(color(rule.background), canvas);
      const ratio = contrastRatio(over(color(rule.foreground), background), background);
      results.push({ ...rule, mode, ratio, pass: ratio >= rule.minimum });
    }
  }
  return results;
}
