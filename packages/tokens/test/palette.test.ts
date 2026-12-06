import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  inSrgbGamut,
  oklchToRgb,
  oklchToSrgbInGamut,
  parseHex,
  relativeLuminance,
  rgbToOklch,
} from "../src/color.ts";
import { generatePalette, PALETTE_STEPS, seedStates } from "../src/palette.ts";

const SEEDS = [
  "#3b6fd4",
  "#d14343",
  "#c98a1b",
  "#2f9e5b",
  "#ffd400",
  "#facc15",
  "#00e5ff",
  "#ff00ff",
  "#6b7280",
  "#808080",
];

/** How far hue `to` is from hue `from`, in degrees from -180 to 180. */
const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;

describe("generatePalette", () => {
  it.each(SEEDS)("goes from light to dark for %s", (seed) => {
    const palette = generatePalette(parseHex(seed));
    const luminance = PALETTE_STEPS.map((step) => relativeLuminance(palette[step]));
    for (let i = 1; i < luminance.length; i++) {
      expect(luminance[i]).toBeLessThan(luminance[i - 1] as number);
    }
  });

  it.each(SEEDS)("stays inside sRGB for %s", (seed) => {
    const palette = generatePalette(parseHex(seed));
    for (const step of PALETTE_STEPS) expect(inSrgbGamut(palette[step])).toBe(true);
  });

  it("keeps the seed's hue in the middle steps", () => {
    const seed = parseHex("#3b6fd4");
    const palette = generatePalette(seed);
    const hue = rgbToOklch(seed).h;
    for (const step of [400, 500, 600, 700] as const) {
      expect(rgbToOklch(palette[step]).h).toBeCloseTo(hue, 0);
    }
  });

  it.each(SEEDS)("gives each step of %s the luminance of the same gray step", (seed) => {
    const palette = generatePalette(parseHex(seed));
    const gray = generatePalette(parseHex("#808080"));
    for (const step of PALETTE_STEPS) {
      const ratio = relativeLuminance(palette[step]) / relativeLuminance(gray[step]);
      expect(ratio).toBeCloseTo(1, 2);
    }
  });

  it("gives grays for a gray seed", () => {
    const palette = generatePalette(parseHex("#808080"));
    for (const step of PALETTE_STEPS) expect(rgbToOklch(palette[step]).c).toBeLessThan(0.002);
  });

  it("is the same every time for the same seed", () => {
    expect(generatePalette(parseHex("#3b6fd4"))).toEqual(generatePalette(parseHex("#3b6fd4")));
  });

  it("turns the shades of a yellow toward orange, step by step", () => {
    const seed = parseHex("#facc15");
    const hue = rgbToOklch(seed).h;
    const palette = generatePalette(seed);
    for (const step of [50, 100, 150, 200, 300, 400, 500] as const) {
      expect(turn(hue, rgbToOklch(palette[step]).h)).toBeCloseTo(0, 1);
    }
    const turns = ([600, 700, 800, 850, 900, 950] as const).map((step) =>
      turn(hue, rgbToOklch(palette[step]).h),
    );
    for (let i = 1; i < turns.length; i++) {
      expect(turns[i]).toBeLessThan(turns[i - 1] as number);
    }
    expect(turns[0]).toBeLessThan(-5);
    expect(turns.at(-1)).toBeCloseTo(-20, 1);
  });

  it.each([20, 50, 120, 150, 262, 330])("keeps every step at hue %i", (h) => {
    const seed = oklchToSrgbInGamut({ l: 0.6, c: 0.12, h });
    const hue = rgbToOklch(seed).h;
    const palette = generatePalette(seed);
    for (const step of PALETTE_STEPS) {
      expect(Math.abs(turn(hue, rgbToOklch(palette[step]).h))).toBeLessThan(0.5);
    }
  });

  it("brings the yellow curve in gradually at the edges of the yellows", () => {
    const darkestTurn = (h: number) => {
      const seed = oklchToSrgbInGamut({ l: 0.8, c: 0.15, h });
      return turn(rgbToOklch(seed).h, rgbToOklch(generatePalette(seed)[950]).h);
    };
    expect(darkestTurn(65)).toBeCloseTo(-10, 1);
    expect(darkestTurn(110)).toBeCloseTo(-10, 1);
    for (let h = 50; h < 125; h++) {
      expect(Math.abs(darkestTurn(h + 1) - darkestTurn(h))).toBeLessThanOrEqual(2.01);
    }
  });

  it("gives pale yellows more chroma than the tints of other hues", () => {
    const share = (h: number, step: 50 | 100 | 150 | 200) => {
      const seed = oklchToSrgbInGamut({ l: 0.75, c: 0.1, h });
      return rgbToOklch(generatePalette(seed)[step]).c / rgbToOklch(seed).c;
    };
    for (const step of [50, 100, 150, 200] as const) {
      expect(share(95, step)).toBeGreaterThan(share(262, step) * 1.2);
    }
  });

  it.each(["#6b7280", "#64748b", "#a39a72", "#3b6fd4"])(
    "keeps the soft steps of %s tinted, as far as sRGB allows",
    (hex) => {
      const least = Math.min(rgbToOklch(parseHex(hex)).c, 0.03);
      const palette = generatePalette(parseHex(hex));
      for (const step of [100, 150, 200] as const) {
        const color = rgbToOklch(palette[step]);
        const atGamutEdge = !inSrgbGamut(oklchToRgb({ ...color, c: color.c + 0.001 }));
        expect(color.c > least - 1e-4 || atGamutEdge).toBe(true);
      }
    },
  );

  it("tints the soft steps of a nearly gray seed with all of its chroma", () => {
    const seed = parseHex("#6b7280");
    const palette = generatePalette(seed);
    for (const step of [100, 150, 200] as const) {
      expect(rgbToOklch(palette[step]).c).toBeCloseTo(rgbToOklch(seed).c, 3);
    }
  });
});

describe("seedStates", () => {
  /** The contrast from the seed to hover, and from hover to active. */
  const steps = (hex: string, direction: "darker" | "lighter") => {
    const seed = parseHex(hex);
    const { hover, active } = seedStates(seed, direction);
    return [contrastRatio(seed, hover), contrastRatio(hover, active)];
  };

  it("keeps the seed's hue and chroma, one palette step apart", () => {
    const seed = parseHex("#3b6fd4");
    for (const direction of ["darker", "lighter"] as const) {
      const { hover, active } = seedStates(seed, direction);
      for (const state of [hover, active]) {
        const color = rgbToOklch(state);
        expect(color.h).toBeCloseTo(rgbToOklch(seed).h, 1);
        const atGamutEdge = !inSrgbGamut(oklchToRgb({ ...color, c: color.c + 0.001 }));
        expect(Math.abs(color.c - rgbToOklch(seed).c) < 1e-3 || atGamutEdge).toBe(true);
      }
      expect(contrastRatio(seed, hover)).toBeCloseTo(1.35, 3);
      expect(contrastRatio(hover, active)).toBeCloseTo(1.35, 3);
    }
  });

  it("goes darker or lighter as asked", () => {
    const seed = parseHex("#7c3aed");
    const darker = seedStates(seed, "darker");
    expect(relativeLuminance(darker.hover)).toBeLessThan(relativeLuminance(seed));
    expect(relativeLuminance(darker.active)).toBeLessThan(relativeLuminance(darker.hover));
    const lighter = seedStates(seed, "lighter");
    expect(relativeLuminance(lighter.hover)).toBeGreaterThan(relativeLuminance(seed));
    expect(relativeLuminance(lighter.active)).toBeGreaterThan(relativeLuminance(lighter.hover));
  });

  it("takes smaller, equal steps where a full step does not fit", () => {
    const [navyHover, navyActive] = steps("#1e293b", "darker") as [number, number];
    expect(navyHover).toBeLessThan(1.35);
    expect(navyHover).toBeGreaterThan(1.1);
    expect(navyActive).toBeCloseTo(navyHover, 3);
    const yellow = seedStates(parseHex("#facc15"), "lighter");
    expect(relativeLuminance(yellow.active)).toBeCloseTo(0.975 ** 3, 3);
  });

  it("stays put at black and white", () => {
    for (const ratio of [...steps("#000000", "darker"), ...steps("#ffffff", "lighter")]) {
      expect(ratio).toBeCloseTo(1, 3);
    }
  });
});
