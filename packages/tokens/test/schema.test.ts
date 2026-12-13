import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import { DEFAULT_THEME } from "../src/base.ts";
import { buildTheme } from "../src/build.ts";
import { componentRegistry } from "../src/components.ts";
import { cssVar } from "../src/css.ts";
import { aliasTarget, EXTENSION, TokenError, type TokenType } from "../src/dtcg.ts";
import { THEME_SCHEMA_ID, themeSchema } from "../src/schema.ts";
import { COLOR_ROLES } from "../src/theme.ts";
import { MODES, type TokenSet } from "../src/token-set.ts";

interface Described {
  description?: string;
  examples?: unknown[];
  default?: { $value: unknown };
  properties?: Record<string, Described | false>;
}

const start = performance.now();
const schema = themeSchema() as unknown as Described & {
  $id: string;
  properties: Record<string, Described>;
};
const generated = performance.now() - start;
const validate = new Ajv2020({ allErrors: true }).compile(schema);

/** Whether buildTheme accepts the theme. Any error but a TokenError is a bug, so it is thrown. */
const builds = (input: unknown) => {
  try {
    buildTheme(input);
    return true;
  } catch (error) {
    if (error instanceof TokenError) return false;
    throw error;
  }
};

const EMOJI = "\u{1F600}";

/** A theme that overrides a single token, for the cases about tokens. */
const withToken = (token: unknown) => ({ name: "A", tokens: { opacity: { disabled: token } } });
/** A theme that overrides a group, for the cases about groups. */
const withGroup = (group: unknown) => ({ name: "A", tokens: { opacity: group } });

/** Nests a value under a dotted path: "radius.md" → { radius: { md: value } }. */
const nest = (path: string, value: unknown): unknown =>
  path.split(".").reduceRight((inner, name) => ({ [name]: inner }), value);
const shared = (path: string, token: unknown) => ({ name: "A", tokens: nest(path, token) });
const light = (path: string, token: unknown) => ({
  name: "A",
  modes: { light: nest(path, token) },
});
const rgb = (components: unknown[], hex?: string, alpha?: number) => ({
  colorSpace: "srgb",
  components,
  ...(hex === undefined ? {} : { hex }),
  ...(alpha === undefined ? {} : { alpha }),
});
const px = (value: number) => ({ value, unit: "px" });
const ext = (extension: unknown) => ({ [EXTENSION]: extension });

const leafAt = (group: Described | undefined, path: string): Described | undefined => {
  let node: Described | false | undefined = group;
  for (const name of path.split(".")) node = node ? node.properties?.[name] : undefined;
  return node || undefined;
};

/** A theme that sets every token to the default the schema shows for it. */
function everyDefault(group: Described, skip?: string): Record<string, unknown> {
  const theme: Record<string, unknown> = {};
  for (const [name, node] of Object.entries(group.properties ?? {})) {
    if (name.startsWith("$") || name === skip || !node) continue;
    theme[name] = node.default ?? everyDefault(node);
  }
  return theme;
}

describe("theme.v1.schema.json", () => {
  it("is generated from the tokens", () => {
    const committed: unknown = JSON.parse(
      readFileSync(new URL("../schema/theme.v1.schema.json", import.meta.url), "utf8"),
    );
    expect(
      isDeepStrictEqual(committed, schema),
      "schema/theme.v1.schema.json is out of date: run pnpm -C packages/tokens schema",
    ).toBe(true);
    expect(schema.$id).toBe(THEME_SCHEMA_ID);
    expect(THEME_SCHEMA_ID).toMatch(/\/theme\.v1\.schema\.json$/);
    expect(generated).toBeLessThan(1000);
  });

  it("accepts the built-in theme", () => {
    expect(validate(DEFAULT_THEME), JSON.stringify(validate.errors)).toBe(true);
  });

  it("describes every token with its CSS variable and default", () => {
    const { tokens } = buildTheme().json;
    for (const [path, token] of Object.entries(tokens)) {
      const leaves =
        "value" in token
          ? [leafAt(schema.properties.tokens, path)]
          : MODES.map((mode) => leafAt(schema.properties.modes?.properties?.[mode] || {}, path));
      for (const leaf of leaves) {
        expect(leaf?.description, path).toContain(token.css);
        if (token.description) expect(leaf?.description, path).toContain(token.description);
        expect(leaf?.default, path).toHaveProperty("$value");
      }
    }
  });

  it("gives defaults that rebuild the built-in tokens", () => {
    const { modes } = schema.properties;
    const theme = {
      name: "Default",
      tokens: everyDefault(schema.properties.tokens ?? {}),
      modes: Object.fromEntries(
        MODES.map((mode) => [mode, everyDefault(modes?.properties?.[mode] || {}, "components")]),
      ),
    };
    expect(validate(theme), JSON.stringify(validate.errors)).toBe(true);
    expect(buildTheme(theme).css).toBe(buildTheme().css);
  });

  it("describes every component token with its CSS variable and fallback", () => {
    const { modes } = schema.properties;
    const components: Record<string, unknown> = {};
    const colors: Record<string, unknown> = {};
    for (const token of componentRegistry().tokens.values()) {
      const leaf = leafAt(schema.properties.components, token.path);
      expect(leaf?.description, token.path).toContain(token.description);
      expect(leaf?.description, token.path).toContain(
        `${cssVar(token.path)}; when not set, ${token.fallback})`,
      );
      for (const mode of MODES) {
        const own = leafAt(
          leafAt(modes?.properties?.[mode] || undefined, "components"),
          token.path,
        );
        expect(own === undefined, `${mode}: ${token.path}`).toBe(token.type !== "color");
      }
      if (!aliasTarget(`{${token.fallback}}`)) continue;
      const tree = token.type === "color" ? colors : components;
      const [component, name] = [token.component, token.path.slice(token.component.length + 1)];
      tree[component] = {
        ...(tree[component] as object),
        [name]: { $value: `{${token.fallback}}` },
      };
    }
    // Every token set to its fallback, colors in each mode: valid, and no color changes.
    const theme = {
      name: "Fallbacks",
      components,
      modes: Object.fromEntries(MODES.map((mode) => [mode, { components: colors }])),
    };
    expect(validate(theme), JSON.stringify(validate.errors)).toBe(true);
    const built = buildTheme(theme);
    expect(built.contrast).toEqual(buildTheme().contrast);
    for (const token of componentRegistry().tokens.values()) {
      if (!aliasTarget(`{${token.fallback}}`)) continue;
      expect(built.css).toContain(`${cssVar(token.path)}: var(${cssVar(token.fallback)});`);
    }
  });

  it("follows the tokens it is given", () => {
    const token = (path: string, type: TokenType, value: unknown, description?: string) =>
      [path, { path, type, value, description }] as const;
    const set: TokenSet = {
      shared: new Map([
        token("space.1", "dimension", px(4), "One step."),
        token("space.2", "dimension", "{space.1}"),
        token("gray.0", "color", rgb([1, 1, 1], "#ffffff")),
      ]),
      modes: {
        light: new Map([token("ink", "color", "{gray.0}")]),
        dark: new Map([token("ink", "color", rgb([0, 0, 0], "#000000"))]),
      },
    };
    const emptyRegistry = {
      tokens: new Map(),
      options: new Map(),
      behavior: new Map(),
      contrast: [],
    };
    const small = themeSchema(set, emptyRegistry) as {
      properties: { tokens: Described; modes: Described };
      $defs: Record<string, { enum?: string[] }>;
    };
    const { tokens, modes } = small.properties;
    expect(Object.keys(tokens.properties ?? {})).toEqual([
      "$type",
      "$description",
      "$extensions",
      "$deprecated",
      "space",
      "gray",
    ]);
    expect(leafAt(tokens, "space.1")).toMatchObject({
      description: "One step. (--bd-space-1)",
      default: { $value: px(4) },
    });
    expect(leafAt(tokens, "space.2")?.default).toEqual({ $value: "{space.1}" });
    expect(leafAt(modes.properties?.light || {}, "ink")?.default).toEqual({ $value: "{gray.0}" });
    expect(leafAt(modes.properties?.dark || {}, "ink")?.description).toBe("--bd-ink");
    expect(small.$defs["alias-dimension"]?.enum).toEqual(["{space.1}", "{space.2}"]);
    expect(small.$defs["shared-alias-color"]?.enum).toEqual(["{gray.0}"]);
    expect(small.$defs["alias-color"]?.enum).toEqual(["{gray.0}", "{ink}"]);
    expect(small.$defs["value-number"]).toBeUndefined();

    set.shared.set("space.1.half", {
      path: "space.1.half",
      type: "dimension",
      value: px(2),
      description: undefined,
    });
    expect(() => themeSchema(set)).toThrow(TokenError);
  });

  it("explains its main properties to editors and agents", () => {
    const { properties } = schema;
    const described: [string, Described | false | undefined][] = [
      ["name", properties.name],
      ["colors", properties.colors],
      ...COLOR_ROLES.map((role): [string, Described | false | undefined] => [
        `colors.${role}`,
        properties.colors?.properties?.[role],
      ]),
      ["tokens", properties.tokens],
      ["modes", properties.modes],
      ["components", properties.components],
      ["behavior", properties.behavior],
    ];
    for (const [where, found] of described) {
      const property = found || undefined;
      expect(property?.description, where).toBeTypeOf("string");
      expect(property?.examples?.length, where).toBeGreaterThan(0);
      for (const example of property?.examples ?? []) {
        const theme = where.startsWith("colors.")
          ? { name: "A", colors: { [where.slice(7)]: example } }
          : where === "name"
            ? { name: example }
            : { name: "A", [where]: example };
        expect(validate(theme), `${where}: ${JSON.stringify(validate.errors)}`).toBe(true);
        expect(builds(theme), where).toBe(true);
      }
    }
  });

  const cases: [string, unknown, boolean][] = [
    ["a name only", { name: "Plain" }, true],
    [
      "every section",
      {
        $schema: "https://example.com/theme.schema.json",
        name: "Full",
        version: 1,
        colors: { accent: "#123", danger: "#d14343" },
        tokens: { control: { $description: "x", radius: { $value: "{radius.full}" } } },
        modes: {
          dark: { color: { $type: "color", text: { muted: { $value: "{palette.gray.400}" } } } },
        },
      },
      true,
    ],
    ["no name", { colors: {} }, false],
    ["an empty name", { name: "" }, false],
    ["a blank name", { name: "   " }, false],
    ["a long name", { name: "x".repeat(81) }, false],
    ["a name of 80 characters", { name: "x".repeat(80) }, true],
    // 82 UTF-16 units but 41 code points: lengths count code points, as JSON Schema does.
    ["a name of 41 emoji", { name: EMOJI.repeat(41) }, true],
    ["a name of 81 emoji", { name: EMOJI.repeat(81) }, false],
    ["a name in another script", { name: "Caf\u00e9 \u65e5\u672c" }, true],
    ["a control character", { name: "a\u0007" }, false],
    ["a line break in the name", { name: "a\nb" }, false],
    ["DEL in the name", { name: "a\u007f" }, false],
    ["a C1 control in the name", { name: "a\u009bb" }, false],
    ["a line separator in the name", { name: "a\u2028b" }, false],
    ["a bidi override in the name", { name: "a\u202eb" }, false],
    ["a bidi isolate in the name", { name: "a\u2067b" }, false],
    ["an unpaired surrogate in the name", { name: "a\ud800" }, false],
    ["a name that is not text", { name: 5 }, false],
    ["$schema as a number", { $schema: 5, name: "A" }, false],
    ["version 2", { name: "A", version: 2 }, false],
    ["an unknown property", { name: "A", fonts: {} }, false],
    ["an unknown role", { name: "A", colors: { brand: "#123456" } }, false],
    ["a seed with alpha", { name: "A", colors: { accent: "#12345678" } }, false],
    ["a named color", { name: "A", colors: { accent: "teal" } }, false],
    ["an unknown mode", { name: "A", modes: { sepia: {} } }, false],
    ["a bad token name", { name: "A", tokens: { "a.b": { $value: 1 } } }, false],
    ["a token name of 100 characters", { name: "A", tokens: { ["a".repeat(100)]: {} } }, true],
    ["a token name of 101 characters", { name: "A", tokens: { ["a".repeat(101)]: {} } }, false],
    ["an empty token name", { name: "A", tokens: { "": {} } }, false],
    ["an unknown token key", withToken({ $value: 1, value: 1 }), false],
    ["an unsupported type", withToken({ $type: "shadow", $value: 1 }), false],
    ["a token that is not an object", withToken(5), false],
    ["a $value at the root of tokens", { name: "A", tokens: { $value: 1 } }, false],
    ["$root", { name: "A", tokens: { radius: { $root: { $value: "{radius.md}" } } } }, false],
    ["$extends", { name: "A", tokens: { a: { $extends: "{b}" } } }, false],
    ["$ref on a group", { name: "A", tokens: { a: { $ref: "#/b" } } }, false],
    ["$ref on a token", withToken({ $value: 1, $ref: "#/b" }), false],
    [
      "$extensions on a group and a token",
      withGroup({ $extensions: {}, disabled: { $value: 1, $extensions: { "com.example": [1] } } }),
      true,
    ],
    ["$extensions: 5 on a token", withToken({ $value: 1, $extensions: 5 }), false],
    ["$extensions: [] on a group", withGroup({ $extensions: [] }), false],
    ["$extensions: null", withToken({ $value: 1, $extensions: null }), false],
    ["$deprecated: true", withToken({ $value: 1, $deprecated: true }), true],
    ["$deprecated: false on a group", withGroup({ $deprecated: false }), true],
    ["$deprecated with a reason", withToken({ $value: 1, $deprecated: "Use b." }), true],
    ["$deprecated: 1", withToken({ $value: 1, $deprecated: 1 }), false],
    ["$deprecated: null", withToken({ $deprecated: null }), false],
    ["$deprecated with a blank reason", withToken({ $value: 1, $deprecated: " " }), false],
    ["$deprecated with a line break", withToken({ $value: 1, $deprecated: "a\nb" }), false],
    ["$deprecated of 301 characters", withToken({ $deprecated: "x".repeat(301) }), false],
    [
      "a description of 300 characters",
      withToken({ $value: 1, $description: "x".repeat(300) }),
      true,
    ],
    ["a description of 300 emoji", withToken({ $value: 1, $description: EMOJI.repeat(300) }), true],
    [
      "a description of 301 characters",
      withToken({ $value: 1, $description: "x".repeat(301) }),
      false,
    ],
    ["an empty description", withToken({ $value: 1, $description: "" }), false],
    ["a blank description", withToken({ $description: " \u00a0" }), false],
    ["a description that is not text", withToken({ $value: 1, $description: 5 }), false],
    ["a line break in a description", withToken({ $value: 1, $description: "a\nb" }), false],
    ["an escape in a description", withToken({ $description: "\u001b[2J" }), false],
    ["a C1 control in a description", withToken({ $value: 1, $description: "a\u0085" }), false],
    ["a bidi override in a description", withToken({ $value: 1, $description: "a\u202e" }), false],
    [
      "an unpaired surrogate in a description",
      withToken({ $value: 1, $description: "a\udc00" }),
      false,
    ],
  ];

  const tokenCases: [string, unknown, boolean][] = [
    ["an unknown token", shared("radius.huge", { $value: px(6) }), false],
    ["an unknown top-level token", shared("nope", { $value: 1 }), false],
    ["a token under an unknown group", shared("nope.deeper", { $value: 1 }), false],
    ["an unknown group with no tokens", shared("nope", { $deprecated: true }), true],
    ["an unknown group with only a description", shared("nope", { $description: "x" }), false],
    ["a group with a $type and nothing in it", shared("radius", { $type: "dimension" }), false],
    ["a token without $value", withToken({ $type: "number", $description: "x" }), false],
    [
      "groups 32 levels deep",
      shared(Array.from({ length: 32 }, (_, i) => `g${i}`).join("."), {}),
      true,
    ],
    [
      "groups 33 levels deep",
      shared(Array.from({ length: 33 }, (_, i) => `g${i}`).join("."), {}),
      false,
    ],
    ["a dimension", shared("radius.md", { $value: px(6) }), true],
    ["a dimension in em", shared("radius.md", { $value: { value: 1, unit: "em" } }), false],
    ["a dimension with an extra key", shared("radius.md", { $value: { ...px(6), x: 1 } }), false],
    ["a number where a dimension goes", shared("radius.md", { $value: 6 }), false],
    ["a dimension where a number goes", withToken({ $value: px(1) }), false],
    ["a number at the limit", withToken({ $value: -1000000 }), true],
    ["a number over the limit", withToken({ $value: 1000001 }), false],
    ["a token path as text", shared("radius.md", { $value: "radius.lg" }), false],
    ["a duration in seconds", shared("duration.fast", { $value: { value: 0.1, unit: "s" } }), true],
    ["a negative duration", shared("duration.fast", { $value: { value: -1, unit: "ms" } }), false],
    ["a font weight keyword", shared("font.weight.medium", { $value: "semi-bold" }), true],
    ["an unknown font weight keyword", shared("font.weight.medium", { $value: "semibold" }), false],
    ["a font weight of 1000", shared("font.weight.medium", { $value: 1000 }), true],
    ["a font weight of 1001", shared("font.weight.medium", { $value: 1001 }), false],
    ["a font family name", shared("font.family.sans", { $value: "Inter" }), true],
    ["an empty font family list", shared("font.family.sans", { $value: [] }), false],
    ["a font family with a comma", shared("font.family.sans", { $value: "Inter, Arial" }), false],
    ["a font family list with a comma", shared("font.family.sans", { $value: ["A,B"] }), false],
    [
      "32 font families",
      shared("font.family.sans", { $value: Array.from({ length: 32 }, (_, i) => `F${i}`) }),
      true,
    ],
    [
      "33 font families",
      shared("font.family.sans", { $value: Array.from({ length: 33 }, (_, i) => `F${i}`) }),
      false,
    ],
    [
      "a font family name of 101 characters",
      shared("font.family.sans", { $value: "x".repeat(101) }),
      false,
    ],
    ["a font family alias", shared("font.family.sans", { $value: "{font.family.mono}" }), true],
    [
      "a font family alias to nothing",
      shared("font.family.sans", { $value: "{font.serif}" }),
      false,
    ],
    [
      "a cubic Bézier that overshoots",
      shared("easing.standard", { $value: [0.3, -0.5, 0.2, 1.5] }),
      true,
    ],
    ["a cubic Bézier with x over 1", shared("easing.standard", { $value: [1.2, 0, 0, 1] }), false],
    ["a cubic Bézier of three numbers", shared("easing.standard", { $value: [0, 0, 1] }), false],
    ["a color", shared("palette.gray.50", { $value: rgb([1, 1, 1], "#ffffff") }), true],
    [
      "a color with alpha",
      shared("palette.gray.300", { $value: rgb([0, 0, 0], undefined, 0.5) }),
      true,
    ],
    [
      "a color with a none component",
      shared("palette.gray.50", { $value: rgb(["none", 0, 0]) }),
      true,
    ],
    ["a color as hex text", shared("palette.gray.50", { $value: "#ffffff" }), false],
    [
      "a color in another space",
      shared("palette.gray.50", { $value: { ...rgb([1, 1, 1]), colorSpace: "display-p3" } }),
      false,
    ],
    ["a color component over 1", shared("palette.gray.50", { $value: rgb([2, 1, 1]) }), false],
    [
      "a color with a short hex",
      shared("palette.gray.50", { $value: rgb([1, 1, 1], "#fff") }),
      false,
    ],
    [
      "a color with an unknown key",
      shared("palette.gray.50", { $value: { ...rgb([1, 1, 1]), name: "white" } }),
      false,
    ],
    [
      "a token with its own $type",
      shared("radius.md", { $type: "dimension", $value: px(6) }),
      true,
    ],
    ["a token with another $type", shared("radius.md", { $type: "number", $value: 6 }), false],
    [
      "a group with its tokens' $type",
      shared("radius", { $type: "dimension", md: { $value: px(6) } }),
      true,
    ],
    [
      "a group with another $type",
      shared("radius", { $type: "number", md: { $value: px(6) } }),
      false,
    ],
    ["an alias of the same type", shared("radius.md", { $value: "{space.2}" }), true],
    ["an alias of another type", shared("radius.md", { $value: "{opacity.disabled}" }), false],
    ["an alias to an unknown token", shared("radius.md", { $value: "{radius.huge}" }), false],
    [
      "a palette step the theme generates",
      shared("palette.accent.500", { $value: rgb([0, 0, 1]) }),
      true,
    ],
    [
      "an alias to a generated step",
      shared("palette.gray.50", { $value: "{palette.accent.100}" }),
      true,
    ],
    [
      "a shared token that references a mode color",
      shared("palette.gray.50", { $value: "{color.bg.canvas}" }),
      false,
    ],
    ["a mode color", light("color.text.muted", { $value: "{palette.gray.600}" }), true],
    [
      "a mode color that references a mode color",
      light("color.text.muted", { $value: "{color.text.secondary}" }),
      true,
    ],
    [
      "a mode color that references a dimension",
      light("color.text.muted", { $value: "{space.1}" }),
      false,
    ],
    [
      "a mode color under tokens",
      shared("color.text.muted", { $value: "{palette.gray.600}" }),
      false,
    ],
    ["a shared token under modes", light("radius.md", { $value: px(6) }), false],
    [
      "a $type on the root of a mode",
      {
        name: "A",
        modes: {
          dark: { $type: "color", color: { text: { muted: { $value: "{palette.gray.400}" } } } },
        },
      },
      true,
    ],
    [
      "a forced color",
      light("color.text.muted", {
        $value: "{palette.gray.600}",
        $extensions: ext({ forcedColors: "GrayText" }),
      }),
      true,
    ],
    [
      "an unknown forced color",
      light("color.text.muted", {
        $value: "{palette.gray.600}",
        $extensions: ext({ forcedColors: "graytext" }),
      }),
      false,
    ],
    [
      "a forced color on a dimension",
      shared("radius.md", { $value: px(6), $extensions: ext({ forcedColors: "Canvas" }) }),
      false,
    ],
    [
      "a reduced-motion duration",
      shared("duration.fast", {
        $value: { value: 120, unit: "ms" },
        $extensions: ext({ reducedMotion: { value: 0, unit: "ms" } }),
      }),
      true,
    ],
    [
      "a reduced-motion alias",
      shared("duration.fast", {
        $value: { value: 120, unit: "ms" },
        $extensions: ext({ reducedMotion: "{duration.instant}" }),
      }),
      true,
    ],
    [
      "a reduced-motion value of another type",
      shared("duration.fast", {
        $value: { value: 120, unit: "ms" },
        $extensions: ext({ reducedMotion: 0 }),
      }),
      false,
    ],
    [
      "a contrast-more alias of another type",
      light("color.text.muted", {
        $value: "{palette.gray.600}",
        $extensions: ext({ contrastMore: "{space.1}" }),
      }),
      false,
    ],
    [
      "a contrast-more mode color",
      light("color.text.muted", {
        $value: "{palette.gray.600}",
        $extensions: ext({ contrastMore: "{color.text.default}" }),
      }),
      true,
    ],
    [
      "an unknown design-bedrock extension",
      withToken({ $value: 1, $extensions: ext({ darkMode: 1 }) }),
      false,
    ],
    [
      "design-bedrock extensions that are not an object",
      withToken({ $value: 1, $extensions: ext(true) }),
      false,
    ],
    [
      "design-bedrock extensions on a group",
      withGroup({ $extensions: ext({}), disabled: { $value: 1 } }),
      false,
    ],
    [
      "another vendor's extensions",
      withToken({ $value: 1, $extensions: { "com.example": { anything: [1] } } }),
      true,
    ],
  ];

  const components = (tree: unknown) => ({ name: "A", components: tree });
  const inMode = (mode: string, tree: unknown) => ({
    name: "A",
    modes: { [mode]: { components: tree } },
  });
  const behavior = (value: unknown) => ({ name: "A", behavior: value });
  const radius = (token: unknown) => components({ button: { radius: token } });
  const pressedBg = (token: unknown) => components({ button: { "pressed-bg": token } });

  const componentCases: [string, unknown, boolean][] = [
    ["a component token alias", radius({ $value: "{radius.full}" }), true],
    ["a component token literal", radius({ $value: px(6) }), true],
    [
      "a component font weight keyword",
      components({ button: { "font-weight": { $value: "semi-bold" } } }),
      true,
    ],
    ["a component token of another type", radius({ $value: 6 }), false],
    ["a component token path as text", radius({ $value: "radius.full" }), false],
    ["a component alias of another type", radius({ $value: "{opacity.disabled}" }), false],
    ["a component alias to an unknown token", radius({ $value: "{radius.huge}" }), false],
    [
      "a component alias to a component token",
      components({ button: { "pressed-fg": { $value: "{button.pressed-bg}" } } }),
      false,
    ],
    [
      "a shared component color that references a mode color",
      pressedBg({ $value: "{color.accent.solid}" }),
      true,
    ],
    ["a component color literal", pressedBg({ $value: rgb([1, 1, 1], "#ffffff") }), true],
    ["a component color as hex text", pressedBg({ $value: "#ffffff" }), false],
    ["an unknown component", components({ buton: {} }), false],
    ["an unknown component token", components({ button: { raduis: { $value: px(6) } } }), false],
    ["an empty group in a component", components({ button: { nope: {} } }), true],
    ["a component token with its own $type", radius({ $type: "dimension", $value: px(6) }), true],
    ["a component token with another $type", radius({ $type: "number", $value: 6 }), false],
    [
      "a component with its tokens' $type",
      components({ icon: { $type: "dimension", size: { $value: px(20) } } }),
      true,
    ],
    [
      "a component $type its tokens do not have",
      components({ icon: { $type: "number", size: { $value: px(20) } } }),
      false,
    ],
    [
      "a description on a component token",
      radius({ $value: px(6), $description: "Rounder." }),
      true,
    ],
    ["a component token without $value", radius({ $type: "dimension", $description: "x" }), false],
    [
      "design-bedrock extensions on a component token",
      pressedBg({ $value: "{color.accent.soft}", $extensions: ext({ forcedColors: "Highlight" }) }),
      false,
    ],
    [
      "another vendor's extensions on a component token",
      radius({ $value: px(6), $extensions: { "com.example": { a: 1 } } }),
      true,
    ],
    ["components that are not an object", components([]), false],
    ["a $value at the root of components", components({ $value: 1 }), false],
    ["$deprecated on the root of components", components({ $deprecated: true }), true],
    [
      "a component color in one mode",
      inMode("dark", { button: { "pressed-bg": { $value: "{palette.accent.800}" } } }),
      true,
    ],
    [
      "a component dimension in one mode",
      inMode("dark", { button: { radius: { $value: px(6) } } }),
      false,
    ],
    ["a component without colors in one mode", inMode("light", { icon: {} }), false],
    ["an unknown component in one mode", inMode("light", { buton: {} }), false],
    ["components in one mode that are not an object", inMode("dark", 5), false],
    [
      "mode colors and component colors together",
      {
        name: "A",
        modes: {
          dark: {
            $type: "color",
            color: { text: { muted: { $value: "{palette.gray.400}" } } },
            components: {
              $type: "color",
              button: { "pressed-fg": { $value: "{palette.gray.0}" } },
            },
          },
        },
      },
      true,
    ],
    ["a behavior default", behavior({ button: { focusableWhenDisabled: true } }), true],
    ["an empty behavior", behavior({}), true],
    ["behavior with no options", behavior({ button: {} }), true],
    ["behavior for an unknown component", behavior({ buton: {} }), false],
    ["behavior for a component that has none", behavior({ icon: {} }), false],
    ["an option a theme cannot set", behavior({ button: { disabled: true } }), false],
    ["an unknown option", behavior({ button: { nope: true } }), false],
    [
      "an option value of another type",
      behavior({ button: { focusableWhenDisabled: "yes" } }),
      false,
    ],
    ["an option value of null", behavior({ button: { focusableWhenDisabled: null } }), false],
    ["behavior that is not an object", behavior([]), false],
    ["behavior options that are not an object", behavior({ button: 1 }), false],
  ];

  it.each([...cases, ...tokenCases, ...componentCases])(
    "and the builder agree on %s",
    (_, input, valid) => {
      expect(validate(input), JSON.stringify(validate.errors)).toBe(valid);
      expect(builds(input)).toBe(valid);
    },
  );

  /** Rules a JSON Schema cannot express, so only the builder checks them. */
  const builderOnly: [string, unknown, { schema: boolean; build: boolean }][] = [
    [
      "a loop of aliases",
      shared("radius", { sm: { $value: "{radius.md}" }, md: { $value: "{radius.sm}" } }),
      { schema: true, build: false },
    ],
    [
      "a loop through a preference",
      shared("radius", {
        md: { $value: px(6), $extensions: ext({ contrastMore: "{radius.lg}" }) },
        lg: { $value: "{radius.md}" },
      }),
      { schema: true, build: false },
    ],
    [
      "a hex that does not match the components",
      shared("palette.gray.50", { $value: rgb([1, 1, 1], "#000000") }),
      { schema: true, build: false },
    ],
    [
      "a see-through page background",
      light("color.bg.canvas", { $value: rgb([1, 1, 1], undefined, 0.5) }),
      { schema: true, build: false },
    ],
    // The schema is stricter here: the builder only checks a group's $type against the tokens
    // without their own $type that inherit it.
    [
      "a group $type that only some of its tokens have",
      shared("font", { $type: "fontFamily", family: { sans: { $value: "Inter" } } }),
      { schema: false, build: true },
    ],
    [
      "a $type on the root of tokens",
      { name: "A", tokens: { $type: "dimension" } },
      { schema: false, build: true },
    ],
    [
      "a $type on the root of components",
      { name: "A", components: { $type: "dimension" } },
      { schema: false, build: true },
    ],
    [
      "a group $type that only aliases inherit",
      shared("radius", { $type: "number", md: { $value: "{radius.lg}" } }),
      { schema: false, build: true },
    ],
  ];

  it.each(builderOnly)("leaves to the builder %s", (_, input, expected) => {
    expect(validate(input)).toBe(expected.schema);
    expect(builds(input)).toBe(expected.build);
  });
});
