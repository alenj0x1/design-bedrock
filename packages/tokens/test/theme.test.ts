import { describe, expect, it } from "vitest";
import { buildTheme } from "../src/build.ts";
import { oklchToSrgbInGamut, parseHex, toHex } from "../src/color.ts";
import { type ContrastRule, checkContrast } from "../src/contrast.ts";
import { flattenTree, rgbToDtcg, TokenError, toTokenMap } from "../src/dtcg.ts";
import { type ModeTokenJson, stringifyJson } from "../src/json.ts";
import { applyTheme, type ColorRole, parseTheme } from "../src/theme.ts";
import { type Mode, resolveSet, type TokenSet } from "../src/token-set.ts";

const FALLBACK: Record<ColorRole, string> = {
  accent: "#3b6fd4",
  danger: "#d14343",
  warning: "#c98a1b",
  success: "#2f9e5b",
};
const ROLES = ["accent", "danger", "warning", "success", "neutral"];

/**
 * A small base with the solid colors of the given roles laid out as the real tokens lay them:
 * light solids get darker on hover, dark ones lighter.
 */
function solidsBase(roles: readonly string[] = ROLES): TokenSet {
  const gray = Object.fromEntries(
    Object.entries({
      0: "#ffffff",
      50: "#fafafa",
      100: "#f4f4f4",
      200: "#e5e5e5",
      800: "#2e2e2e",
      900: "#1f1f1f",
      925: "#1c1c1c",
      950: "#161616",
    }).map(([step, hex]) => [step, { $value: rgbToDtcg(parseHex(hex)) }]),
  );
  const shared = toTokenMap(flattenTree({ palette: { $type: "color", gray } }));
  const mode = (canvas: number, surface: number, colors: number[], grays: number[]) => {
    const solids = (role: string) => {
      const [palette, steps] = role === "neutral" ? ["gray", grays] : [role, colors];
      const indicator = {
        indicator: { $value: `{palette.accent.${colors[0]}}` },
        "on-indicator": { $value: "{palette.gray.0}" },
      };
      return {
        solid: { $value: `{palette.${palette}.${steps[0]}}` },
        "solid-hover": { $value: `{palette.${palette}.${steps[1]}}` },
        "solid-active": { $value: `{palette.${palette}.${steps[2]}}` },
        "on-solid": {
          $value: "{palette.gray.0}",
          $extensions: { "dev.design-bedrock": { forcedColors: "HighlightText" } },
        },
        ...(role === "accent" ? indicator : {}),
      };
    };
    const tree = {
      color: {
        $type: "color",
        bg: {
          canvas: { $value: `{palette.gray.${canvas}}` },
          surface: { $value: `{palette.gray.${surface}}` },
        },
        ...Object.fromEntries(roles.map((role) => [role, solids(role)])),
      },
    };
    return toTokenMap(flattenTree(tree), shared);
  };
  return {
    shared,
    modes: {
      light: mode(50, 0, [600, 700, 800], [800, 900, 950]),
      dark: mode(950, 925, [400, 300, 200], [200, 100, 0]),
    },
  };
}

const apply = (theme: unknown, base = solidsBase()) =>
  applyTheme(base, parseTheme(theme), FALLBACK);
const valueIn = (set: TokenSet, mode: Mode, path: string) => set.modes[mode].get(path)?.value;

/** What the components ask of solid colors: readable text, and a seed that stands out. */
const SOLID_RULES: ContrastRule[] = [
  ...ROLES.flatMap((role) => [
    ...["solid", "solid-hover", "solid-active"].map((state) => ({
      foreground: `color.${role}.on-solid`,
      background: `color.${role}.${state}`,
      minimum: 4.5,
    })),
    ...["color.bg.canvas", "color.bg.surface"].map((background) => ({
      foreground: `color.${role}.solid`,
      background,
      minimum: 3,
    })),
  ]),
  { foreground: "color.accent.on-indicator", background: "color.accent.indicator", minimum: 3 },
];

describe("parseTheme", () => {
  it("needs only a name", () => {
    expect(parseTheme({ name: "Plain" })).toEqual({
      name: "Plain",
      colors: {},
      tokens: [],
      modes: { light: [], dark: [] },
      components: [],
      componentModes: { light: [], dark: [] },
      behavior: {},
    });
  });

  it.each([
    [[], "a theme must be a JSON object"],
    [{ name: "A", colours: {} }, '"colours" is not a theme property'],
    [{ name: "A", $schema: 1 }, "$schema: must be text"],
    [{}, "name: must be text"],
    [{ name: "  " }, "name: must be text"],
    [{ name: "x".repeat(81) }, "name: must be text"],
    [{ name: "😀".repeat(81) }, "name: must be text"],
    [{ name: "A\u0000B" }, "name: must be text"],
    [{ name: "A\ud800B" }, "name: must be text"],
    [{ name: "A\u202eB" }, "name: must be text"],
    [{ name: "A", version: 2 }, "version: only version 1"],
    [{ name: "A", colors: { primary: "#3366cc" } }, 'colors: "primary" is not a color role'],
    [{ name: "A", colors: { accent: "blue" } }, "colors.accent: must be a hex color"],
    [{ name: "A", colors: { accent: "#3366cc80" } }, "colors.accent: must be a hex color"],
    [{ name: "A", modes: { dim: {} } }, 'modes: "dim" is not a mode'],
    [{ name: "A", tokens: { "a b": {} } }, "invalid name"],
  ])("rejects %j", (input, message) => {
    expect(() => parseTheme(input)).toThrow(message);
  });

  it("counts the name in characters, as the schema does", () => {
    expect(parseTheme({ name: "😀".repeat(41) }).name).toHaveLength(82);
    expect(parseTheme({ name: "😀".repeat(80) }).name).toHaveLength(160);
  });

  it("accepts a $schema address", () => {
    expect(parseTheme({ $schema: "./theme.schema.json", name: "A" }).name).toBe("A");
  });

  it.each([
    ["a theme property", (key: string) => ({ name: "A", [key]: 1 })],
    ["a color role", (key: string) => ({ name: "A", colors: { [key]: "#3366cc" } })],
    ["a mode", (key: string) => ({ name: "A", modes: { [key]: {} } })],
  ])("quotes an unknown key in place of %s", (_, theme) => {
    let message = "";
    try {
      parseTheme(theme("\u001b]52;c;cHduZWQ=\u0007"));
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('"\\u001b]52;c;cHduZWQ=\\u0007"');
    expect(message).not.toContain("\u001b");
    expect(message).not.toContain("\u0007");
  });
});

describe("applying a theme", () => {
  it("changes a shared token and everything that follows it", () => {
    const { css, json } = buildTheme({
      name: "Round",
      tokens: { control: { radius: { $value: "{radius.full}" } } },
    });
    expect(css).toContain("--bd-control-radius: var(--bd-radius-full);");
    expect(json.tokens["control.radius"]).toMatchObject({ value: "9999px", alias: "radius.full" });
  });

  it("changes a mode color only in that mode", () => {
    const { json } = buildTheme({
      name: "Warm canvas",
      modes: { light: { color: { bg: { canvas: { $value: "{palette.gray.0}" } } } } },
    });
    expect(json.tokens["color.bg.canvas"]).toMatchObject({ light: "#ffffff", dark: "#161616" });
  });

  it("makes palettes from the seed colors", () => {
    const { json } = buildTheme({ name: "Green", colors: { accent: "#2f9e5b" } });
    const accent = json.tokens["color.accent.solid"];
    const success = json.tokens["color.success.solid"];
    expect(accent).toBeDefined();
    expect(accent).toMatchObject({ light: (success as { light: string }).light });
  });

  it("explains where a token can be changed", () => {
    expect(() =>
      buildTheme({
        name: "A",
        tokens: { color: { bg: { canvas: { $value: "{palette.gray.0}" } } } },
      }),
    ).toThrow('set it under "modes.light" or "modes.dark"');
    expect(() =>
      buildTheme({
        name: "A",
        modes: { dark: { control: { radius: { $value: "{radius.sm}" } } } },
      }),
    ).toThrow('set it under "tokens"');
    expect(() =>
      buildTheme({ name: "A", tokens: { brand: { $type: "number", $value: 1 } } }),
    ).toThrow("brand: is not a token that tokens can change");
  });

  it("keeps each token's type", () => {
    expect(() =>
      buildTheme({ name: "A", tokens: { control: { radius: { $type: "number", $value: 4 } } } }),
    ).toThrow("control.radius: is a dimension token, not number");
    expect(() =>
      buildTheme({ name: "A", tokens: { control: { radius: { $value: "{duration.fast}" } } } }),
    ).toThrow("which is duration");
    expect(() =>
      buildTheme({ name: "A", tokens: { control: { $type: "number", radius: { $value: 4 } } } }),
    ).toThrow("control.radius: is a dimension token, not number");
    expect(() =>
      buildTheme({
        name: "A",
        tokens: { control: { radius: { $type: "number", $value: "{radius.full}" } } },
      }),
    ).toThrow("control.radius: is a dimension token, not number");
  });

  it("gives an alias the type of its target, not of its group", () => {
    const { css } = buildTheme({
      name: "A",
      tokens: { control: { $type: "number", radius: { $value: "{radius.full}" } } },
    });
    expect(css).toContain("--bd-control-radius: var(--bd-radius-full);");
  });

  it("checks override values", () => {
    expect(() =>
      buildTheme({
        name: "A",
        tokens: { control: { radius: { $value: { value: 4, unit: "em" } } } },
      }),
    ).toThrow("control.radius: a dimension is");
  });

  it("draws a light seed only where it stands out, with dark text on it", () => {
    const { json, contrast } = buildTheme({ name: "Yellow", colors: { accent: "#ffd400" } });
    const solid = json.tokens["color.accent.solid"] as ModeTokenJson;
    expect(solid).toMatchObject({ dark: "#ffd400", alias: { dark: "palette.accent.seed" } });
    expect(solid.alias?.light).not.toBe("palette.accent.seed");
    expect(json.tokens["color.accent.on-solid"]).toMatchObject({
      alias: { light: "palette.gray.0", dark: "palette.accent.950" },
    });
    expect(contrast.filter((r) => r.foreground === "color.accent.on-solid" && !r.pass)).toEqual([]);
  });

  it("needs an opaque page background", () => {
    const glass = { colorSpace: "srgb", components: [0, 0, 0], alpha: 0.5 };
    expect(() =>
      buildTheme({ name: "A", modes: { dark: { color: { bg: { canvas: { $value: glass } } } } } }),
    ).toThrow(
      "color.bg.canvas: is the page background, so it must be opaque for contrast to be checked; remove its alpha in dark mode",
    );
  });

  it("writes tokens.json that can be inlined in HTML", () => {
    const { json } = buildTheme({ name: "A </script><script>alert(1)</script> & B" });
    const text = stringifyJson(json);
    expect(text).toContain(
      '"name": "A \\u003c/script\\u003e\\u003cscript\\u003ealert(1)\\u003c/script\\u003e \\u0026 B"',
    );
    expect(text).not.toMatch(/[<>&]/);
    expect(text.endsWith("}\n")).toBe(true);
    expect(JSON.parse(text)).toEqual(json);

    const separators = { text: "a\u2028b\u2029c" };
    expect(stringifyJson(separators)).toBe('{\n  "text": "a\\u2028b\\u2029c"\n}\n');
    expect(JSON.parse(stringifyJson(separators))).toEqual(separators);
  });

  it("respects a text color set by the theme", () => {
    const { json } = buildTheme({
      name: "A",
      modes: { light: { color: { accent: { "on-solid": { $value: "{palette.gray.900}" } } } } },
    });
    expect(json.tokens["color.accent.on-solid"]).toMatchObject({
      alias: { light: "palette.gray.900" },
    });
  });

  it("suggests the token a typo meant", () => {
    const light = (tree: unknown) => () => buildTheme({ name: "A", modes: { light: tree } });
    expect(light({ color: { text: { mutted: { $value: "{palette.gray.600}" } } } })).toThrow(
      new TokenError(
        "color.text.mutted",
        "is not a token that modes.light can change; did you mean color.text.muted?",
      ),
    );
    expect(light({ color: { txet: { muted: { $value: "{palette.gray.600}" } } } })).toThrow(
      "color.txet.muted: is not a token that modes.light can change; did you mean color.text.muted?",
    );
  });

  it("suggests a token from the other place, and says where to set it", () => {
    expect(() =>
      buildTheme({
        name: "A",
        tokens: { colr: { bg: { canvas: { $value: "{palette.gray.0}" } } } },
      }),
    ).toThrow(
      new TokenError(
        "colr.bg.canvas",
        'is not a token that tokens can change; did you mean color.bg.canvas? It changes with the mode, so set it under "modes.light" or "modes.dark"',
      ),
    );
    expect(() =>
      buildTheme({
        name: "A",
        modes: { dark: { control: { radios: { $value: "{radius.sm}" } } } },
      }),
    ).toThrow(
      new TokenError(
        "control.radios",
        'is not a token that modes.dark can change; did you mean control.radius? It is the same in both modes, so set it under "tokens"',
      ),
    );
  });

  it("suggests nothing when no token is close", () => {
    const deep = Object.fromEntries([["x".repeat(64), { $type: "number", $value: 1 }]]);
    expect(() => buildTheme({ name: "A", tokens: deep })).toThrow(
      new TokenError("x".repeat(64), "is not a token that tokens can change"),
    );
    expect(() =>
      buildTheme({ name: "A", tokens: { color: { muted: { $type: "color", $value: "#000" } } } }),
    ).toThrow(new TokenError("color.muted", "is not a token that tokens can change"));
  });
});

describe("solid colors in the seed", () => {
  it("draws solid colors in the seed, darker under the pointer in light mode, lighter in dark", () => {
    const set = apply({
      name: "A",
      colors: { accent: "#7c3aed", danger: "#0ea5e9", warning: "#facc15", success: "#3b6fd4" },
    });
    expect(set.shared.get("palette.accent.seed")?.value).toMatchObject({ hex: "#7c3aed" });
    expect(valueIn(set, "light", "color.accent.solid")).toBe("{palette.accent.seed}");
    expect(valueIn(set, "light", "color.accent.solid-hover")).toBe("{palette.accent.seed-darker}");
    expect(valueIn(set, "light", "color.accent.solid-active")).toBe(
      "{palette.accent.seed-darkest}",
    );
    expect(valueIn(set, "light", "color.accent.on-solid")).toBe("{palette.gray.0}");
    expect(valueIn(set, "dark", "color.danger.solid")).toBe("{palette.danger.seed}");
    expect(valueIn(set, "dark", "color.danger.solid-hover")).toBe("{palette.danger.seed-lighter}");
    expect(valueIn(set, "dark", "color.danger.solid-active")).toBe(
      "{palette.danger.seed-lightest}",
    );
    expect(valueIn(set, "dark", "color.danger.on-solid")).toBe("{palette.danger.950}");
    expect(valueIn(set, "dark", "color.warning.solid")).toBe("{palette.warning.seed}");
  });

  it("keeps the base steps in a mode where the seed does not work", () => {
    const set = apply({
      name: "A",
      colors: { accent: "#7c3aed", danger: "#0ea5e9", warning: "#facc15", success: "#3b6fd4" },
    });
    expect(valueIn(set, "dark", "color.accent.solid")).toBe("{palette.accent.400}");
    expect(valueIn(set, "dark", "color.accent.solid-hover")).toBe("{palette.accent.300}");
    expect(valueIn(set, "dark", "color.accent.solid-active")).toBe("{palette.accent.200}");
    expect(valueIn(set, "light", "color.danger.solid")).toBe("{palette.danger.600}");
    expect(valueIn(set, "light", "color.warning.solid")).toBe("{palette.warning.600}");
    expect(valueIn(set, "light", "color.success.solid")).toBe("{palette.success.seed}");
    // White text fades on the lighter states and dark text never reaches 4.5:1 on this blue.
    expect(valueIn(set, "dark", "color.success.solid")).toBe("{palette.success.400}");
  });

  it("needs the seed to reach 3:1 against the surface too", () => {
    const set = apply({
      name: "A",
      modes: { light: { color: { bg: { surface: { $value: "{palette.gray.800}" } } } } },
    });
    expect(valueIn(set, "light", "color.accent.solid")).toBe("{palette.accent.600}");
  });

  it("needs room for hover and active to look different from the seed", () => {
    const black = apply({ name: "A", colors: { accent: "#000000" } });
    expect(valueIn(black, "light", "color.accent.solid")).toBe("{palette.accent.600}");
    const navy = apply({ name: "A", colors: { accent: "#1e293b" } });
    expect(valueIn(navy, "light", "color.accent.solid")).toBe("{palette.accent.seed}");
  });

  it("leaves the solid colors a theme sets in a mode, and only in that mode", () => {
    const solid = { color: { accent: { solid: { $value: "{palette.accent.500}" } } } };
    const light = apply({ name: "A", colors: { accent: "#7c3aed" }, modes: { light: solid } });
    expect(valueIn(light, "light", "color.accent.solid")).toBe("{palette.accent.500}");
    expect(valueIn(light, "light", "color.accent.solid-hover")).toBe("{palette.accent.700}");
    expect(valueIn(light, "light", "color.accent.solid-active")).toBe("{palette.accent.800}");
    const dark = apply({ name: "A", colors: { accent: "#7c3aed" }, modes: { dark: solid } });
    expect(valueIn(dark, "light", "color.accent.solid")).toBe("{palette.accent.seed}");
  });

  it("checks the seed colors as the theme leaves them", () => {
    const set = apply({
      name: "A",
      tokens: { palette: { accent: { "seed-darker": { $value: "{palette.gray.100}" } } } },
    });
    expect(valueIn(set, "light", "color.accent.solid")).toBe("{palette.accent.600}");
  });

  it("keeps the extensions of the tokens it points elsewhere", () => {
    const set = apply({ name: "A", colors: { accent: "#facc15" } });
    expect(valueIn(set, "dark", "color.accent.on-solid")).toBe("{palette.accent.950}");
    expect(set.modes.dark.get("color.accent.on-solid")?.extensions).toEqual({
      forcedColors: "HighlightText",
    });
  });

  it("skips roles that have no solid colors", () => {
    const set = apply({ name: "A", colors: { danger: "#e11d48" } }, solidsBase(["accent"]));
    expect(valueIn(set, "light", "color.accent.solid")).toBe("{palette.accent.seed}");
    expect(set.modes.light.has("color.danger.solid")).toBe(false);
    expect(set.shared.has("palette.danger.seed")).toBe(true);
  });

  const seeds = ["#7c3aed", "#3b6fd4", "#e11d48", "#facc15", "#16a34a", "#0ea5e9", "#000000"];
  seeds.push("#ffffff", "#808080", "#111111", "#ffd400", "#00e5ff");
  for (let h = 0; h < 360; h += 30) {
    for (const c of [0.08, 0.2, 0.37]) seeds.push(toHex(oklchToSrgbInGamut({ l: 0.6, c, h })));
  }
  it.each(seeds)("keeps text readable and solids visible with %s", (seed) => {
    const colors = { accent: seed, danger: seed, warning: seed, success: seed };
    const results = checkContrast(resolveSet(apply({ name: "A", colors })), SOLID_RULES);
    expect(results.filter((r) => !r.pass)).toEqual([]);
  });
});

describe("text on solid colors", () => {
  it("is white or the role's darkest step, whichever reads best, for every role", () => {
    const set = apply({ name: "A", colors: { accent: "#7c3aed" } });
    expect(valueIn(set, "light", "color.neutral.on-solid")).toBe("{palette.gray.0}");
    expect(valueIn(set, "dark", "color.neutral.on-solid")).toBe("{palette.gray.950}");
    expect(valueIn(set, "light", "color.accent.on-solid")).toBe("{palette.gray.0}");
    expect(valueIn(set, "dark", "color.accent.on-solid")).toBe("{palette.accent.950}");
  });

  it("picks the marks drawn on the accent indicator the same way", () => {
    const set = apply({ name: "A", colors: { accent: "#7c3aed" } });
    expect(valueIn(set, "light", "color.accent.on-indicator")).toBe("{palette.gray.0}");
    expect(valueIn(set, "dark", "color.accent.on-indicator")).toBe("{palette.accent.950}");
    const own = { color: { accent: { "on-indicator": { $value: "{palette.gray.900}" } } } };
    const kept = apply({ name: "A", modes: { dark: own } });
    expect(valueIn(kept, "dark", "color.accent.on-indicator")).toBe("{palette.gray.900}");
  });

  it("picks dark text when a theme makes the solid colors light", () => {
    const set = apply({
      name: "Pale buttons",
      colors: { accent: "#ffd400" },
      modes: {
        light: {
          color: {
            accent: {
              solid: { $value: "{palette.accent.200}" },
              "solid-hover": { $value: "{palette.accent.300}" },
              "solid-active": { $value: "{palette.accent.400}" },
            },
          },
        },
      },
    });
    expect(valueIn(set, "light", "color.accent.on-solid")).toBe("{palette.accent.950}");
    const results = checkContrast(resolveSet(set), SOLID_RULES);
    expect(results.filter((r) => r.foreground === "color.accent.on-solid" && !r.pass)).toEqual([]);
  });

  it("reads a translucent solid color over the page background", () => {
    const tint = { colorSpace: "srgb", components: [0.1, 0.2, 0.6], alpha: 0.15 };
    const set = apply({
      name: "Glass buttons",
      modes: {
        light: {
          color: {
            accent: {
              solid: { $value: tint },
              "solid-hover": { $value: tint },
              "solid-active": { $value: tint },
            },
          },
        },
      },
    });
    expect(valueIn(set, "light", "color.accent.on-solid")).toBe("{palette.accent.950}");
    const results = checkContrast(resolveSet(set), SOLID_RULES);
    expect(results.filter((r) => r.foreground === "color.accent.on-solid" && !r.pass)).toEqual([]);
  });
});

describe("overriding a token", () => {
  const onSolid = (extra: object = {}) => ({
    color: { accent: { "on-solid": { $value: "{palette.gray.950}", ...extra } } },
  });

  it("keeps the token's extensions when the theme gives none", () => {
    const set = apply({ name: "A", modes: { light: onSolid() } });
    expect(valueIn(set, "light", "color.accent.on-solid")).toBe("{palette.gray.950}");
    expect(set.modes.light.get("color.accent.on-solid")?.extensions).toEqual({
      forcedColors: "HighlightText",
    });
  });

  it("takes the theme's extensions when it gives them", () => {
    const own = { "dev.design-bedrock": { forcedColors: "ButtonText" } };
    const set = apply({ name: "A", modes: { light: onSolid({ $extensions: own }) } });
    expect(set.modes.light.get("color.accent.on-solid")?.extensions).toEqual({
      forcedColors: "ButtonText",
    });
  });
});

describe("build warnings", () => {
  const warnings = (colors: Record<string, string>) => buildTheme({ name: "A", colors }).warnings;

  it("has none for the built-in theme", () => {
    expect(buildTheme().warnings).toEqual([]);
  });

  it("warns when a status color is nearly gray", () => {
    expect(warnings({ danger: "#64748b", success: "#8a9a7b" })).toEqual([
      {
        path: "colors.danger",
        message:
          "is nearly gray, so errors and destructive actions do not stand out by color and their meaning rests on text alone; choose a more saturated color",
      },
    ]);
  });

  it("lets the accent be gray", () => {
    expect(warnings({ accent: "#000000" })).toEqual([]);
    expect(warnings({ accent: "#6b7280" })).toEqual([]);
  });

  it("warns when two roles look alike, naming the default it is compared with", () => {
    expect(warnings({ accent: "#e11d48" })).toEqual([
      {
        path: "colors.accent",
        message:
          "has nearly the same hue as colors.danger (#d14343, the default), so people may read accent actions as destructive; choose colors whose hues are further apart",
      },
    ]);
  });

  it("points at the color the theme sets", () => {
    expect(warnings({ danger: "#2563eb" })).toEqual([
      {
        path: "colors.danger",
        message:
          "has nearly the same hue as colors.accent (#3b6fd4, the default), so people may read accent actions as destructive; choose colors whose hues are further apart",
      },
    ]);
    expect(warnings({ accent: "#dc2626", danger: "#e11d48" })).toEqual([
      {
        path: "colors.accent",
        message:
          "has nearly the same hue as colors.danger (#e11d48), so people may read accent actions as destructive; choose colors whose hues are further apart",
      },
    ]);
  });

  it("tells hues apart from 25 degrees", () => {
    expect(warnings({ danger: "#d32f2f", warning: "#ed6c02" })).toEqual([
      expect.objectContaining({ path: "colors.danger" }),
    ]);
    expect(warnings({ danger: "#dc2626", warning: "#f59e0b" })).toEqual([]);
    expect(warnings({ accent: "#7c3aed" })).toEqual([]);
  });

  it("lists warnings in a fixed order", () => {
    const list = warnings({ success: "#71717a", accent: "#16a34a", danger: "#78716c" });
    expect(list.map((w) => w.path)).toEqual(["colors.danger", "colors.success"]);
    const both = warnings({ warning: "#71717a", accent: "#e11d48", success: "#059669" });
    expect(both.map((w) => w.path)).toEqual(["colors.warning", "colors.accent"]);
  });
});
