import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  inSrgbGamut,
  oklchToRgb,
  oklchToSrgbInGamut,
  parseHex,
  rgbToOklch,
  toHex,
} from "../src/color.ts";

describe("hex colors", () => {
  it("reads short, long and transparent forms", () => {
    expect(toHex(parseHex("#abc"))).toBe("#aabbcc");
    expect(toHex(parseHex("#3B6FD4"))).toBe("#3b6fd4");
    expect(parseHex("#00000080").alpha).toBeCloseTo(0.502, 3);
    expect(toHex(parseHex("#11223380"))).toBe("#11223380");
  });

  it("rejects anything that is not a hex color", () => {
    for (const bad of ["3b6fd4", "#12", "#ggg", "red", "#1234567", ""]) {
      expect(() => parseHex(bad)).toThrow();
    }
  });
});

describe("contrast", () => {
  it("matches WCAG reference values", () => {
    expect(contrastRatio(parseHex("#000"), parseHex("#fff"))).toBeCloseTo(21, 5);
    expect(contrastRatio(parseHex("#767676"), parseHex("#fff"))).toBeCloseTo(4.54, 2);
    expect(contrastRatio(parseHex("#fff"), parseHex("#fff"))).toBe(1);
  });

  it("does not depend on the order of the colors", () => {
    const a = parseHex("#3b6fd4");
    const b = parseHex("#fafafa");
    expect(contrastRatio(a, b)).toBe(contrastRatio(b, a));
  });
});

describe("OKLCH", () => {
  it("round-trips sRGB colors", () => {
    for (const hex of ["#3b6fd4", "#d14343", "#000000", "#ffffff", "#8c8c8c", "#00ff00"]) {
      expect(toHex(oklchToRgb(rgbToOklch(parseHex(hex))))).toBe(hex);
    }
  });

  it("matches published OKLCH values", () => {
    const red = rgbToOklch(parseHex("#ff0000"));
    expect(red.l).toBeCloseTo(0.628, 3);
    expect(red.c).toBeCloseTo(0.2577, 3);
    expect(red.h).toBeCloseTo(29.23, 1);
    const white = rgbToOklch(parseHex("#ffffff"));
    expect(white.l).toBeCloseTo(1, 3);
    expect(white.c).toBeCloseTo(0, 3);
  });

  it("lowers chroma, never lightness, to stay inside sRGB", () => {
    const wanted = { l: 0.7, c: 0.4, h: 145 };
    expect(inSrgbGamut(oklchToRgb(wanted))).toBe(false);
    const mapped = oklchToSrgbInGamut(wanted);
    expect(inSrgbGamut(mapped)).toBe(true);
    const back = rgbToOklch(mapped);
    expect(back.l).toBeCloseTo(0.7, 2);
    expect(back.h).toBeCloseTo(145, 0);
    expect(back.c).toBeLessThan(0.4);
  });
});
