import { readdirSync, readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { type ComponentSpec, SPECS } from "@design-bedrock/specs";
import { describe, expect, it } from "vitest";
import { registryFromSpecs } from "../scripts/component-registry.ts";
import { buildTheme } from "../src/build.ts";
import { COMPONENT_CONTRAST_RULES, componentRegistry, createRegistry } from "../src/components.ts";
import { CONTRAST_RULES } from "../src/contrast.ts";
import { cssVar } from "../src/css.ts";
import { TokenError } from "../src/dtcg.ts";
import { parseTheme } from "../src/theme.ts";

const built = buildTheme();
const globalTokens = built.json.tokens;
const registry = componentRegistry();

const button = SPECS.find((spec) => spec.name === "button") as ComponentSpec;

/** A spec with only what the registry reads. */
const fake = (overrides: Partial<ComponentSpec>): ComponentSpec => ({
  ...button,
  name: "fake",
  tokens: [],
  options: {},
  contrast: [],
  ...overrides,
});

const fromSpecs = (specs: ComponentSpec[]) => createRegistry(registryFromSpecs(specs));

const message = (input: unknown): string => {
  try {
    buildTheme(input);
  } catch (error) {
    if (error instanceof TokenError) return error.message;
    throw error;
  }
  throw new Error("the theme built");
};

const acme = {
  name: "Acme",
  colors: { accent: "#7c3aed" },
  components: {
    button: { radius: { $value: "{radius.full}" }, "font-weight": { $value: 600 } },
  },
  modes: {
    dark: { components: { button: { "pressed-bg": { $value: "{palette.accent.800}" } } } },
  },
  behavior: { button: { focusableWhenDisabled: true } },
};

describe("the component registry", () => {
  it("is generated from the specs", () => {
    const committed: unknown = JSON.parse(
      readFileSync(new URL("../src/components.registry.json", import.meta.url), "utf8"),
    );
    expect(
      isDeepStrictEqual(committed, registryFromSpecs(SPECS)),
      "src/components.registry.json is out of date: run pnpm -C packages/tokens schema",
    ).toBe(true);
  });

  it("keeps the specs out of the build: only scripts and tests import them", () => {
    const src = new URL("../src/", import.meta.url);
    for (const file of readdirSync(src).filter((name) => name.endsWith(".ts"))) {
      expect(readFileSync(new URL(file, src), "utf8"), file).not.toMatch(
        /from "@design-bedrock\/specs"/,
      );
    }
    const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(manifest.dependencies?.["@design-bedrock/specs"]).toBeUndefined();
  });

  it("reads every token of every spec, with a fallback of its type", () => {
    const count = SPECS.reduce((sum, spec) => sum + spec.tokens.length, 0);
    expect(registry.tokens.size).toBe(count);
    for (const token of registry.tokens.values()) {
      if (token.fallback === "transparent" || token.fallback === "currentColor") {
        expect(token.type, token.path).toBe("color");
        continue;
      }
      expect(globalTokens[token.fallback]?.type, `${token.path} → ${token.fallback}`).toBe(
        token.type,
      );
    }
  });

  it("gives component tokens CSS names no global token has", () => {
    const names = new Set(Object.values(globalTokens).map((token) => token.css));
    for (const path of registry.tokens.keys()) expect(names.has(cssVar(path)), path).toBe(false);
    expect(Object.keys(globalTokens).some((path) => path.split(".")[0] === "components")).toBe(
      false,
    );
  });

  it("checks the pairs of the specs, whose global names are colors", () => {
    expect(COMPONENT_CONTRAST_RULES).toContainEqual({
      foreground: "button.pressed-fg",
      background: "button.pressed-bg",
      minimum: 4.5,
    });
    for (const rule of COMPONENT_CONTRAST_RULES) {
      for (const path of [rule.foreground, rule.background]) {
        const type = registry.tokens.get(path)?.type ?? globalTokens[path]?.type;
        expect(type, path).toBe("color");
      }
    }
  });

  it("lets a theme set only options the specs mark themeable", () => {
    for (const [component, options] of registry.behavior) {
      const spec = SPECS.find((s) => s.name === component);
      for (const name of options.keys()) expect(spec?.options[name]?.themeable).toBe(true);
    }
    expect([...(registry.behavior.get("button")?.keys() ?? [])]).toEqual(["focusableWhenDisabled"]);
  });

  it("refuses specs that would write a broken theme", () => {
    const token = { name: "fill", type: "color", fallback: "color.bg.canvas", description: "x" };
    expect(() => fromSpecs([fake({ tokens: [{ ...token, name: "a b" } as never] })])).toThrow(
      TokenError,
    );
    expect(() =>
      fromSpecs([fake({ tokens: [token, { ...token, name: "fill" }] as never })]),
    ).toThrow("are both --bd-fake-fill");
    expect(() =>
      fromSpecs([
        fake({ tokens: [{ ...token, type: "dimension", fallback: "transparent" }] as never }),
      ]),
    ).toThrow("not a token path");
    expect(() =>
      fromSpecs([
        fake({
          options: {
            href: { type: "url", default: null, reflect: null, themeable: true, description: "x" },
          },
        }),
      ]),
    ).toThrow("cannot set url options");
    expect(() =>
      fromSpecs([
        fake({
          contrast: [{ foreground: "fake.ink", backgrounds: ["color.bg.canvas"], minimum: 4.5 }],
        }),
      ]),
    ).toThrow("not its token");
    expect(() =>
      fromSpecs([
        fake({
          tokens: [{ ...token, fallback: "currentColor" }] as never,
          contrast: [{ foreground: "fake.fill", backgrounds: ["color.bg.canvas"], minimum: 3 }],
        }),
      ]),
    ).toThrow("no color of its own");
  });
});

describe("a theme with component tokens", () => {
  const result = buildTheme(acme);

  it("writes only the tokens it sets, on the component, colors per mode", () => {
    expect(result.css).toContain(
      [
        "  :where(.bd-button) {",
        "    --bd-button-font-weight: 600;",
        "    --bd-button-pressed-bg: light-dark(var(--bd-color-accent-soft), var(--bd-palette-accent-800));",
        "    --bd-button-radius: var(--bd-radius-full);",
        "  }",
      ].join("\n"),
    );
    const layer = result.css.slice(result.css.indexOf("@layer bedrock.tokens {"));
    expect(layer).toContain(":where(.bd-button) {");
    expect(result.css.match(/--bd-button-/g)).toHaveLength(3);
    expect(buildTheme().css).not.toContain("--bd-button-");
    expect(buildTheme().css).not.toContain("--bd-icon-");
  });

  it("scopes the component rules to the theme's selector, on it or inside it", () => {
    const { css } = buildTheme(acme, { selector: "[data-theme=acme]" });
    expect(css).toContain(
      "  :where([data-theme=acme]) :where(.bd-button), :where([data-theme=acme]):where(.bd-button) {\n    --bd-button-font-weight: 600;",
    );
    expect(buildTheme(acme, { selector: ":root" }).css).toContain("  :where(.bd-button) {\n");
    expect(() => buildTheme(acme, { selector: "a{} b" })).toThrow("invalid selector");
  });

  it("computes an alias on the component, so it follows the size scope around it", () => {
    // jsdom cannot compute var(), so this checks the structure that makes it work: the alias is
    // declared on .bd-button itself, with no specificity, and base.css redeclares the control
    // tokens on [data-bd-size] scopes, which the button is in or is.
    const { css } = buildTheme({
      name: "A",
      components: { button: { radius: { $value: "{control.height}" } } },
    });
    const rule = css.match(
      /\n {2}(:where\(\.bd-button\)) \{\n {4}(--bd-button-radius: [^;]+);\n {2}\}/,
    );
    expect(rule?.[1]).toBe(":where(.bd-button)");
    expect(rule?.[2]).toBe("--bd-button-radius: var(--bd-control-height)");
    const root = css.slice(css.indexOf(":where(:root) {"), css.indexOf("\n  }\n"));
    expect(root).not.toContain("--bd-button-");
    const base = readFileSync(new URL("../../css/src/base.css", import.meta.url), "utf8");
    expect(base).toMatch(
      /\[data-bd-size="sm"\](?::not\([^)]+\))? \{\s*--bd-control-height: var\(--bd-control-sm-height\);/,
    );
  });

  it("lists them in tokens.json with final values and aliases, and the behavior", () => {
    expect(result.json.components).toEqual({
      button: {
        "font-weight": {
          type: "fontWeight",
          css: "--bd-button-font-weight",
          value: "600",
          description: "Weight of the label.",
        },
        "pressed-bg": {
          type: "color",
          css: "--bd-button-pressed-bg",
          light: (result.json.tokens["color.accent.soft"] as { light: string }).light,
          dark: (result.json.tokens["palette.accent.800"] as { value: string }).value,
          alias: { light: "color.accent.soft", dark: "palette.accent.800" },
          description: "Fill of a toggle button that is on.",
        },
        radius: {
          type: "dimension",
          css: "--bd-button-radius",
          value: "9999px",
          alias: "radius.full",
          description: "Corner radius.",
        },
      },
    });
    expect(result.json.behavior).toEqual({ button: { focusableWhenDisabled: true } });
    expect(built.json.components).toEqual({});
    expect(built.json.behavior).toEqual({});
  });

  it("lets a mode win over the shared value, and writes literals", () => {
    const { css, json } = buildTheme({
      name: "A",
      components: {
        button: {
          "pressed-bg": {
            $value: { colorSpace: "srgb", components: [1, 1, 1], hex: "#ffffff" },
          },
        },
      },
      modes: {
        light: { components: { button: { "pressed-bg": { $value: "{palette.gray.100}" } } } },
      },
    });
    expect(css).toContain(
      "--bd-button-pressed-bg: light-dark(var(--bd-palette-gray-100), #ffffff);",
    );
    expect(json.components.button?.["pressed-bg"]?.alias).toEqual({ light: "palette.gray.100" });
    const same = buildTheme({
      name: "A",
      components: { button: { "pressed-bg": { $value: "{color.accent.solid}" } } },
    });
    expect(same.css).toContain("--bd-button-pressed-bg: var(--bd-color-accent-solid);");
  });

  it("checks the pairs of the specs in both modes, with the fallback of what it leaves out", () => {
    const pairs = result.contrast.filter((r) => r.foreground === "button.pressed-fg");
    expect(pairs.map((r) => r.mode)).toEqual(["light", "dark"]);
    expect(pairs.every((r) => r.pass && r.background === "button.pressed-bg")).toBe(true);
    expect(built.contrast).toHaveLength(
      2 * (CONTRAST_RULES.length + COMPONENT_CONTRAST_RULES.length),
    );
    const fallback = built.contrast.find(
      (r) => r.foreground === "color.accent.text" && r.background === "color.accent.soft",
    );
    const own = built.contrast.find((r) => r.foreground === "button.pressed-fg");
    expect(own?.ratio).toBe(fallback?.ratio);
  });

  it("reports a component pair that falls short, as the strict build reads it", () => {
    const { contrast } = buildTheme({
      name: "Faint",
      modes: {
        dark: { components: { button: { "pressed-bg": { $value: "{color.accent.text}" } } } },
      },
    });
    const failures = contrast.filter((r) => !r.pass);
    expect(failures).toEqual([
      expect.objectContaining({
        foreground: "button.pressed-fg",
        background: "button.pressed-bg",
        mode: "dark",
        pass: false,
      }),
    ]);
  });
});

describe("a theme's component errors", () => {
  it.each([
    [
      { components: { buton: {} } },
      'components: "buton" is not a component with tokens; did you mean button?',
    ],
    [
      { components: { button: { raduis: { $value: "{radius.full}" } } } },
      "components.button.raduis: is not a token of button; did you mean button.radius?",
    ],
    [
      { modes: { dark: { components: { button: { radius: { $value: "{radius.full}" } } } } } },
      'modes.dark.components.button.radius: is a dimension token, the same in both modes: set it under "components"',
    ],
    [
      { modes: { light: { components: { icon: {} } } } },
      'modes.light.components: "icon" has no color tokens, and only colors change with the mode: set its tokens under "components"',
    ],
    [
      { components: { button: { radius: { $value: 6 } } } },
      'components.button.radius: a dimension is {"value": <number from -1000000 to 1000000>, "unit": "px" | "rem"}',
    ],
    [
      { components: { button: { radius: { $value: "{opacity.disabled}" } } } },
      "components.button.radius: is a dimension token but references {opacity.disabled}, which is number",
    ],
    [
      { components: { button: { radius: { $value: "{radius.huge}" } } } },
      "components.button.radius: references unknown token {radius.huge}",
    ],
    [
      { components: { button: { "pressed-fg": { $value: "{button.pressed-bg}" } } } },
      "components.button.pressed-fg: references unknown token {button.pressed-bg}: a component token can reference global tokens only",
    ],
    [
      { components: { button: { radius: { $type: "number", $value: 6 } } } },
      "components.button.radius: is a dimension token, not number",
    ],
    [
      {
        components: {
          button: {
            "pressed-bg": {
              $value: "{color.accent.soft}",
              $extensions: { "dev.design-bedrock": { forcedColors: "Highlight" } },
            },
          },
        },
      },
      'components.button.pressed-bg: $extensions["dev.design-bedrock"] goes on global tokens',
    ],
    [{ components: [] }, "components: must be an object of components and their tokens"],
    [
      { behavior: { buton: {} } },
      'behavior: "buton" is not a component with options a theme can set; did you mean button?',
    ],
    [{ behavior: { icon: {} } }, 'behavior: "icon" has no options a theme can set'],
    [
      { behavior: { button: { disabled: true } } },
      'behavior.button: "disabled" is set where the component is used, not in a theme; a theme can set focusableWhenDisabled',
    ],
    [
      { behavior: { button: { focusableWhenDisable: true } } },
      'behavior.button: "focusableWhenDisable" is not an option of button a theme can set; did you mean focusableWhenDisabled?',
    ],
    [
      { behavior: { button: { focusableWhenDisabled: "yes" } } },
      "behavior.button.focusableWhenDisabled: must be true or false",
    ],
    [{ behavior: [] }, "behavior: must be an object of components and their options"],
    [{ behavior: { button: 1 } }, "behavior.button: must be an object of options"],
  ])("explain %j", (theme, expected) => {
    expect(message({ name: "A", ...theme })).toContain(expected);
  });

  it("quote names from the theme, with control and bidi characters escaped", () => {
    expect(message({ name: "A", components: { "a‮b": {} } })).toContain('"a\\u202eb"');
    expect(message({ name: "A", behavior: { "</style>": {} } })).toContain('"</style>"');
  });

  it("never write a name or a value from the theme into the CSS but through its type", () => {
    const { css } = buildTheme({
      name: "A",
      components: {
        button: {
          "font-weight": { $value: "bold" },
          radius: { $value: { value: 1e6, unit: "rem" } },
        },
      },
    });
    expect(css).toContain("--bd-button-font-weight: 700;");
    expect(css).toContain("--bd-button-radius: 1000000rem;");
    expect(() =>
      parseTheme({ name: "A", components: { button: { "x}body{": { $value: 1 } } } }),
    ).toThrow(TokenError);
  });
});
