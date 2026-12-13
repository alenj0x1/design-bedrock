import manifest from "./manifest.json" with { type: "json" };

// The web fonts the Studio bundles (public/fonts, written by scripts/vendor-fonts.ts). Pure data:
// the Studio, its preview and the export snippets all look families up here, so a name from a
// theme only ever selects an entry; it never becomes a file path, a URL or a snippet itself.

export type FontCategory = "sans" | "serif" | "mono" | "rounded";

export interface FontFile {
  file: string;
  /** One weight, or "min max" for a variable file. */
  weight: string;
  unicodeRange: string;
}

export interface WebFont {
  id: string;
  family: string;
  category: FontCategory;
  variable: boolean;
  /** Min and max of a variable font; every bundled weight of a static one. */
  weights: readonly number[];
  license: string;
  package: string;
  version: string;
  files: readonly FontFile[];
}

export const WEB_FONTS: readonly WebFont[] = manifest.families as WebFont[];

const BY_ID = new Map(WEB_FONTS.map((font) => [font.id, font]));
const BY_FAMILY = new Map(WEB_FONTS.map((font) => [font.family, font]));

export function webFont(id: string): WebFont | undefined {
  return BY_ID.get(id);
}

/** The bundled font with exactly this family name, if any. */
export function webFontByFamily(name: unknown): WebFont | undefined {
  return typeof name === "string" ? BY_FAMILY.get(name) : undefined;
}

/** What follows a web font in the theme, for a page that has not loaded it (yet). */
export const FALLBACKS: Record<FontCategory, readonly string[]> = {
  sans: ["ui-sans-serif", "system-ui", "sans-serif"],
  rounded: ["ui-rounded", "ui-sans-serif", "system-ui", "sans-serif"],
  serif: ["ui-serif", "Georgia", "serif"],
  mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
};

/**
 * The family list the Studio writes for a web font. Fontsource names its variable families
 * "<family> Variable", so that name follows: the theme works with Google Fonts and Fontsource.
 */
export function webFontStack(font: WebFont): string[] {
  return [
    font.family,
    ...(font.variable ? [`${font.family} Variable`] : []),
    ...FALLBACKS[font.category],
  ];
}

/** Path of a bundled file, relative to the Studio's pages. */
export function fontFileUrl(font: WebFont, file: FontFile): string {
  return `fonts/${font.id}/${file.file}`;
}

/** The weights to ask Google Fonts for: a range for a variable font, a list otherwise. */
function googleWeights(font: WebFont): string {
  return font.variable ? `${font.weights[0]}..${font.weights[1]}` : font.weights.join(";");
}

/** The `<link>` elements that load the fonts from Google Fonts. */
export function googleFontsSnippet(fonts: readonly WebFont[]): string {
  const families = fonts
    .map((font) => `family=${font.family.replaceAll(" ", "+")}:wght@${googleWeights(font)}`)
    .join("&");
  return [
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families}&display=swap">`,
  ].join("\n");
}

/** The Fontsource packages to install and the imports that load them. */
export function fontsourceSnippet(fonts: readonly WebFont[]): string {
  const imports = fonts.flatMap((font) =>
    font.variable
      ? [`import "${font.package}";`]
      : font.weights.map((weight) => `import "${font.package}/${weight}.css";`),
  );
  return [`npm i ${fonts.map((font) => font.package).join(" ")}`, "", ...imports].join("\n");
}
