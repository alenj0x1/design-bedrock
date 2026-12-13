// The Studio edits the theme document itself (the JSON that is exported), never the parsed theme:
// exporting is serializing, and a diff for agents compares JSON with JSON. Every operation returns
// a new document and leaves the old one untouched, so history keeps working copies.

import { WEB_FONTS, type WebFont, webFontByFamily, webFontStack } from "../fonts/catalog.ts";

export type ThemeDoc = Record<string, unknown> & { name: string };
export type Role = "accent" | "danger" | "warning" | "success";
export type Mode = "light" | "dark";

export const ROLES: readonly Role[] = ["accent", "danger", "warning", "success"];

export const DEFAULT_SEEDS: Record<Role, string> = {
  accent: "#3b6fd4",
  danger: "#d14343",
  warning: "#c98a1b",
  success: "#2f9e5b",
};

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export function newDoc(name: string): ThemeDoc {
  return { name };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Copies only along the path that changes; everything else is shared with the old document. */
function setIn(target: Record<string, unknown>, path: readonly string[], value: unknown) {
  const [head, ...rest] = path as [string, ...string[]];
  const next = { ...target };
  if (rest.length === 0) {
    if (value === undefined) delete next[head];
    else next[head] = value;
    return next;
  }
  const child = isObject(target[head]) ? target[head] : {};
  const updated = setIn(child, rest, value);
  if (Object.keys(updated).length === 0) delete next[head];
  else next[head] = updated;
  return next;
}

function getIn(target: unknown, path: readonly string[]): unknown {
  let node = target;
  for (const key of path) {
    if (!isObject(node)) return undefined;
    node = node[key];
  }
  return node;
}

/** Turns a token path such as "radius.md" into the document path where its override lives. */
function tokenPath(token: string, mode?: Mode): string[] {
  return mode
    ? ["modes", mode, ...token.split("."), "$value"]
    : ["tokens", ...token.split("."), "$value"];
}

export function overrideOf(doc: ThemeDoc, token: string, mode?: Mode): unknown {
  return getIn(doc, tokenPath(token, mode));
}

/** Sets or clears (`value` undefined) one token override, pruning groups left empty. */
export function setToken(doc: ThemeDoc, token: string, value: unknown, mode?: Mode): ThemeDoc {
  const path = tokenPath(token, mode);
  // Clearing removes the whole token entry, not just its $value.
  return setIn(doc, value === undefined ? path.slice(0, -1) : path, value) as ThemeDoc;
}

export function setTokens(doc: ThemeDoc, values: Record<string, unknown>, mode?: Mode): ThemeDoc {
  let next = doc;
  for (const [token, value] of Object.entries(values)) next = setToken(next, token, value, mode);
  return next;
}

export function seedOf(doc: ThemeDoc, role: Role): string {
  const value = getIn(doc, ["colors", role]);
  return typeof value === "string" ? value : DEFAULT_SEEDS[role];
}

/** Writes a seed in lower case; an invalid or default seed is removed from the document. */
export function setSeed(doc: ThemeDoc, role: Role, hex: string): ThemeDoc {
  const value = hex.toLowerCase();
  if (!HEX.test(value)) return doc;
  return setIn(
    doc,
    ["colors", role],
    value === DEFAULT_SEEDS[role] ? undefined : value,
  ) as ThemeDoc;
}

export function rename(doc: ThemeDoc, name: string): ThemeDoc {
  return { ...doc, name };
}

/** Accepts `#abc`, `abc`, `#aabbcc` or `aabbcc`, case-insensitive; anything else is null. */
export function normalizeHex(text: string): string | null {
  const value = text.trim().replace(/^#?/, "#").toLowerCase();
  return HEX.test(value) ? value : null;
}

// ---------- Controls that write several tokens ----------

const px = (value: number) => ({ value: round(value, 2), unit: "px" });
const rem = (pxValue: number) => ({ value: round(pxValue / 16, 4), unit: "rem" });
const ms = (value: number) => ({ value: Math.round(value), unit: "ms" });

function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

function pxOf(value: unknown): number | undefined {
  if (!isObject(value) || typeof value.value !== "number") return undefined;
  if (value.unit === "px") return value.value;
  if (value.unit === "rem") return value.value * 16;
  return undefined;
}

function msOf(value: unknown): number | undefined {
  if (!isObject(value) || typeof value.value !== "number") return undefined;
  if (value.unit === "ms") return value.value;
  if (value.unit === "s") return value.value * 1000;
  return undefined;
}

/** Equal values in any spelling: 8px and 0.5rem, 200ms and 0.2s, keys in any order. */
function sameValue(a: unknown, b: unknown): boolean {
  const px = [pxOf(a), pxOf(b)];
  if (px[0] !== undefined && px[1] !== undefined) return Math.abs(px[0] - px[1]) < 1e-6;
  const ms = [msOf(a), msOf(b)];
  if (ms[0] !== undefined && ms[1] !== undefined) return Math.abs(ms[0] - ms[1]) < 1e-6;
  return JSON.stringify(a) === JSON.stringify(b);
}

/** A control's value, its range, its usual stops and how it reads and writes the document. */
export interface Control {
  min: number;
  max: number;
  step: number;
  stops: readonly number[];
  fallback: number;
  unit: "px" | "%" | "ms" | "";
  read(doc: ThemeDoc): number;
  write(doc: ThemeDoc, value: number): ThemeDoc;
  /** True when its tokens were changed by hand, so no single value of the control matches them. */
  isCustom(doc: ThemeDoc): boolean;
}

const SPACE_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16] as const;
const FONT_SIZES: Record<string, number> = {
  xs: 12,
  sm: 13,
  md: 14,
  lg: 16,
  xl: 18,
  "2xl": 22,
  "3xl": 28,
  "4xl": 36,
  "5xl": 48,
};

/** Builds a control whose default value clears the tokens it writes. */
function control(
  spec: Omit<Control, "write" | "read" | "isCustom"> & {
    read: (doc: ThemeDoc) => number | undefined;
    tokens: (value: number) => Record<string, unknown>;
  },
): Control {
  return {
    ...spec,
    read: (doc) => spec.read(doc) ?? spec.fallback,
    isCustom: (doc) => {
      const value = spec.read(doc);
      const expected = spec.tokens(value ?? spec.fallback);
      return Object.entries(expected).some(([token, wanted]) => {
        const actual = overrideOf(doc, token);
        if (actual === undefined) return value !== undefined && value !== spec.fallback;
        return !sameValue(actual, wanted);
      });
    },
    write: (doc, value) => {
      const clamped = Math.min(spec.max, Math.max(spec.min, value));
      const values = spec.tokens(clamped);
      if (clamped === spec.fallback) {
        for (const key of Object.keys(values)) values[key] = undefined;
      }
      return setTokens(doc, values);
    },
  };
}

export const CONTROLS = {
  radius: control({
    min: 0,
    max: 24,
    step: 1,
    stops: [0, 4, 6, 8, 12, 16],
    fallback: 8,
    unit: "px",
    read: (doc) => pxOf(overrideOf(doc, "radius.md")),
    tokens: (r) => ({
      "radius.sm": px(r / 2),
      "radius.md": px(r),
      "radius.lg": px(r * 1.5),
      "radius.xl": px(r * 2),
    }),
  }),
  lineWidth: control({
    min: 1,
    max: 2,
    step: 0.5,
    stops: [1, 1.5, 2],
    fallback: 1,
    unit: "px",
    read: (doc) => pxOf(overrideOf(doc, "border-width.thin")),
    tokens: (w) => ({ "border-width.thin": px(w) }),
  }),
  focusRing: control({
    min: 1,
    max: 4,
    step: 1,
    stops: [2],
    fallback: 2,
    unit: "px",
    read: (doc) => pxOf(overrideOf(doc, "focus.ring-width")),
    tokens: (w) => ({ "focus.ring-width": px(w) }),
  }),
  disabledOpacity: control({
    min: 20,
    max: 60,
    step: 5,
    stops: [40, 50],
    fallback: 40,
    unit: "%",
    read: (doc) => {
      const value = overrideOf(doc, "opacity.disabled");
      return typeof value === "number" ? Math.round(value * 100) : undefined;
    },
    tokens: (p) => ({ "opacity.disabled": round(p / 100, 2) }),
  }),
  spacing: control({
    min: 75,
    max: 150,
    step: 5,
    stops: [90, 100, 110, 125],
    fallback: 100,
    unit: "%",
    // Each step is rounded to whole pixels, so the largest one reads back closest; snapping to the
    // control's step removes what rounding is left.
    read: (doc) => {
      const value = pxOf(overrideOf(doc, "space.16"));
      return value === undefined ? undefined : Math.round(((value / 64) * 100) / 5) * 5;
    },
    tokens: (s) =>
      Object.fromEntries(
        SPACE_STEPS.map((n) => [`space.${n}`, rem(Math.round(n * 4 * (s / 100)))]),
      ),
  }),
  controlHeight: control({
    min: 24,
    max: 48,
    step: 2,
    stops: [28, 32, 36, 40],
    fallback: 32,
    unit: "px",
    read: (doc) => pxOf(overrideOf(doc, "size.control.md")),
    tokens: (h) => ({
      "size.control.sm": rem(h - 4),
      "size.control.md": rem(h),
      "size.control.lg": rem(h + 8),
    }),
  }),
  controlPadding: control({
    min: 8,
    max: 24,
    step: 2,
    stops: [12, 16],
    fallback: 12,
    unit: "px",
    read: (doc) => pxOf(overrideOf(doc, "control.md.padding-x")),
    tokens: (p) => ({ "control.md.padding-x": rem(p) }),
  }),
  cardPadding: control({
    min: 8,
    max: 32,
    step: 4,
    stops: [12, 16, 24],
    fallback: 16,
    unit: "px",
    read: (doc) => pxOf(overrideOf(doc, "surface.padding")),
    tokens: (p) => ({ "surface.padding": rem(p) }),
  }),
  textSize: control({
    min: 12,
    max: 18,
    step: 1,
    stops: [13, 14, 15, 16],
    fallback: 14,
    unit: "px",
    read: (doc) => pxOf(overrideOf(doc, "font.size.md")),
    tokens: (size) =>
      Object.fromEntries(
        Object.entries(FONT_SIZES).map(([key, base]) => [
          `font.size.${key}`,
          rem(Math.round((base * size) / 14)),
        ]),
      ),
  }),
  lineHeight: control({
    min: 1.3,
    max: 1.8,
    step: 0.05,
    stops: [1.4, 1.5, 1.6],
    fallback: 1.5,
    unit: "",
    read: (doc) => {
      const value = overrideOf(doc, "font.line-height.normal");
      return typeof value === "number" ? value : undefined;
    },
    tokens: (h) => ({
      "font.line-height.normal": round(h, 2),
      "font.line-height.tight": round(h - 0.25, 2),
    }),
  }),
  headingWeight: control({
    min: 500,
    max: 800,
    step: 100,
    stops: [600, 700],
    fallback: 600,
    unit: "",
    read: (doc) => {
      const value = overrideOf(doc, "font.weight.semibold");
      return typeof value === "number" ? value : undefined;
    },
    tokens: (w) => ({ "font.weight.semibold": w }),
  }),
  duration: control({
    min: 0,
    max: 600,
    step: 10,
    stops: [0, 120, 200, 320],
    fallback: 200,
    unit: "ms",
    read: (doc) => msOf(overrideOf(doc, "duration.normal")),
    tokens: (d) => ({
      "duration.fast": ms(d * 0.6),
      "duration.normal": ms(d),
      "duration.slow": ms(d * 1.6),
    }),
  }),
} satisfies Record<string, Control>;

export type ControlName = keyof typeof CONTROLS;

// ---------- Choices ----------

export const PILL = "{radius.full}";

export function isPill(doc: ThemeDoc): boolean {
  return overrideOf(doc, "control.radius") === PILL;
}

export function setPill(doc: ThemeDoc, on: boolean): ThemeDoc {
  return setToken(doc, "control.radius", on ? PILL : undefined);
}

/** Font stacks of installed fonts only (Modern Font Stacks): a link never makes the page download one. */
export const FONT_STACKS = {
  system: null,
  humanist: [
    "Seravek",
    "Gill Sans Nova",
    "Ubuntu",
    "Calibri",
    "DejaVu Sans",
    "source-sans-pro",
    "sans-serif",
  ],
  geometric: ["Avenir", "Montserrat", "Corbel", "URW Gothic", "source-sans-pro", "sans-serif"],
  grotesque: [
    "Inter",
    "Roboto",
    "Helvetica Neue",
    "Arial Nova",
    "Nimbus Sans",
    "Arial",
    "sans-serif",
  ],
  rounded: [
    "ui-rounded",
    "Hiragino Maru Gothic ProN",
    "Quicksand",
    "Comfortaa",
    "Manjari",
    "Arial Rounded MT",
    "Arial Rounded MT Bold",
    "Calibri",
    "source-sans-pro",
    "sans-serif",
  ],
} as const;

export type FontStack = keyof typeof FONT_STACKS;

/** The family tokens the Studio picks: text and code. */
export type FontRole = "sans" | "mono";

/** The installed-font stacks each role offers; "system" is the built-in one. */
export const SYSTEM_FONTS: Record<FontRole, readonly FontStack[]> = {
  sans: Object.keys(FONT_STACKS) as FontStack[],
  mono: ["system"],
};

/** The bundled web fonts each role offers: any for text, monospaced ones for code. */
export function webFontsFor(role: FontRole): readonly WebFont[] {
  return role === "sans" ? WEB_FONTS : WEB_FONTS.filter((font) => font.category === "mono");
}

const familyToken = (role: FontRole) => `font.family.${role}`;
const sameList = (a: unknown, b: readonly string[]) => JSON.stringify(a) === JSON.stringify(b);

/** The choice whose family list the document holds: a stack, a web font's id, or "custom". */
export function fontOf(doc: ThemeDoc, role: FontRole): string {
  const value = overrideOf(doc, familyToken(role));
  if (value === undefined) return "system";
  for (const name of SYSTEM_FONTS[role]) {
    const stack = FONT_STACKS[name];
    if (stack && sameList(value, stack)) return name;
  }
  for (const font of webFontsFor(role)) {
    if (sameList(value, webFontStack(font))) return font.id;
  }
  return "custom";
}

/** Writes the family list of a choice; "system" clears it, and an unknown choice changes nothing. */
export function setFont(doc: ThemeDoc, role: FontRole, choice: string): ThemeDoc {
  if (choice === "system") return setToken(doc, familyToken(role), undefined);
  const stack = (SYSTEM_FONTS[role] as readonly string[]).includes(choice)
    ? FONT_STACKS[choice as FontStack]
    : null;
  if (stack) return setToken(doc, familyToken(role), [...stack]);
  const font = webFontsFor(role).find((f) => f.id === choice);
  return font ? setToken(doc, familyToken(role), webFontStack(font)) : doc;
}

/**
 * The bundled web fonts a document uses: a family list of text or code that starts with one,
 * except the installed-font stacks, which only name fonts a person may have installed.
 */
export function webFontsOf(doc: ThemeDoc): WebFont[] {
  const fonts: WebFont[] = [];
  for (const role of ["sans", "mono"] as const) {
    const value = overrideOf(doc, familyToken(role));
    const list = Array.isArray(value) ? value : [value];
    if (Object.values(FONT_STACKS).some((stack) => stack && sameList(value, stack))) continue;
    const font = webFontByFamily(list[0]);
    if (font && !fonts.includes(font)) fonts.push(font);
  }
  return fonts;
}

export const EASINGS = {
  standard: null,
  snappy: { standard: [0.3, 0, 0, 1], enter: [0, 0, 0, 1], exit: [0.5, 0, 1, 1] },
  gentle: { standard: [0.4, 0, 0.2, 1], enter: [0, 0, 0.4, 1], exit: [0.4, 0, 0.6, 1] },
  linear: { standard: [0, 0, 1, 1], enter: [0, 0, 1, 1], exit: [0, 0, 1, 1] },
} as const;

export type Easing = keyof typeof EASINGS;

export function easingOf(doc: ThemeDoc): Easing | "custom" {
  const value = overrideOf(doc, "easing.standard");
  if (value === undefined) return "standard";
  for (const [name, set] of Object.entries(EASINGS)) {
    if (set && JSON.stringify(set.standard) === JSON.stringify(value)) return name as Easing;
  }
  return "custom";
}

export function setEasing(doc: ThemeDoc, easing: Easing): ThemeDoc {
  const set = EASINGS[easing];
  return setTokens(doc, {
    "easing.standard": set ? [...set.standard] : undefined,
    "easing.enter": set ? [...set.enter] : undefined,
    "easing.exit": set ? [...set.exit] : undefined,
  });
}

export const CANVAS_STEPS: Record<Mode, readonly string[]> = {
  light: ["0", "50", "100"],
  dark: ["950", "925", "900"],
};
const CANVAS_DEFAULT: Record<Mode, string> = { light: "50", dark: "950" };

export function canvasOf(doc: ThemeDoc, mode: Mode): string {
  const value = overrideOf(doc, "color.bg.canvas", mode);
  const match = typeof value === "string" ? /^\{palette\.gray\.(\d+)\}$/.exec(value) : null;
  return match?.[1] ?? CANVAS_DEFAULT[mode];
}

export function setCanvas(doc: ThemeDoc, mode: Mode, step: string): ThemeDoc {
  const value = step === CANVAS_DEFAULT[mode] ? undefined : `{palette.gray.${step}}`;
  return setToken(doc, "color.bg.canvas", value, mode);
}
