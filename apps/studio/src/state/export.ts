import type { BuildResult } from "@design-bedrock/tokens";
import { fontsourceSnippet, googleFontsSnippet } from "../fonts/catalog.ts";
import { type ThemeDoc, webFontsOf } from "./theme-doc.ts";

// What the Export dialog hands out. Pure, so every escape is tested alone.

/** The published theme schema. An exported file always names this one, never the theme's own. */
export const THEME_SCHEMA_URL = "https://designbedrock.alenj.dev/schemas/theme.v1.schema.json";

export interface ExportFile {
  name: string;
  text: string;
  type: string;
}

/**
 * A file name from a theme name: lowercase letters, digits and dashes, at most 40 characters, or
 * "theme" when nothing is left. Accents are dropped ("Café" → "cafe").
 */
export function fileSlug(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  return slug || "theme";
}

/**
 * The theme document as a file. `$schema` is rewritten to the published schema: a hostile one
 * would make an editor fetch an address of the theme author's choosing.
 */
export function themeFile(doc: ThemeDoc): ExportFile {
  const { $schema: _ignored, ...rest } = doc;
  return {
    name: `${fileSlug(doc.name)}.theme.json`,
    text: `${JSON.stringify({ $schema: THEME_SCHEMA_URL, ...rest }, null, 2)}\n`,
    type: "application/json",
  };
}

/** The built CSS; `toCss` already escapes names, the header comment and the selector. */
export function cssFile(build: BuildResult): ExportFile {
  return { name: "tokens.css", text: build.css, type: "text/css" };
}

/**
 * How to use the files in a project. Only the file name, a slug, comes from the theme; the font
 * snippets come from the bundled catalog, for the web fonts the theme names.
 */
export function codeSnippets(doc: ThemeDoc) {
  const file = themeFile(doc).name;
  const fonts = webFontsOf(doc);
  return {
    fonts: fonts.map((font) => font.family),
    googleFonts: fonts.length ? googleFontsSnippet(fonts) : null,
    fontsource: fonts.length ? fontsourceSnippet(fonts) : null,
    cli: `bedrock-tokens --theme ${file} --out src/styles --strict`,
    css: [
      '@import "./styles/tokens.css";',
      "",
      ".button {",
      "  height: var(--bd-control-height);",
      "  border-radius: var(--bd-control-radius);",
      "  background: var(--bd-color-accent-solid);",
      "  color: var(--bd-color-accent-on-solid);",
      "}",
    ].join("\n"),
  };
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}
