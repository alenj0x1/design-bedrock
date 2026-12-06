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
  fontStackOf,
  isPill,
  newDoc,
  normalizeHex,
  overrideOf,
  rename,
  seedOf,
  setCanvas,
  setEasing,
  setFontStack,
  setPill,
  setSeed,
  setToken,
  type ThemeDoc,
} from "../src/state/theme-doc.ts";

const base = newDoc("Test");

/** The document is a valid theme and every color pair reaches its contrast. */
function expectPasses(doc: ThemeDoc) {
  expect(() => parseTheme(doc)).not.toThrow();
  const failures = buildTheme(doc).contrast.filter((result) => !result.pass);
  expect(failures).toEqual([]);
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
      const doc = setFontStack(base, name);
      expect(fontStackOf(doc)).toBe(name);
      expectPasses(doc);
    },
  );

  it("calls a font stack the Studio did not write custom", () => {
    expect(fontStackOf(setToken(base, "font.family.sans", ["Comic Neue", "sans-serif"]))).toBe(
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
