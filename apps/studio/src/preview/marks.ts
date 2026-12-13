// Which preview elements draw which color pair, so a contrast problem can be marked where it is
// seen. The table lives in the preview: the Studio sends two token paths, never a selector.

/** The page and the cards the preview draws on: what "*" stands for. */
const PAGE = "*";
const PAGE_BACKGROUNDS = ["color.bg.canvas", "color.bg.surface"];

type Pair = readonly [string, string];
type Use = { selector: string; pairs: readonly Pair[] };

const FORCED = (state: string) => `[data-bd-preview-state~="${state}"]`;
/** Neither a forced state, nor one that changes the colors. */
const AT_REST = `:not([data-bd-preview-state], :disabled, [aria-disabled="true"], [aria-pressed="true"])`;
const HOVER = `${FORCED("hover")}:not(:disabled, [aria-disabled="true"])`;
const ACTIVE = `${FORCED("active")}:not(:disabled, [aria-disabled="true"])`;

const TONES = ["neutral", "accent", "danger"] as const;
type Tone = (typeof TONES)[number];

const tone = (name: Tone) =>
  name === "neutral" ? ":not([data-bd-tone])" : `[data-bd-tone="${name}"]`;

/** Text on the role's soft fills, and its border, as outline, ghost and soft buttons draw them. */
function textOf(name: Tone): string {
  return name === "neutral" ? "color.text.default" : `color.${name}.text`;
}

function buttons(name: Tone): Use[] {
  const button = `.bd-button${tone(name)}`;
  const solid = `${button}[data-bd-variant="solid"]`;
  const soft = `${button}[data-bd-variant="soft"]`;
  const plain = `${button}:is(:not([data-bd-variant]), [data-bd-variant="ghost"])`;
  const outline = `${button}:not([data-bd-variant])`;
  const text = textOf(name);
  const uses: Use[] = [
    { selector: `${solid}${AT_REST}`, pairs: [[`color.${name}.on-solid`, `color.${name}.solid`]] },
    {
      selector: `${solid}${HOVER}`,
      pairs: [[`color.${name}.on-solid`, `color.${name}.solid-hover`]],
    },
    {
      selector: `${solid}${ACTIVE}`,
      pairs: [[`color.${name}.on-solid`, `color.${name}.solid-active`]],
    },
    { selector: `${plain}${AT_REST}`, pairs: [[text, PAGE]] },
    {
      selector: `${outline}${AT_REST}`,
      pairs: [[name === "neutral" ? "color.border.strong" : `color.${name}.border`, PAGE]],
    },
  ];
  // The neutral soft fills are not a contrast pair of their own; the role ones are.
  if (name !== "neutral") {
    uses.push(
      { selector: `${soft}${AT_REST}`, pairs: [[text, `color.${name}.soft`]] },
      { selector: `:is(${soft}, ${plain})${HOVER}`, pairs: [[text, `color.${name}.soft-hover`]] },
      {
        selector: `:is(${soft}, ${plain})${ACTIVE}`,
        pairs: [[text, `color.${name}.soft-active`]],
      },
    );
  }
  return uses;
}

/** A field's control at rest: not forced, invalid, read-only or disabled. */
const CONTROL = ".bd-field__control";
const FIELD_AT_REST = `.bd-field:not([data-bd-preview-state]) > ${CONTROL}:not(:has(> [aria-invalid="true"], > [readonly], > :disabled))`;

const FIELDS: Use[] = [
  {
    selector: FIELD_AT_REST,
    pairs: [
      ["color.border.control", PAGE],
      ["color.text.default", "color.bg.field"],
    ],
  },
  {
    selector: `.bd-field${FORCED("hover")} > ${CONTROL}`,
    pairs: [["color.border.control-hover", PAGE]],
  },
  { selector: `.bd-field${FORCED("focus")} > ${CONTROL}`, pairs: [["color.focus-ring", PAGE]] },
  {
    selector: `${CONTROL}:has(> [aria-invalid="true"])`,
    pairs: [["color.danger.border", PAGE]],
  },
  {
    selector: `${CONTROL}:has(> [readonly])`,
    pairs: [["color.text.default", "color.bg.subtle"]],
  },
  { selector: ".bd-field__label", pairs: [["color.text.default", PAGE]] },
  {
    selector: ".bd-field__description, .bd-field__necessity, .bd-field__counter:not([hidden])",
    pairs: [["color.text.secondary", PAGE]],
  },
  {
    selector: ".bd-field__prefix, .bd-field__suffix",
    pairs: [["color.text.secondary", "color.bg.field"]],
  },
  { selector: ".bd-field__error:not([hidden])", pairs: [["color.danger.text", PAGE]] },
];

const ROLES = ["neutral", "accent", "danger", "warning", "success"] as const;
type Role = (typeof ROLES)[number];
const roleText = (name: Role) => (name === "neutral" ? "color.text.default" : `color.${name}.text`);
const badgeTone = (name: Role) =>
  name === "neutral" ? ":not([data-bd-tone])" : `[data-bd-tone="${name}"]`;
const alertTone = (name: Role) =>
  name === "accent" ? ":not([data-bd-tone])" : `[data-bd-tone="${name}"]`;

/** Badges, alerts and progress fills in every role; checks, radios and switches. */
const DISPLAY: Use[] = [
  ...ROLES.flatMap((name): Use[] => [
    {
      selector: `.bd-badge${badgeTone(name)}:not([data-bd-variant])`,
      pairs: [[roleText(name), `color.${name}.soft`]],
    },
    {
      selector: `.bd-badge${badgeTone(name)}[data-bd-variant="solid"]`,
      pairs: [[`color.${name}.on-solid`, `color.${name}.solid`]],
    },
    {
      selector: `.bd-badge${badgeTone(name)}[data-bd-variant="outline"]`,
      pairs: [
        [roleText(name), PAGE],
        [`color.${name}.border`, PAGE],
      ],
    },
    {
      selector: `.bd-alert${alertTone(name)}`,
      pairs: [
        ["color.text.default", `color.${name}.soft`],
        [roleText(name), `color.${name}.soft`],
      ],
    },
  ]),
  {
    selector: ".bd-progress:not([data-bd-tone]) .bd-progress__bar",
    pairs: [["color.accent.indicator", "color.bg.subtle"]],
  },
  {
    selector: '.bd-progress[data-bd-tone="success"] .bd-progress__bar',
    pairs: [["color.success.solid", "color.bg.subtle"]],
  },
  {
    selector: '.bd-progress[data-bd-tone="danger"] .bd-progress__bar',
    pairs: [["color.danger.solid", "color.bg.subtle"]],
  },
  {
    selector:
      ".bd-checkbox__input:not(:checked, :indeterminate), .bd-radio__input:not(:checked), .bd-switch__input:not(:checked), .bd-select__input",
    pairs: [["color.border.control", PAGE]],
  },
  {
    selector:
      ".bd-checkbox__input:is(:checked, :indeterminate), .bd-radio__input:checked, .bd-switch__input:checked",
    pairs: [["color.accent.indicator", PAGE]],
  },
  {
    selector:
      ".bd-checkbox__description, .bd-radio__description, .bd-switch__description, .bd-select__description, .bd-radio-group__description",
    pairs: [["color.text.secondary", PAGE]],
  },
  {
    selector:
      ".bd-checkbox__error:not([hidden]), .bd-radio-group__error:not([hidden]), .bd-select__error:not([hidden])",
    pairs: [["color.danger.text", PAGE]],
  },
];

export const USES: readonly Use[] = [
  ...DISPLAY,
  ...TONES.flatMap(buttons),
  {
    selector: `.bd-button[aria-pressed="true"]:not([data-bd-preview-state])`,
    pairs: [["color.accent.text", "color.accent.soft"]],
  },
  { selector: `.bd-button${FORCED("focus")}`, pairs: [["color.focus-ring", PAGE]] },
  ...FIELDS,
  { selector: ".pv-name", pairs: [["color.text.default", PAGE]] },
  { selector: ".pv-rowhead", pairs: [["color.text.secondary", PAGE]] },
  { selector: ".pv-colhead, .pv-caption, .pv-category", pairs: [["color.text.muted", PAGE]] },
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
