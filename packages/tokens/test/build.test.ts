import { describe, expect, it } from "vitest";
import { baseTokenSet } from "../src/base.ts";
import { buildTheme } from "../src/build.ts";
import { contrastRatio, oklchToSrgbInGamut, toHex } from "../src/color.ts";
import { CONTRAST_RULES, type ContrastRule, checkContrast } from "../src/contrast.ts";
import { aliasTarget, dtcgToRgb } from "../src/dtcg.ts";
import { MODES, type Mode, resolveSet, tokensForMode } from "../src/token-set.ts";
import colorDark from "../src/tokens/color.dark.tokens.json" with { type: "json" };
import colorLight from "../src/tokens/color.light.tokens.json" with { type: "json" };
import motion from "../src/tokens/motion.tokens.json" with { type: "json" };
import palette from "../src/tokens/palette.tokens.json" with { type: "json" };
import semantic from "../src/tokens/semantic.tokens.json" with { type: "json" };
import size from "../src/tokens/size.tokens.json" with { type: "json" };
import typography from "../src/tokens/typography.tokens.json" with { type: "json" };

const failures = (result: ReturnType<typeof buildTheme>) =>
  result.contrast
    .filter((r) => !r.pass)
    .map((r) => `${r.mode}: ${r.foreground} on ${r.background} = ${r.ratio.toFixed(2)}`);

/** A theme tree that sets one token: "a.b" becomes {a: {b: leaf}}. */
function nest(path: string, leaf: unknown): Record<string, unknown> {
  const tree = path.split(".").reduceRight<unknown>((child, key) => ({ [key]: child }), leaf);
  return tree as Record<string, unknown>;
}

interface Extensions {
  forcedColors?: unknown;
  reducedMotion?: unknown;
  contrastMore?: unknown;
}

/** The design-bedrock extensions of every token in a source file, read straight from the JSON. */
function extensionsIn(...trees: unknown[]): Map<string, Extensions> {
  const found = new Map<string, Extensions>();
  const walk = (node: unknown, path: string): void => {
    if (typeof node !== "object" || node === null) return;
    const record = node as Record<string, unknown>;
    if (Object.hasOwn(record, "$value")) {
      const extensions = record.$extensions as Record<string, unknown> | undefined;
      const own = extensions?.["dev.design-bedrock"];
      if (own) found.set(path, own as Extensions);
      return;
    }
    for (const [key, child] of Object.entries(record)) {
      if (!key.startsWith("$")) walk(child, path ? `${path}.${key}` : key);
    }
  };
  for (const tree of trees) walk(tree, "");
  return found;
}

const sharedExtensions = extensionsIn(palette, size, typography, motion, semantic);
const modeExtensions: Record<Mode, Map<string, Extensions>> = {
  light: extensionsIn(colorLight),
  dark: extensionsIn(colorDark),
};

const ROLES = ["accent", "danger", "warning", "success", "neutral"];
const ROLE_STATES = [
  "solid",
  "solid-hover",
  "solid-active",
  "on-solid",
  "soft",
  "soft-hover",
  "soft-active",
  "text",
  "border",
];
const SYSTEM_COLORS = [
  "Canvas",
  "CanvasText",
  "LinkText",
  "VisitedText",
  "ActiveText",
  "ButtonFace",
  "ButtonText",
  "ButtonBorder",
  "Field",
  "FieldText",
  "Highlight",
  "HighlightText",
  "SelectedItem",
  "SelectedItemText",
  "Mark",
  "MarkText",
  "GrayText",
  "AccentColor",
  "AccentColorText",
];
const SEMANTIC = /^(color|control|surface|focus|opacity|z-index|motion)\./;

describe("themes from any seed color", () => {
  const seeds = ["#7c3aed", "#db2777", "#e11d48", "#4f46e5", "#0ea5e9", "#facc15", "#000000"];
  seeds.push("#ffffff");
  for (let h = 0; h < 360; h += 30) {
    for (const c of [0.08, 0.2, 0.37]) seeds.push(toHex(oklchToSrgbInGamut({ l: 0.6, c, h })));
  }

  it.each(seeds)("meet every contrast rule with %s for every role", (seed) => {
    const colors = { accent: seed, danger: seed, warning: seed, success: seed };
    expect(failures(buildTheme({ name: "Seed", colors }))).toEqual([]);
  });
});

describe("the built-in theme", () => {
  const result = buildTheme();

  it("meets every contrast rule in light and dark mode", () => {
    expect(failures(result)).toEqual([]);
    for (const mode of MODES) expect(result.contrast.some((r) => r.mode === mode)).toBe(true);
  });

  it("defines a CSS variable for every token", () => {
    for (const token of Object.values(result.json.tokens)) {
      expect(result.css).toContain(`${token.css}: `);
    }
    const names = Object.values(result.json.tokens).map((t) => t.css);
    expect(new Set(names).size).toBe(names.length);
  });

  it("puts the tokens in their own cascade layer and switches colors with the mode", () => {
    expect(result.css).toContain("@layer bedrock.tokens {");
    expect(result.css).toContain(
      "--bd-color-text-default: light-dark(var(--bd-palette-gray-900), var(--bd-palette-gray-150));",
    );
    expect(result.css).toContain('[data-bd-mode="dark"] {\n    color-scheme: dark;');
  });

  it("lists final values and aliases in the JSON", () => {
    expect(result.json.tokens["color.text.default"]).toEqual({
      type: "color",
      css: "--bd-color-text-default",
      light: "#1f1f1f",
      dark: "#ededed",
      alias: { light: "palette.gray.900", dark: "palette.gray.150" },
      description:
        "Body text, headings and labels: 7:1 on canvas, surface, subtle, subtle-hover, subtle-active, field, overlay, selected and the soft fill of every role (alerts, and autofilled fields on accent.soft).",
    });
    expect(result.json.tokens["space.4"]).toEqual({
      type: "dimension",
      css: "--bd-space-4",
      value: "1rem",
    });
    expect(result.json.tokens["color.border.control"]).toMatchObject({
      description:
        "Outline of fields, checkboxes, radios and other controls: 3:1 against canvas, surface, subtle, field and overlay, so a control can be found. Inside rows that light up on hover or selection, controls use border.control-hover.",
    });
  });

  it("keeps checkboxes and their marks visible in rows that light up, in every indicator state", () => {
    const rules = CONTRAST_RULES.map((r) => `${r.foreground} on ${r.background}`);
    for (const row of ["color.bg.subtle-hover", "color.bg.selected"]) {
      for (const part of ["border.control-hover", "accent.indicator", "focus-ring"]) {
        expect(rules).toContain(`color.${part} on ${row}`);
      }
    }
    for (const state of ["indicator", "indicator-hover", "indicator-active"]) {
      expect(rules).toContain(`color.accent.on-indicator on color.accent.${state}`);
    }
    expect(result.json.tokens["color.accent.indicator-hover"]).toMatchObject({
      alias: { light: "palette.accent.700", dark: "palette.accent.300" },
    });
    expect(result.json.tokens["color.bg.selected"]).toBeDefined();
    expect(result.css).toMatch(
      /@media \(forced-colors: active\)[^@]*--bd-color-bg-selected: Canvas/,
    );
  });

  it("sizes controls in three steps that line up with size.control, medium by default", () => {
    for (const step of ["sm", "md", "lg"]) {
      expect(result.json.tokens[`control.${step}.height`]).toMatchObject({
        alias: `size.control.${step}`,
      });
      for (const part of ["padding-x", "gap", "font-size", "icon-size"]) {
        expect(result.json.tokens[`control.${step}.${part}`]?.type).toBe("dimension");
      }
    }
    for (const part of ["height", "padding-x", "gap", "font-size", "icon-size"]) {
      expect(result.json.tokens[`control.${part}`]).toMatchObject({
        alias: `control.md.${part}`,
        type: "dimension",
      });
    }
    expect(result.json.tokens["control.border-width"]).toMatchObject({
      alias: "border-width.thin",
    });
  });

  it("stacks the layers in order", () => {
    const layers = ["base", "raised", "dropdown", "sticky", "overlay", "modal", "popover", "toast"];
    const values = [...layers, "tooltip"].map((layer) => result.json.tokens[`z-index.${layer}`]);
    expect(values).toMatchObject(
      ["0", "1", "1000", "1100", "1200", "1300", "1400", "1500", "1600"].map((value) => ({
        type: "number",
        value,
      })),
    );
  });

  it("orders borders from quiet to strong against every background a control sits on", () => {
    const resolved = resolveSet(result.tokens);
    for (const mode of MODES) {
      const color = (path: string) => dtcgToRgb(resolved[mode].get(path)?.value);
      for (const background of ["canvas", "surface", "subtle", "field", "overlay"]) {
        const ratio = (path: string) =>
          contrastRatio(color(`color.border.${path}`), color(`color.bg.${background}`));
        const where = `${mode} mode, on bg.${background}`;
        expect(ratio("default"), where).toBeLessThan(ratio("control"));
        expect(ratio("control"), where).toBeLessThanOrEqual(ratio("strong"));
        expect(ratio("control"), where).toBeLessThan(ratio("control-hover"));
      }
    }
  });
});

describe("the base tokens", () => {
  it("define the same colors in every mode", () => {
    const set = baseTokenSet();
    expect([...set.modes.dark.keys()].sort()).toEqual([...set.modes.light.keys()].sort());
  });

  it("only refer to palettes the theme generates", () => {
    expect(() => resolveSet(baseTokenSet())).toThrow("references unknown token {palette.accent.");
  });

  it("describe every semantic token, with the same words in both modes", () => {
    const set = baseTokenSet();
    const semanticTokens = [...set.shared.values(), ...set.modes.light.values()].filter((token) =>
      SEMANTIC.test(token.path),
    );
    expect(semanticTokens.length).toBeGreaterThan(100);
    expect(semanticTokens.filter((token) => !token.description).map((t) => t.path)).toEqual([]);
    for (const token of set.modes.light.values()) {
      expect(set.modes.dark.get(token.path)?.description, token.path).toBe(token.description);
    }
  });

  it.each(ROLES)("give the %s role every state", (role) => {
    const expected = [
      ...ROLE_STATES,
      ...(role === "accent"
        ? ["indicator", "indicator-hover", "indicator-active", "on-indicator"]
        : []),
    ].sort();
    for (const mode of MODES) {
      const prefix = `color.${role}.`;
      const states = [...baseTokenSet().modes[mode].keys()]
        .filter((path) => path.startsWith(prefix))
        .map((path) => path.slice(prefix.length));
      expect(states.sort(), `${mode} mode`).toEqual(expected);
    }
  });
});

describe("the values for the reader's preferences", () => {
  const forced = (mode: Mode) =>
    [...modeExtensions[mode]]
      .filter(([, own]) => own.forcedColors !== undefined)
      .map(([path, own]) => `${path}: ${own.forcedColors}`)
      .sort();

  it("use forced colors only on color tokens, with a system color, the same in both modes", () => {
    expect([...sharedExtensions.values()].filter((own) => own.forcedColors !== undefined)).toEqual(
      [],
    );
    expect(forced("light").length).toBeGreaterThan(0);
    expect(forced("dark")).toEqual(forced("light"));
    for (const own of modeExtensions.light.values()) {
      if (own.forcedColors !== undefined) expect(SYSTEM_COLORS).toContain(own.forcedColors);
    }
  });

  it("force a solid color in every state together with the text on it", () => {
    for (const role of ROLES) {
      const paths = ["solid", "solid-hover", "solid-active", "on-solid"].map(
        (state) => `color.${role}.${state}`,
      );
      const set = paths.filter((path) => modeExtensions.light.get(path)?.forcedColors);
      expect(set.length === 0 || set.length === paths.length, role).toBe(true);
    }
  });

  it.each(MODES)("raise contrast with contrastMore in %s mode", (mode) => {
    const before = buildTheme();
    const more = [...modeExtensions[mode]].filter(([, own]) => own.contrastMore !== undefined);
    expect(more.length).toBeGreaterThanOrEqual(6);
    for (const [path, own] of more) {
      const rules: ContrastRule[] = [
        ...CONTRAST_RULES.filter((r) => r.foreground === path || r.background === path),
        ...["canvas", "surface", "subtle"].map((bg) => ({
          foreground: path,
          background: `color.bg.${bg}`,
          minimum: 1,
        })),
      ];
      const after = buildTheme({
        name: "More contrast",
        modes: { [mode]: nest(path, { $value: own.contrastMore }) },
      });
      const ratios = (result: ReturnType<typeof buildTheme>) =>
        checkContrast(resolveSet(result.tokens), rules)
          .filter((r) => r.mode === mode)
          .map((r) => r.ratio);
      const old = ratios(before);
      const raised = ratios(after);
      raised.forEach((ratio, i) => {
        expect(ratio, `${path} on ${rules[i]?.background}`).toBeGreaterThanOrEqual(old[i] ?? 0);
      });
      expect(Math.max(...raised.map((ratio, i) => ratio - (old[i] ?? 0))), path).toBeGreaterThan(0);
    }
  });

  it("stop movement for readers who prefer reduced motion, without touching durations", () => {
    for (const mode of MODES) {
      for (const own of modeExtensions[mode].values()) expect(own.reducedMotion).toBeUndefined();
    }
    const paths = [...baseTokenSet().shared.keys()].filter((path) => path.startsWith("motion."));
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      const reduced = sharedExtensions.get(path)?.reducedMotion;
      if (path.startsWith("motion.distance.")) expect(reduced, path).toMatchObject({ value: 0 });
      else expect(reduced, path).toBe(1);
    }
    for (const path of sharedExtensions.keys()) expect(path).not.toMatch(/^(duration|easing)\./);
  });

  it("hold values of each token's type", () => {
    const variants = ["contrastMore", "reducedMotion"] as const;
    for (const [path, own] of sharedExtensions) {
      for (const variant of variants) {
        if (own[variant] === undefined) continue;
        const tokens = nest(path, { $value: own[variant] });
        expect(() => buildTheme({ name: "Variant", tokens }), path).not.toThrow();
      }
    }
    for (const mode of MODES) {
      for (const [path, own] of modeExtensions[mode]) {
        if (own.contrastMore === undefined) continue;
        const modes = { [mode]: nest(path, { $value: own.contrastMore }) };
        expect(() => buildTheme({ name: "Variant", modes }), path).not.toThrow();
      }
    }
  });

  it("never lead an alias in an extension back to its own token", () => {
    const { tokens } = buildTheme();
    for (const mode of MODES) {
      const values = tokensForMode(tokens, mode);
      const own = new Map([...sharedExtensions, ...modeExtensions[mode]]);
      for (const variant of ["contrastMore", "reducedMotion"] as const) {
        // Under the media query every token with this variant takes it, so follow those values.
        const valueUnder = (path: string) => own.get(path)?.[variant] ?? values.get(path)?.value;
        for (const [path, extensions] of own) {
          const seen = new Set<string>();
          let target = aliasTarget(extensions[variant]);
          while (target !== undefined && !seen.has(target)) {
            expect(target, `${path} (${variant}, ${mode} mode)`).not.toBe(path);
            seen.add(target);
            target = aliasTarget(valueUnder(target));
          }
        }
      }
    }
  });
});

describe("building a theme", () => {
  it("can scope the variables to an element", () => {
    const { css } = buildTheme(undefined, { selector: ".preview" });
    expect(css).toContain("\n  :where(.preview) {\n    --bd-");
    expect(css).toContain(
      '\n  :where(.preview):not(:where([data-bd-mode="light"] *, [data-bd-mode="dark"] *)) {\n    color-scheme: light dark;\n  }\n',
    );
    expect(css).not.toContain(":root");
    expect(() => buildTheme(undefined, { selector: "a{} b" })).toThrow("invalid selector");
  });

  it("reports low contrast without failing the build", () => {
    const { contrast } = buildTheme({
      name: "Faint",
      modes: { light: { color: { text: { muted: { $value: "{palette.gray.300}" } } } } },
    });
    const failures = contrast.filter((r) => !r.pass);
    expect(failures.length).toBeGreaterThan(0);
    expect(failures.every((r) => r.mode === "light" && r.foreground === "color.text.muted")).toBe(
      true,
    );
  });

  it("keeps text from a theme from breaking out of the CSS", () => {
    const { css } = buildTheme({
      name: "Evil */ </style><script>alert(1)</script>",
      tokens: {
        font: {
          family: {
            sans: {
              $value: ['x"; } body { color: red; } .y { a: "', "</style><script>alert(1)</script>"],
            },
          },
        },
      },
    });
    expect(css).not.toContain("</style>");
    expect(css).not.toContain("<script>");
    const [header, ...rest] = css.split("\n");
    expect(header).toMatch(/^\/\* [^*/<>]* \*\/$/);
    expect(rest.join("\n")).not.toMatch(/\/\*|\*\//);
    const family = rest.find((line) => line.includes("--bd-font-family-sans"));
    expect(family).toBe(
      '    --bd-font-family-sans: "x\\22 \\3b  \\7d  body \\7b  color: red\\3b  \\7d  .y \\7b  a: \\22 ", "\\3c /style\\3e \\3c script\\3e alert(1)\\3c /script\\3e ";',
    );
  });
});
