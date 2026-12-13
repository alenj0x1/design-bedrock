import { buildTheme, parseTheme } from "@design-bedrock/tokens";
import { describe, expect, it } from "vitest";
import {
  CANVAS_STEPS,
  CONTROLS,
  type ControlName,
  canvasOf,
  DEFAULT_SEEDS,
  EASINGS,
  type Easing,
  easingOf,
  FONT_STACKS,
  type FontStack,
  fontOf,
  isPill,
  newDoc,
  normalizeHex,
  overrideOf,
  rename,
  seedOf,
  setCanvas,
  setEasing,
  setFont,
  setPill,
  setSeed,
  setToken,
  setTokens,
  type ThemeDoc,
  webFontsFor,
  webFontsOf,
} from "../src/state/theme-doc.ts";

const base = newDoc("Test");

/** The document is a valid theme and every color pair reaches its contrast. */
function expectPasses(doc: ThemeDoc) {
  expect(() => parseTheme(doc)).not.toThrow();
  const failures = buildTheme(doc).contrast.filter((result) => !result.pass);
  expect(failures).toEqual([]);
}

/** Every token path a document overrides, such as "radius.md". */
function overriddenPaths(doc: ThemeDoc): string[] {
  const paths: string[] = [];
  const walk = (node: unknown, path: string[]) => {
    if (typeof node !== "object" || node === null) return;
    if ("$value" in node) paths.push(path.join("."));
    else for (const [key, child] of Object.entries(node)) walk(child, [...path, key]);
  };
  walk(doc.tokens, []);
  return paths;
}

/** A slightly different value of the same kind. */
function nudge(value: unknown): unknown {
  if (typeof value === "number") return value + 0.07;
  const dimension = value as { value: number; unit: string };
  return { ...dimension, value: dimension.value + 0.375 };
}

describe("setToken", () => {
  it("writes an override and leaves the old document untouched", () => {
    const next = setToken(base, "radius.md", { value: 4, unit: "px" });
    expect(overrideOf(next, "radius.md")).toEqual({ value: 4, unit: "px" });
    expect(base).toEqual({ name: "Test" });
  });

  it("prunes the groups a cleared token leaves empty", () => {
    const next = setToken(
      setToken(base, "radius.md", { value: 4, unit: "px" }),
      "radius.md",
      undefined,
    );
    expect(next).toEqual({ name: "Test" });
  });

  it("shares the branches that do not change", () => {
    const one = setToken(setToken(base, "radius.md", { value: 4, unit: "px" }), "space.4", {
      value: 1,
      unit: "rem",
    });
    const two = setToken(one, "space.4", { value: 2, unit: "rem" });
    const tokens = (doc: typeof one) => doc.tokens as Record<string, unknown>;
    expect(tokens(two).radius).toBe(tokens(one).radius);
  });

  it("writes mode overrides under modes", () => {
    expect(setCanvas(base, "dark", "900")).toEqual({
      name: "Test",
      modes: { dark: { color: { bg: { canvas: { $value: "{palette.gray.900}" } } } } },
    });
  });
});

describe("seeds", () => {
  it("keeps a seed in lower case and drops the default", () => {
    expect(seedOf(setSeed(base, "accent", "#ABCDEF"), "accent")).toBe("#abcdef");
    expect(setSeed(setSeed(base, "accent", "#abcdef"), "accent", DEFAULT_SEEDS.accent)).toEqual(
      base,
    );
  });

  it("ignores an invalid seed", () => {
    expect(setSeed(base, "danger", "red")).toBe(base);
  });

  it.each([
    ["#abc", "#abc"],
    ["ABC", "#abc"],
    [" #AABBCC ", "#aabbcc"],
    ["aabbcc", "#aabbcc"],
    ["#abcd", null],
    ["##abc", null],
    ["", null],
  ])("normalizeHex(%j) is %j", (text, expected) => {
    expect(normalizeHex(text)).toBe(expected);
  });
});

describe("controls", () => {
  const names = Object.keys(CONTROLS) as ControlName[];

  it.each(names)("%s reads back what it writes, and its default clears it", (name) => {
    const c = CONTROLS[name];
    for (const value of [c.min, c.max, ...c.stops]) {
      const doc = c.write(base, value);
      expect(c.read(doc)).toBeCloseTo(value, 2);
      if (value === c.fallback) expect(doc).toEqual(base);
    }
    expect(c.read(base)).toBe(c.fallback);
  });

  it.each(names)("%s clamps values out of range", (name) => {
    const c = CONTROLS[name];
    expect(c.read(c.write(base, c.max + 1000))).toBeCloseTo(c.max, 2);
    expect(c.read(c.write(base, c.min - 1000))).toBeCloseTo(c.min, 2);
  });

  it.each(names)("%s is never custom at a value it wrote itself", (name) => {
    const c = CONTROLS[name];
    expect(c.isCustom(base)).toBe(false);
    for (const value of [c.min, c.max, ...c.stops])
      expect(c.isCustom(c.write(base, value))).toBe(false);
  });

  it.each(names)("%s turns custom when one of its tokens is edited by hand", (name) => {
    const c = CONTROLS[name];
    const written = c.write(base, c.max);
    for (const path of overriddenPaths(written)) {
      const value = overrideOf(written, path);
      const edited = setToken(written, path, nudge(value));
      // Editing the token the control reads only moves the control; any other token is a hand edit.
      if (c.read(edited) !== c.read(written)) continue;
      expect(c.isCustom(edited), path).toBe(true);
      expect(c.isCustom(c.write(edited, c.min))).toBe(false);
    }
  });

  it("the same values in another unit or key order are not custom", () => {
    const rem = setTokens(base, {
      "radius.sm": { unit: "rem", value: 0.375 },
      "radius.md": { value: 0.75, unit: "rem" },
      "radius.lg": { value: 18, unit: "px" },
      "radius.xl": { unit: "px", value: 24 },
    });
    expect(CONTROLS.radius.read(rem)).toBe(12);
    expect(CONTROLS.radius.isCustom(rem)).toBe(false);
    const seconds = setTokens(base, {
      "duration.fast": { value: 0.12, unit: "s" },
      "duration.normal": { value: 0.2, unit: "s" },
      "duration.slow": { value: 0.32, unit: "s" },
    });
    expect(CONTROLS.duration.isCustom(seconds)).toBe(false);
  });

  it("a value read with its other tokens missing is custom", () => {
    expect(CONTROLS.radius.isCustom(setToken(base, "radius.md", { value: 12, unit: "px" }))).toBe(
      true,
    );
  });

  it.each(names)("%s at either end builds a theme that passes every contrast rule", (name) => {
    const c = CONTROLS[name];
    for (const value of [c.min, c.max]) {
      const doc = c.write(base, value);
      expectPasses(doc);
    }
  });
});

describe("choices", () => {
  it("turns pill controls on and off", () => {
    const on = setPill(base, true);
    expect(isPill(on)).toBe(true);
    expect(setPill(on, false)).toEqual(base);
  });

  it.each(Object.keys(FONT_STACKS) as FontStack[])(
    "font stack %s round-trips and builds",
    (name) => {
      const doc = setFont(base, "sans", name);
      expect(fontOf(doc, "sans")).toBe(name);
      expect(webFontsOf(doc)).toEqual([]);
      expectPasses(doc);
    },
  );

  it("picks bundled web fonts for sans and mono and detects custom stacks", () => {
    const sans = webFontsFor("sans")[0];
    const mono = webFontsFor("mono")[0];
    if (!sans || !mono) throw new Error("expected bundled fonts");
    const doc = setFont(setFont(base, "sans", sans.id), "mono", mono.id);
    expect(fontOf(doc, "sans")).toBe(sans.id);
    expect(fontOf(doc, "mono")).toBe(mono.id);
    expect(webFontsOf(doc)).toEqual([sans, mono]);
    expectPasses(doc);

    expect(fontOf(setToken(base, "font.family.sans", ["Comic Neue", "sans-serif"]), "sans")).toBe(
      "custom",
    );
  });

  it.each(Object.keys(EASINGS) as Easing[])("easing %s round-trips and builds", (name) => {
    const doc = setEasing(base, name);
    expect(easingOf(doc)).toBe(name);
    expectPasses(doc);
  });

  it.each(["light", "dark"] as const)("every %s canvas step round-trips and builds", (mode) => {
    for (const step of CANVAS_STEPS[mode]) {
      const doc = setCanvas(base, mode, step);
      expect(canvasOf(doc, mode)).toBe(step);
      expectPasses(doc);
    }
  });

  it("renames without touching the rest", () => {
    const doc = setPill(base, true);
    expect(rename(doc, "Other")).toEqual({ ...doc, name: "Other" });
  });
});
