import { describe, expect, it } from "vitest";
import { type CssOptions, cssValue, cssVar, LAYER_ORDER, toCss } from "../src/css.ts";
import { type Token, TokenError, type TokenExtensions, type TokenType } from "../src/dtcg.ts";
import type { TokenSet } from "../src/token-set.ts";

const token = (path: string, type: TokenType, value: unknown): Token => ({
  path,
  type,
  value,
  description: undefined,
});

const extended = (base: Token, extensions: TokenExtensions): Token => ({ ...base, extensions });

const rgb = (r: number, g: number, b: number) => ({ colorSpace: "srgb", components: [r, g, b] });

const SYSTEM_MODE =
  '  :where(:root):not(:where([data-bd-mode="light"] *, [data-bd-mode="dark"] *)) {';

const byPath = (...tokens: Token[]) => new Map(tokens.map((t) => [t.path, t]));

const tokenSet = (families: unknown = ["Inter", "sans-serif"]): TokenSet => ({
  shared: byPath(
    token("space.4", "dimension", { value: 1, unit: "rem" }),
    token("font.family.sans", "fontFamily", families),
  ),
  modes: {
    light: byPath(token("color.text", "color", { colorSpace: "srgb", components: [0, 0, 0] })),
    dark: byPath(token("color.text", "color", { colorSpace: "srgb", components: [1, 1, 1] })),
  },
});

const css = (options: Partial<CssOptions> = {}) => toCss(tokenSet(), { name: "Test", ...options });

const occurrences = (text: string, part: string) => text.split(part).length - 1;

/** The CSS with the header dropped and every quoted string emptied: only its structure is left. */
const structure = (output: string) =>
  output
    .split("\n")
    .slice(1)
    .join("\n")
    .replace(/"(?:[^"\\\n]|\\[0-9a-f]+ )*"/g, '""');

describe("toCss", () => {
  it("writes the variables, the system mode and the forced modes in the tokens layer", () => {
    expect(css()).toBe(
      [
        "/* design-bedrock tokens · Test · generated file, do not edit */",
        "@layer bedrock.tokens, bedrock.base, bedrock.components, bedrock.utilities;",
        "@layer bedrock.tokens {",
        "  :where(:root) {",
        "    --bd-font-family-sans: Inter, sans-serif;",
        "    --bd-space-4: 1rem;",
        "    --bd-color-text: light-dark(#000000, #ffffff);",
        "  }",
        SYSTEM_MODE,
        "    color-scheme: light dark;",
        "  }",
        '  [data-bd-mode="light"] {',
        "    color-scheme: light;",
        "  }",
        '  [data-bd-mode="dark"] {',
        "    color-scheme: dark;",
        "  }",
        "}",
        "",
      ].join("\n"),
    );
  });

  it("declares the order of every design-bedrock layer right after the header", () => {
    expect(LAYER_ORDER).toBe(
      "@layer bedrock.tokens, bedrock.base, bedrock.components, bedrock.utilities;",
    );
    expect(css().split("\n")[1]).toBe(LAYER_ORDER);
    expect(occurrences(css(), "@layer bedrock.tokens,")).toBe(1);
  });

  it("keeps following the system under an ancestor whose data-bd-mode is neither light nor dark", () => {
    const output = css({ selector: ".preview" });
    expect(output).toContain(
      '\n  :where(.preview):not(:where([data-bd-mode="light"] *, [data-bd-mode="dark"] *)) {\n    color-scheme: light dark;\n  }\n',
    );
    expect(output).not.toContain("[data-bd-mode] *");
  });

  it("only writes token paths made of names", () => {
    expect(cssVar("color.text-default.2xl")).toBe("--bd-color-text-default-2xl");
    for (const path of ["", ".a", "a.", "a..b", "a b", "a;}", "a: red; } body { x"]) {
      expect(() => cssVar(path)).toThrow(TokenError);
    }
    const set = tokenSet();
    set.shared.set("x;} body{", token("x;} body{", "number", 1));
    expect(() => toCss(set, { name: "Test" })).toThrow(TokenError);
  });
});

describe("the preference media blocks", () => {
  const preferenceSet = (): TokenSet => ({
    shared: byPath(
      token("palette.gray.0", "color", rgb(1, 1, 1)),
      token("palette.gray.950", "color", rgb(0, 0, 0)),
      extended(token("border.width", "dimension", { value: 1, unit: "px" }), {
        contrastMore: { value: 2, unit: "px" },
      }),
      extended(token("motion.duration", "duration", { value: 200, unit: "ms" }), {
        reducedMotion: { value: 0, unit: "ms" },
      }),
    ),
    modes: {
      light: byPath(
        token("color.bg", "color", "{palette.gray.0}"),
        extended(token("color.border", "color", rgb(0.6, 0.6, 0.6)), {
          forcedColors: "ButtonBorder",
        }),
        extended(token("color.link", "color", rgb(0, 0, 1)), {
          contrastMore: "{palette.gray.950}",
        }),
        extended(token("color.text", "color", rgb(0.2, 0.2, 0.2)), {
          contrastMore: "{palette.gray.950}",
          forcedColors: "CanvasText",
        }),
      ),
      dark: byPath(
        extended(token("color.bg", "color", "{palette.gray.950}"), {
          contrastMore: rgb(0, 0, 0),
        }),
        token("color.border", "color", rgb(0.4, 0.4, 0.4)),
        extended(token("color.link", "color", rgb(0.5, 0.5, 1)), {
          contrastMore: "{palette.gray.950}",
        }),
        extended(token("color.text", "color", rgb(0.8, 0.8, 0.8)), {
          contrastMore: "{palette.gray.0}",
          forcedColors: "CanvasText",
        }),
      ),
    },
  });

  const blocks = (scope: string) =>
    [
      "  @media (prefers-contrast: more) {",
      `    ${scope} {`,
      "      --bd-border-width: 2px;",
      "      --bd-color-bg: light-dark(var(--bd-palette-gray-0), #000000);",
      "      --bd-color-link: var(--bd-palette-gray-950);",
      "      --bd-color-text: light-dark(var(--bd-palette-gray-950), var(--bd-palette-gray-0));",
      "    }",
      "  }",
      "  @media (prefers-reduced-motion: reduce) {",
      `    ${scope} {`,
      "      --bd-motion-duration: 0ms;",
      "    }",
      "  }",
      "  @media (forced-colors: active) {",
      `    ${scope} {`,
      "      --bd-color-border: ButtonBorder;",
      "      --bd-color-text: CanvasText;",
      "    }",
      "  }",
      "}",
      "",
    ].join("\n");

  const DARK_MODE = '  [data-bd-mode="dark"] {\n    color-scheme: dark;\n  }\n';

  /** The output from the forced dark mode rule on, which the media blocks follow. */
  const tail = (output: string) => output.slice(output.indexOf(DARK_MODE));

  it("writes contrast, reduced motion and forced colors in that order, after the modes", () => {
    const output = toCss(preferenceSet(), { name: "Test" });
    expect(tail(output)).toBe(`${DARK_MODE}${blocks(":where(:root)")}`);
    expect(output).toContain(
      `\n    --bd-color-text: light-dark(#333333, #cccccc);\n  }\n${SYSTEM_MODE}`,
    );
  });

  it("scopes the blocks like the variables", () => {
    const output = toCss(preferenceSet(), { name: "Test", selector: ".preview" });
    expect(tail(output)).toBe(`${DARK_MODE}${blocks(":where(.preview)")}`);
    expect(output).not.toContain(":where(:root)");
  });

  it("writes only the blocks some token has data for", () => {
    const set = tokenSet();
    set.shared.set(
      "space.4",
      extended(token("space.4", "dimension", { value: 1, unit: "rem" }), {
        reducedMotion: { value: 0, unit: "rem" },
      }),
    );
    const output = toCss(set, { name: "Test" });
    expect(output).toContain(
      "  @media (prefers-reduced-motion: reduce) {\n    :where(:root) {\n      --bd-space-4: 0rem;\n    }\n  }\n}\n",
    );
    expect(output).not.toContain("prefers-contrast");
    expect(output).not.toContain("forced-colors");
  });

  it("keeps a hostile literal inside its declaration", () => {
    const set = tokenSet();
    set.shared.set(
      "font.family.sans",
      extended(token("font.family.sans", "fontFamily", ["Inter"]), {
        contrastMore: ['x"; } body { color: red; } .y { a: "', "*/ </style><script>"],
      }),
    );
    const output = toCss(set, { name: "Test" });
    const rules = structure(output);
    expect(occurrences(rules, "{")).toBe(7);
    expect(occurrences(rules, "}")).toBe(7);
    expect(occurrences(rules, "@")).toBe(3);
    expect(output).not.toContain("</style");
    expect(output).not.toContain("<script");
  });

  it.each([
    ["a color name", "red"],
    ["a declaration", "Canvas; } body { color: red"],
    ["a lowercase keyword", "canvas"],
    ["a number", 5],
  ])("never writes a forced color that is %s", (_, forcedColors) => {
    const set = tokenSet();
    const text = set.modes.light.get("color.text") as Token;
    set.modes.light.set("color.text", { ...text, extensions: { forcedColors } as TokenExtensions });
    expect(() => toCss(set, { name: "Test" })).toThrow(
      "color.text: forcedColors must be a CSS system color: Canvas, CanvasText,",
    );
  });

  it("asks for the same forced color in both modes", () => {
    const set = preferenceSet();
    const dark = set.modes.dark.get("color.text") as Token;
    set.modes.dark.set("color.text", extended(dark, { forcedColors: "Canvas" }));
    expect(() => toCss(set, { name: "Test" })).toThrow(
      "color.text: forcedColors is CanvasText in light mode and Canvas in dark mode; forced colors ignore the mode, so give both the same system color",
    );
  });

  it("keeps a shared token's variant from referencing a mode color", () => {
    const set = preferenceSet();
    set.shared.set(
      "palette.gray.0",
      extended(token("palette.gray.0", "color", rgb(1, 1, 1)), { contrastMore: "{color.border}" }),
    );
    expect(() => toCss(set, { name: "Test" })).toThrow(
      "palette.gray.0: is the same in both modes, so its contrastMore cannot reference {color.border}",
    );
  });

  it("finds a loop that only appears when both modes share one variable", () => {
    const set = preferenceSet();
    const lightLink = set.modes.light.get("color.link") as Token;
    const darkBg = set.modes.dark.get("color.bg") as Token;
    set.modes.light.set("color.link", extended(lightLink, { contrastMore: "{color.bg}" }));
    set.modes.dark.set("color.bg", extended(darkBg, { contrastMore: "{color.link}" }));
    expect(() => toCss(set, { name: "Test" })).toThrow(
      "makes a circular reference under (prefers-contrast: more): color.",
    );
  });
});

describe("the header comment", () => {
  const breakouts = [
    "**//",
    "*>/",
    "*</",
    "*<>/",
    "*/",
    "\\*/",
    "*\\/",
    "**\\//",
    "*\\*//",
    "* /",
    "</style>",
    "<!--",
  ];

  it.each(breakouts)("keeps the name inside the comment with %j", (breakout) => {
    const output = css({ name: `x ${breakout} @import url(//evil.example/x.css); /*` });
    const [header = "", ...rest] = output.split("\n");
    expect(occurrences(output, "/*")).toBe(1);
    expect(occurrences(output, "*/")).toBe(1);
    expect(header.startsWith("/* design-bedrock tokens · x ")).toBe(true);
    expect(header.endsWith(" · generated file, do not edit */")).toBe(true);
    expect(header.slice(3, -3)).not.toMatch(/[*/<>\\@;]/);
    expect(rest[0]).toBe(LAYER_ORDER);
    expect(rest[1]).toBe("@layer bedrock.tokens {");
    expect(rest.join("\n")).not.toContain("@import");
  });

  it("drops the characters a comment or a style element could end on", () => {
    expect(css({ name: "x *>/ @import url(//evil.example/x.css); /*" }).split("\n")[0]).toBe(
      "/* design-bedrock tokens · x import url(evil.examplex.css) · generated file, do not edit */",
    );
  });

  it("keeps letters and digits of any script and common punctuation", () => {
    const name = "Café Ñandú 東京 (v2.1) - Acme & Co's, A+B_C";
    expect(css({ name }).split("\n")[0]).toBe(
      `/* design-bedrock tokens · ${name} · generated file, do not edit */`,
    );
  });

  it("collapses spaces and keeps at most 80 characters", () => {
    expect(css({ name: "  a   b  " }).split("\n")[0]).toContain("· a b ·");
    expect(css({ name: "a".repeat(200) }).split("\n")[0]).toContain(`· ${"a".repeat(80)} ·`);
    const title = css({ name: "𠀀".repeat(100) })
      .split("\n")[0]
      ?.split(" · ")[1];
    expect(Array.from(title ?? "")).toHaveLength(80);
    expect(title?.isWellFormed()).toBe(true);
  });

  it("leaves the name out when nothing of it can be written", () => {
    for (const name of ["*/<>\\@;{}", "   ", "/* */"]) {
      expect(css({ name }).split("\n")[0]).toBe(
        "/* design-bedrock tokens · generated file, do not edit */",
      );
    }
  });
});

describe("the selector option", () => {
  it.each([
    ":root",
    ".preview",
    "#app",
    ".a.preview",
    ".a > .b",
    "[data-theme=acme]",
    ".a, .b",
    ".a ~ .b + .c",
    "[lang|=en]",
    "[data-x^=a][data-y$=b]",
    ":is(.a, .b) :not(.c)",
    ".vista-previa",
    ".a".repeat(100),
  ])("scopes the variables to %j", (selector) => {
    const output = css({ selector });
    expect(output).toContain(`\n  :where(${selector}) {\n    --bd-font-family-sans: `);
    expect(output).toContain(
      `\n  :where(${selector}):not(:where([data-bd-mode="light"] *, [data-bd-mode="dark"] *)) {\n    color-scheme: light dark;\n  }\n`,
    );
  });

  it.each([
    "",
    "   ",
    ".a /*",
    ".a */",
    ".a\\",
    '[data-x="',
    "[data-x='a']",
    ":is(.a",
    ".a)",
    ".a]",
    "[.a)",
    "(.a]",
    ")(",
    "a{} b",
    ".a;",
    ".a }",
    "@media",
    ".a <b",
    ".a`",
    ".a\n.b",
    ".a\t.b",
    "\u0000",
    ".a !important",
    `${".a".repeat(100)}b`,
  ])("rejects %j", (selector) => {
    expect(() => css({ selector })).toThrow(/^invalid selector: use 1 to 200 letters, digits/);
  });

  it("never lets the selector reach past its rule", () => {
    for (const selector of [".preview", ".a > .b", ":is(.a, .b)"]) {
      const rules = structure(css({ selector }));
      expect(occurrences(rules, "{")).toBe(5);
      expect(occurrences(rules, "}")).toBe(5);
      expect(occurrences(rules, "@")).toBe(2);
    }
  });
});

describe("font family names", () => {
  it("leaves generic families and plain names unquoted", () => {
    const names = [
      "Roboto",
      "-apple-system",
      "BlinkMacSystemFont",
      "sans-serif",
      "serif",
      "monospace",
      "system-ui",
      "ui-monospace",
      "ui-sans-serif",
      "ui-serif",
      "ui-rounded",
      "cursive",
      "fantasy",
      "math",
      "emoji",
      "fangsong",
    ];
    expect(cssValue("fontFamily", names)).toBe(names.join(", "));
  });

  it.each([
    "initial",
    "inherit",
    "unset",
    "revert",
    "revert-layer",
    "default",
    "INHERIT",
    "Default",
  ])("quotes %j, which would otherwise be read as a keyword", (name) => {
    expect(cssValue("fontFamily", [name, "serif"])).toBe(`"${name}", serif`);
  });

  it("quotes names with spaces", () => {
    expect(cssValue("fontFamily", "Helvetica Neue")).toBe('"Helvetica Neue"');
  });

  it("escapes every character that could close the string, the rule or the style element", () => {
    const value = cssValue("fontFamily", 'a{b}c;d"e\\f<g>h');
    expect(value).toBe('"a\\7b b\\7d c\\3b d\\22 e\\5c f\\3c g\\3e h"');
    expect(value.slice(1, -1).replace(/\\[0-9a-f]+ /g, "")).not.toMatch(/[{};"\\<>]/);
  });

  it("escapes line breaks and other control characters, which would end the string", () => {
    expect(cssValue("fontFamily", "a\nb\rc\u0000d")).toBe('"a\\a b\\d c\\0 d"');
  });

  it("keeps hostile names inside their declaration", () => {
    const families = ['x"; } body { color: red; } .y { a: "', "*/ </style><script>", "a\\", "}"];
    const output = toCss(tokenSet(families), { name: "Test" });
    const rules = structure(output);
    expect(occurrences(rules, "{")).toBe(5);
    expect(occurrences(rules, "}")).toBe(5);
    expect(occurrences(rules, ";")).toBe(7);
    expect(output).not.toContain("</style");
    expect(output).not.toContain("<script");
  });
});

describe("cssValue", () => {
  it("writes literal values", () => {
    expect(cssValue("dimension", { value: 1.23456, unit: "rem" })).toBe("1.2346rem");
    expect(cssValue("duration", { value: 200, unit: "ms" })).toBe("200ms");
    expect(cssValue("number", 1.5)).toBe("1.5");
    expect(cssValue("cubicBezier", [0.2, 0, 0, 1])).toBe("cubic-bezier(0.2, 0, 0, 1)");
    expect(cssValue("fontWeight", "bold")).toBe("700");
    expect(cssValue("color", { colorSpace: "srgb", components: [1, 0, 0] })).toBe("#ff0000");
  });

  it("never writes Infinity for numbers too large to round", () => {
    expect(cssValue("dimension", { value: 1e305, unit: "px" })).toBe("1e+305px");
    expect(cssValue("number", 1e308)).toBe("1e+308");
    expect(cssValue("cubicBezier", [0, 1e305, 1, -1e305])).toBe(
      "cubic-bezier(0, 1e+305, 1, -1e+305)",
    );
  });

  it.each([
    ["dimension", { value: 1, unit: "px;}</style><script>" }],
    ["dimension", { value: 1, unit: "ms" }],
    ["dimension", { value: 1, unit: "em" }],
    ["dimension", { value: "1;}", unit: "px" }],
    ["dimension", { value: Number.POSITIVE_INFINITY, unit: "px" }],
    ["dimension", { value: Number.NaN, unit: "px" }],
    ["dimension", "1px"],
    ["duration", { value: 1, unit: "px" }],
    ["number", Number.POSITIVE_INFINITY],
    ["number", Number.NaN],
    ["number", "1; color: red"],
    ["cubicBezier", [0, Number.POSITIVE_INFINITY, 1, 1]],
    ["fontFamily", 42],
    ["fontFamily", []],
    ["fontFamily", ["Inter", 1]],
    ["fontWeight", { weight: 700 }],
    ["fontWeight", Number.POSITIVE_INFINITY],
    ["color", "#ff0000; color: red"],
    ["color", { colorSpace: "srgb" }],
    ["color", { colorSpace: "srgb", components: ["red", 0, 0] }],
  ] as const)("rejects a %s of %j", (type, value) => {
    expect(() => cssValue(type, value)).toThrow(TokenError);
  });

  it.each(["constructor", "__proto__", "toString"])(
    "writes nothing but a number for the weight %j",
    (keyword) => {
      const outcome = () => {
        try {
          return cssValue("fontWeight", keyword);
        } catch (error) {
          return error;
        }
      };
      expect(outcome()).toSatisfy(
        (written) => written instanceof TokenError || /^\d+$/.test(String(written)),
      );
    },
  );

  it("names the token path in the error", () => {
    expect(() => cssValue("dimension", { value: 1, unit: "em" }, "space.4")).toThrow(/^space\.4: /);
  });
});
