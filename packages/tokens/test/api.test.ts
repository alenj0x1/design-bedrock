import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTheme } from "../src/build.ts";
import * as stable from "../src/index.ts";
import * as internal from "../src/internal.ts";

const source = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");

/** Types leave nothing at runtime, so their names are read from the source. */
function typeNames(code: string): string[] {
  const names: string[] = [];
  for (const [, list = ""] of code.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const [, name = ""] of list.matchAll(/\btype\s+(\w+)/g)) names.push(name);
  }
  for (const [, name = ""] of code.matchAll(/^export\s+(?:interface|type)\s+(\w+)/gm)) {
    names.push(name);
  }
  return names;
}

const surface = (module: object, files: string[]) => ({
  values: Object.keys(module).sort(),
  types: files.flatMap((file) => typeNames(source(file))).sort(),
});

describe("public API", () => {
  it("exports a stable surface from the main entry point", () => {
    expect(surface(stable, ["index.ts"])).toMatchInlineSnapshot(`
      {
        "types": [
          "BehaviorValue",
          "BuildOptions",
          "BuildResult",
          "BuildWarning",
          "CatalogEntry",
          "CatalogOptions",
          "ColorRole",
          "ComponentTokenJson",
          "ContrastResult",
          "ContrastRule",
          "Mode",
          "ModeTokenJson",
          "Oklch",
          "Rgb",
          "SharedTokenJson",
          "Theme",
          "ThemeBehavior",
          "TokenType",
          "TokensJson",
        ],
        "values": [
          "COLOR_ROLES",
          "COMPONENT_CONTRAST_RULES",
          "CONTRAST_RULES",
          "DEFAULT_THEME",
          "MODES",
          "TokenError",
          "buildTheme",
          "contrastRatio",
          "formatCatalog",
          "oklchToSrgbInGamut",
          "parseHex",
          "parseTheme",
          "rgbToOklch",
          "stringifyJson",
          "themeSchema",
          "toHex",
          "tokenCatalog",
        ],
      }
    `);
  });

  it("exports every module from ./internal", () => {
    const modules = [
      ...source("internal.ts").matchAll(/^export \* from "\.\/([\w-]+\.ts)";/gm),
    ].map(([, file = ""]) => file);
    const all = readdirSync(new URL("../src/", import.meta.url)).filter(
      (file) => file.endsWith(".ts") && !["cli.ts", "index.ts", "internal.ts"].includes(file),
    );
    expect(modules.sort()).toEqual(all.sort());
    expect(surface(internal, modules)).toMatchInlineSnapshot(`
      {
        "types": [
          "BehaviorOption",
          "BehaviorValue",
          "BuildOptions",
          "BuildResult",
          "BuildWarning",
          "CatalogEntry",
          "CatalogOptions",
          "ColorRole",
          "ComponentRegistry",
          "ComponentRule",
          "ComponentToken",
          "ComponentTokenJson",
          "ContrastResult",
          "ContrastRule",
          "CssOptions",
          "Mode",
          "ModeTokenJson",
          "Oklch",
          "Palette",
          "PaletteStep",
          "RawToken",
          "RegistryData",
          "Resolved",
          "ResolvedComponents",
          "ResolvedSet",
          "Rgb",
          "SeedStates",
          "SharedTokenJson",
          "Theme",
          "ThemeBehavior",
          "Token",
          "TokenExtensions",
          "TokenMap",
          "TokenSet",
          "TokenType",
          "TokensJson",
          "Variant",
        ],
        "values": [
          "COLOR_ROLES",
          "COMPONENT_CONTRAST_RULES",
          "CONTRAST_RULES",
          "CSS_PREFIX",
          "DEFAULT_THEME",
          "EXTENSION",
          "LAYER_ORDER",
          "MODES",
          "PALETTE_STEPS",
          "SYSTEM_COLORS",
          "THEME_SCHEMA_ID",
          "TOKEN_TYPES",
          "TokenError",
          "VARIANTS",
          "aliasTarget",
          "applyTheme",
          "assertNoVariantCycles",
          "assertUniqueCssNames",
          "baseTokenSet",
          "buildTheme",
          "checkContrast",
          "closestPath",
          "componentRegistry",
          "contrastRatio",
          "createRegistry",
          "cssValue",
          "cssVar",
          "dtcgToRgb",
          "flattenTree",
          "fontWeightNumber",
          "formatCatalog",
          "generatePalette",
          "hasControlCharacters",
          "inSrgbGamut",
          "isHex",
          "isPlainObject",
          "isSafeText",
          "oklchToRgb",
          "oklchToSrgbInGamut",
          "over",
          "parseBehavior",
          "parseComponentTokens",
          "parseHex",
          "parseTheme",
          "quoted",
          "relativeLuminance",
          "resolveAll",
          "resolveComponents",
          "resolveSet",
          "rgbToDtcg",
          "rgbToOklch",
          "seedStates",
          "stringifyJson",
          "themeSchema",
          "toCss",
          "toHex",
          "toJson",
          "toTokenMap",
          "tokenCatalog",
          "tokensForMode",
          "validateValue",
        ],
      }
    `);
  });

  it("keeps the CSS variables of the built-in theme", async () => {
    const names = new Set(
      [...buildTheme().css.matchAll(/(--bd-[A-Za-z0-9_-]+)\s*:/g)].map(([, n]) => n),
    );
    const sorted = [...names].sort((a = "", b = "") => a.localeCompare(b, "en", { numeric: true }));
    await expect(`${sorted.join("\n")}\n`).toMatchFileSnapshot(
      "./__snapshots__/default-theme.css-variables.txt",
    );
  });
});
