import {
  type BuildResult,
  CONTRAST_RULES,
  type ContrastResult,
  contrastRatio,
  type ModeTokenJson,
  parseHex,
  type Rgb,
  type SharedTokenJson,
} from "@design-bedrock/tokens";
import { overrideOf, type ThemeDoc } from "./theme-doc.ts";

// What the Tokens and Contrast views list, worked out from a build. Pure, so it is tested alone.

export type TokenJson = SharedTokenJson | ModeTokenJson;

export const TOKEN_GROUPS = [
  "color",
  "palette",
  "space",
  "radius",
  "controls",
  "type",
  "motion",
  "layers",
] as const;
export type TokenGroup = (typeof TOKEN_GROUPS)[number];

const GROUP_OF: Record<string, TokenGroup> = {
  color: "color",
  palette: "palette",
  space: "space",
  radius: "radius",
  size: "controls",
  control: "controls",
  surface: "controls",
  "border-width": "controls",
  focus: "controls",
  opacity: "controls",
  font: "type",
  duration: "motion",
  easing: "motion",
  motion: "motion",
  "z-index": "layers",
};

/** Segments a group already names, so a row does not repeat them. */
const DROPPED = new Set(["space", "radius", "font", "duration", "easing", "motion", "z-index"]);

export function groupOf(path: string): TokenGroup {
  return GROUP_OF[path.split(".")[0] ?? ""] ?? "controls";
}

/** The parts of a token path that name it inside its group, such as ["md", "padding-x"]. */
export function nameParts(path: string): string[] {
  const parts = path.split(".");
  return DROPPED.has(parts[0] ?? "") && parts.length > 1 ? parts.slice(1) : parts;
}

export interface TokenRow {
  path: string;
  token: TokenJson;
  group: TokenGroup;
  changed: boolean;
}

/** Whether the document overrides this token, in either mode for a color. */
export function isChanged(doc: ThemeDoc, path: string): boolean {
  if (path.startsWith("color.")) {
    return (
      overrideOf(doc, path, "light") !== undefined || overrideOf(doc, path, "dark") !== undefined
    );
  }
  return overrideOf(doc, path) !== undefined;
}

export function tokenRows(build: BuildResult, doc: ThemeDoc): TokenRow[] {
  return Object.entries(build.json.tokens).map(([path, token]) => ({
    path,
    token,
    group: groupOf(path),
    changed: isChanged(doc, path),
  }));
}

/** A palette family with its steps in order, such as gray 0 to 950. */
export interface PaletteFamily {
  name: string;
  steps: { step: string; color: string }[];
}

export function palettes(build: BuildResult): PaletteFamily[] {
  const families = new Map<string, PaletteFamily>();
  for (const [path, token] of Object.entries(build.json.tokens)) {
    const [head, name, step] = path.split(".");
    if (head !== "palette" || !name || !step || !("value" in token)) continue;
    const family = families.get(name) ?? { name, steps: [] };
    family.steps.push({ step, color: token.value });
    families.set(name, family);
  }
  for (const family of families.values())
    family.steps.sort((a, b) => Number(a.step) - Number(b.step));
  return [...families.values()];
}

/** The palette step a mode color points to, such as { family: "gray", step: "50" }. */
export function aliasStep(token: TokenJson, mode: "light" | "dark") {
  if (!("light" in token)) return null;
  const alias = token.alias?.[mode];
  const match = alias ? /^palette\.([\w-]+)\.(\d+)$/.exec(alias) : null;
  return match ? { family: match[1] as string, step: match[2] as string } : null;
}

// ---------- Contrast ----------

export interface ContrastPair {
  foreground: string;
  background: string;
  minimum: number;
  light: number;
  dark: number;
  pass: boolean;
}

export interface ContrastGroup {
  foreground: string;
  pairs: ContrastPair[];
}

/** Joins the light and dark result of each rule, grouped by foreground in rule order. */
export function contrastGroups(results: readonly ContrastResult[]): ContrastGroup[] {
  const pairs = new Map<string, ContrastPair>();
  for (const r of results) {
    const key = `${r.foreground}|${r.background}`;
    const pair = pairs.get(key) ?? {
      foreground: r.foreground,
      background: r.background,
      minimum: r.minimum,
      light: 0,
      dark: 0,
      pass: true,
    };
    pair[r.mode] = r.ratio;
    pair.pass &&= r.pass;
    pairs.set(key, pair);
  }
  const groups = new Map<string, ContrastGroup>();
  for (const pair of pairs.values()) {
    const group = groups.get(pair.foreground) ?? { foreground: pair.foreground, pairs: [] };
    group.pairs.push(pair);
    groups.set(pair.foreground, group);
  }
  return [...groups.values()];
}

/** A ratio cut to one decimal, never rounded up: 4.49 shows as 4.4, so it never looks passing. */
export function truncateRatio(ratio: number): number {
  return Math.floor(ratio * 10 + 1e-9) / 10;
}

/** Text pairs need 4.5:1 or more; below that a pair is a line or a mark on a background. */
export function isTextPair(minimum: number): boolean {
  return minimum >= 4.5;
}

// ---------- Values ----------

/** A value as a person reads it: dimensions in px, durations in ms. */
export function displayValue(token: TokenJson): string {
  const value = "value" in token ? token.value : token.light;
  if (token.type === "dimension") {
    const match = /^(-?[\d.]+)(px|rem)$/.exec(value);
    if (match) {
      const px = match[2] === "rem" ? Number(match[1]) * 16 : Number(match[1]);
      return `${Number(px.toFixed(2))} px`;
    }
  }
  if (token.type === "duration") return value.replace(/ms$/, " ms");
  if (token.type === "cubicBezier") return value.replace(/^cubic-bezier\((.*)\)$/, "$1");
  if (token.type === "fontFamily") return value.split(",")[0]?.replace(/"/g, "").trim() ?? value;
  return value;
}

/** The number a field edits, in the unit it shows (px for dimensions, ms for durations). */
export function editableNumber(token: TokenJson): number | null {
  if (!("value" in token)) return null;
  if (token.type === "dimension") {
    const match = /^(-?[\d.]+)(px|rem)$/.exec(token.value);
    if (!match) return null;
    return Number(((match[2] === "rem" ? 16 : 1) * Number(match[1])).toFixed(2));
  }
  if (token.type === "duration") {
    const match = /^([\d.]+)(ms|s)$/.exec(token.value);
    return match ? Number(match[1]) * (match[2] === "s" ? 1000 : 1) : null;
  }
  if (token.type === "number" || token.type === "fontWeight") {
    const n = Number(token.value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** The override a field writes for a number typed in its unit. */
export function overrideFor(type: string, value: number): unknown {
  if (type === "dimension") return { value, unit: "px" };
  if (type === "duration") return { value, unit: "ms" };
  return value;
}

export function unitOf(type: string): string {
  if (type === "dimension") return "px";
  if (type === "duration") return "ms";
  return "";
}

// ---------- Contrast of a palette step, for the step picker ----------

function blend(top: Rgb, bottom: Rgb): Rgb {
  const a = top.alpha;
  return {
    r: top.r * a + bottom.r * (1 - a),
    g: top.g * a + bottom.g * (1 - a),
    b: top.b * a + bottom.b * (1 - a),
    alpha: 1,
  };
}

function colorIn(build: BuildResult, path: string, mode: "light" | "dark"): Rgb | null {
  const token = build.json.tokens[path];
  if (token?.type !== "color") return null;
  const value = "light" in token ? token[mode] : token.value;
  return isHex(value) ? parseHex(value) : null;
}

function isHex(value: string): boolean {
  return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value);
}

/**
 * The contrast of a pair with one of its colors swapped for a candidate, drawn over the page as the
 * browser draws it: the background over the canvas, the foreground over that.
 */
export function pairRatio(
  build: BuildResult,
  pair: { foreground: string; background: string },
  mode: "light" | "dark",
  swap?: { path: string; color: string },
): number | null {
  const canvas = colorIn(build, "color.bg.canvas", mode);
  const own = (path: string) =>
    swap?.path === path
      ? isHex(swap.color)
        ? parseHex(swap.color)
        : null
      : colorIn(build, path, mode);
  const fg = own(pair.foreground);
  const bg = own(pair.background);
  if (!canvas || !fg || !bg) return null;
  const background = blend(bg, canvas);
  return contrastRatio(blend(fg, background), background);
}

/**
 * The contrast a color would reach where the token is used: with the first rule that names it,
 * as the foreground or the background.
 */
export function stepContrast(
  build: BuildResult,
  path: string,
  mode: "light" | "dark",
  candidate: string,
): { ratio: number; minimum: number } | null {
  const rule =
    CONTRAST_RULES.find((r) => r.foreground === path) ??
    CONTRAST_RULES.find((r) => r.background === path);
  if (!rule || !isHex(candidate)) return null;
  const ratio = pairRatio(build, rule, mode, { path, color: candidate });
  return ratio === null ? null : { ratio, minimum: rule.minimum };
}
