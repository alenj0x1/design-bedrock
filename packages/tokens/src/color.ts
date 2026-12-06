/** A color in gamma-encoded sRGB, every channel in the 0–1 range. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
  alpha: number;
}

/** A color in OKLCH: lightness 0–1, chroma ≥ 0, hue in degrees. */
export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function isHex(value: string): boolean {
  return HEX.test(value);
}

export function parseHex(hex: string): Rgb {
  if (!isHex(hex)) {
    throw new Error(`"${hex}" is not a hex color (#rgb, #rgba, #rrggbb or #rrggbbaa)`);
  }
  let digits = hex.slice(1);
  if (digits.length <= 4) {
    digits = [...digits].map((d) => d + d).join("");
  }
  const channel = (i: number) => Number.parseInt(digits.slice(i, i + 2), 16) / 255;
  return {
    r: channel(0),
    g: channel(2),
    b: channel(4),
    alpha: digits.length === 8 ? channel(6) : 1,
  };
}

export function toHex(color: Rgb): string {
  const byte = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, "0");
  const alpha = color.alpha < 1 ? byte(color.alpha) : "";
  return `#${byte(color.r)}${byte(color.g)}${byte(color.b)}${alpha}`;
}

function toLinear(v: number): number {
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function fromLinear(v: number): number {
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
}

/** WCAG 2 relative luminance. */
export function relativeLuminance(color: Rgb): number {
  return 0.2126 * toLinear(color.r) + 0.7152 * toLinear(color.g) + 0.0722 * toLinear(color.b);
}

/** WCAG 2 contrast ratio between two opaque colors (1–21). */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function rgbToOklch(color: Rgb): Oklch {
  const r = toLinear(color.r);
  const g = toLinear(color.g);
  const b = toLinear(color.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.hypot(A, B);
  const h = c < 1e-7 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return { l: L, c, h };
}

/** Converts OKLCH to sRGB without clamping: channels can fall outside 0–1. */
export function oklchToRgb(color: Oklch, alpha = 1): Rgb {
  const hue = (color.h * Math.PI) / 180;
  const A = color.c * Math.cos(hue);
  const B = color.c * Math.sin(hue);
  const l = (color.l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (color.l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (color.l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return {
    r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    alpha,
  };
}

export function inSrgbGamut(color: Rgb, epsilon = 1e-6): boolean {
  return [color.r, color.g, color.b].every((v) => v >= -epsilon && v <= 1 + epsilon);
}

/**
 * Maps an OKLCH color into sRGB by lowering its chroma, keeping lightness and hue,
 * so a palette step never shifts in lightness when its hue cannot be shown at full chroma.
 */
export function oklchToSrgbInGamut(color: Oklch): Rgb {
  const direct = oklchToRgb(color);
  if (inSrgbGamut(direct)) return clampRgb(direct);
  let low = 0;
  let high = color.c;
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    if (inSrgbGamut(oklchToRgb({ ...color, c: mid }))) low = mid;
    else high = mid;
  }
  return clampRgb(oklchToRgb({ ...color, c: low }));
}

function clampRgb(color: Rgb): Rgb {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return { r: clamp(color.r), g: clamp(color.g), b: clamp(color.b), alpha: color.alpha };
}
