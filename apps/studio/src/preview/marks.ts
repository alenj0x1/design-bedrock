// Which preview elements draw which color pair, so a contrast problem can be marked where it is
// seen. The table lives in the preview: the Studio sends two token paths, never a selector.

/** The page and the cards the preview draws on: what "*" stands for. */
const PAGE = "*";
const PAGE_BACKGROUNDS = ["color.bg.canvas", "color.bg.surface"];

type Use = { selector: string; pairs: readonly (readonly [string, string])[] };

const SOLID = (role: string, selector: string): Use[] => [
  {
    selector: `${selector}:not(.hover):not(.pressed)`,
    pairs: [[`color.${role}.on-solid`, `color.${role}.solid`]],
  },
  {
    selector: `${selector}.hover`,
    pairs: [[`color.${role}.on-solid`, `color.${role}.solid-hover`]],
  },
  {
    selector: `${selector}.pressed`,
    pairs: [[`color.${role}.on-solid`, `color.${role}.solid-active`]],
  },
];

export const USES: readonly Use[] = [
  ...SOLID("accent", ".pv-solid"),
  ...SOLID("danger", ".pv-danger"),
  {
    selector: ".pv-soft:not(.hover):not(.pressed)",
    pairs: [["color.accent.text", "color.accent.soft"]],
  },
  { selector: ".pv-soft.hover", pairs: [["color.accent.text", "color.accent.soft-hover"]] },
  { selector: ".pv-soft.pressed", pairs: [["color.accent.text", "color.accent.soft-active"]] },
  {
    selector: ".pv-neutral:not(.hover):not(.pressed)",
    pairs: [["color.text.default", "color.bg.subtle"]],
  },
  { selector: ".pv-neutral.hover", pairs: [["color.text.default", "color.bg.subtle-hover"]] },
  { selector: ".pv-neutral.pressed", pairs: [["color.text.default", "color.bg.subtle-active"]] },
  { selector: ".pv-ghost:not(.hover):not(.pressed)", pairs: [["color.text.default", PAGE]] },
  { selector: ".pv-ghost.hover", pairs: [["color.text.default", "color.bg.subtle-hover"]] },
  { selector: ".pv-ghost.pressed", pairs: [["color.text.default", "color.bg.subtle-active"]] },
  { selector: ".pv-btn.focus, .pv-input.focus", pairs: [["color.focus-ring", PAGE]] },
  {
    selector: ".pv-input:not(.readonly):not(:disabled)",
    pairs: [
      ["color.text.default", "color.bg.field"],
      ["color.border.control", PAGE],
    ],
  },
  {
    selector: ".pv-input:placeholder-shown",
    pairs: [["color.text.placeholder", "color.bg.field"]],
  },
  { selector: ".pv-input.readonly", pairs: [["color.text.default", "color.bg.subtle"]] },
  { selector: ".pv-input.invalid", pairs: [["color.danger.border", PAGE]] },
  { selector: ".pv-name, .pv-label", pairs: [["color.text.default", PAGE]] },
  { selector: ".pv-help, .pv-rowhead", pairs: [["color.text.secondary", PAGE]] },
  { selector: ".pv-colhead", pairs: [["color.text.muted", PAGE]] },
  { selector: ".pv-error", pairs: [["color.danger.text", PAGE]] },
];

/** The selector of every element that draws this pair, joined; empty when none does. */
export function selectorFor(foreground: string, background: string): string {
  return USES.filter((use) =>
    use.pairs.some(
      ([fg, bg]) =>
        fg === foreground &&
        (bg === background || (bg === PAGE && PAGE_BACKGROUNDS.includes(background))),
    ),
  )
    .map((use) => use.selector)
    .join(", ");
}
