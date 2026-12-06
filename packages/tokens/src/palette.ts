import { oklchToSrgbInGamut, type Rgb, relativeLuminance, rgbToOklch } from "./color.ts";

export const PALETTE_STEPS = [
  50, 100, 150, 200, 300, 400, 500, 600, 700, 800, 850, 900, 950,
] as const;
export type PaletteStep = (typeof PALETTE_STEPS)[number];
export type Palette = Record<PaletteStep, Rgb>;

/**
 * Lightness of each step for a gray. Colored steps are matched to the same WCAG luminance, so a
 * step has the same contrast whatever the hue (OKLCH lightness alone leaves saturated blues and
 * purples darker than a gray of equal lightness) and semantic colors keep their contrast.
 */
const LIGHTNESS: Record<PaletteStep, number> = {
  50: 0.975,
  100: 0.945,
  150: 0.92,
  200: 0.895,
  300: 0.82,
  400: 0.72,
  500: 0.62,
  600: 0.54,
  700: 0.47,
  800: 0.39,
  850: 0.345,
  900: 0.3,
  950: 0.245,
};

/** Share of the seed's chroma each step keeps: tints and shades are calmer than the middle. */
const CHROMA: Record<PaletteStep, number> = {
  50: 0.12,
  100: 0.25,
  150: 0.35,
  200: 0.45,
  300: 0.7,
  400: 0.9,
  500: 1,
  600: 1,
  700: 0.9,
  800: 0.72,
  850: 0.62,
  900: 0.55,
  950: 0.45,
};

/** Soft backgrounds keep at least this much chroma (or all of the seed's), so they stay tinted. */
const SOFT_STEPS: readonly PaletteStep[] = [100, 150, 200];
const SOFT_MIN_CHROMA = 0.03;

/**
 * Yellows need their own curve: their shades turn toward orange (in degrees here), or they read
 * as olive, and their tints get more chroma, or pale yellows look gray.
 */
const YELLOW_HUE_SHIFT: Partial<Record<PaletteStep, number>> = {
  600: -8,
  700: -12,
  800: -15,
  850: -17,
  900: -18.5,
  950: -20,
};
const YELLOW_TINT_CHROMA: Partial<Record<PaletteStep, number>> = {
  50: 1.8,
  100: 1.6,
  150: 1.4,
  200: 1.25,
};

/** Builds a palette from a seed color: the seed gives hue and chroma, the curve gives luminance. */
export function generatePalette(seed: Rgb): Palette {
  const { c, h } = rgbToOklch(seed);
  const yellow = yellowness(h);
  const palette = {} as Palette;
  for (const step of PALETTE_STEPS) {
    let chroma = c * CHROMA[step] * (1 + ((YELLOW_TINT_CHROMA[step] ?? 1) - 1) * yellow);
    if (SOFT_STEPS.includes(step)) chroma = Math.max(chroma, Math.min(c, SOFT_MIN_CHROMA));
    const hue = h + (YELLOW_HUE_SHIFT[step] ?? 0) * yellow;
    // A gray's relative luminance is the cube of its OKLab lightness.
    palette[step] = withLuminance(LIGHTNESS[step] ** 3, chroma, hue);
  }
  return palette;
}

/** How much an OKLCH hue is a yellow: fully from 70° to 105°, fading out by 60° and 115°. */
function yellowness(h: number): number {
  return Math.max(0, Math.min(1, (h - 60) / 10, (115 - h) / 10));
}

/** WCAG contrast between neighboring steps in the middle of the palette, about 1.3 to 1.4. */
const STEP_CONTRAST = 1.35;
/** Lighter states stop at the lightest step's luminance: past it a color washes out to white. */
const LIGHTEST = LIGHTNESS[50] ** 3;

export interface SeedStates {
  hover: Rgb;
  active: Rgb;
}

/**
 * The hover and active colors of a solid drawn in the seed itself: they keep its hue and chroma
 * and each is about one palette step darker, or lighter, than the one before. A seed near black,
 * or near the lightest step, takes smaller steps so both fit, down to none for black and white.
 */
export function seedStates(seed: Rgb, direction: "darker" | "lighter"): SeedStates {
  const { c, h } = rgbToOklch(seed);
  const from = relativeLuminance(seed) + 0.05;
  const room = direction === "darker" ? from / 0.05 : (LIGHTEST + 0.05) / from;
  const step = Math.min(STEP_CONTRAST, Math.sqrt(Math.max(room, 1)));
  const factor = direction === "darker" ? 1 / step : step;
  const after = (steps: number) => withLuminance(from * factor ** steps - 0.05, c, h);
  return { hover: after(1), active: after(2) };
}

/** Finds the in-gamut color of this chroma and hue whose relative luminance is `target`. */
function withLuminance(target: number, c: number, h: number): Rgb {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const l = (low + high) / 2;
    if (relativeLuminance(oklchToSrgbInGamut({ l, c, h })) < target) low = l;
    else high = l;
  }
  return oklchToSrgbInGamut({ l: (low + high) / 2, c, h });
}
