import { describe, expect, it } from "vitest";
import { type Finding, lintCss } from "../src/index.ts";

const at = (findings: Finding[]) => findings.map((f) => `${f.rule} ${f.line}:${f.column}`);
const rules = (source: string) => lintCss(source).map((f) => f.rule);

describe("lintCss selectors", () => {
  it("accepts known classes, parts-free selectors and option values", () => {
    expect(
      lintCss(
        '.bd-button[data-bd-variant="solid"][data-bd-tone=accent]:hover .bd-icon { color: red }',
      ),
    ).toEqual([]);
    expect(lintCss(".app .bd-sr-only, [data-bd-size='sm'] { margin: 0 }")).toEqual([]);
  });

  it("reports unknown classes and parts", () => {
    expect(at(lintCss(".x,\n.bd-buton { color: red }"))).toEqual(["class/unknown 2:2"]);
    expect(rules(".bd-button__label { color: red }")).toEqual(["class/unknown-part"]);
    expect(rules(".bd-button--ghost { color: red }")).toEqual(["class/unknown"]);
  });

  it("checks attribute values against the component in the same compound selector", () => {
    expect(at(lintCss('.bd-button[data-bd-variant="primary"] {}'))).toEqual([
      "option/unknown-value 1:29",
    ]);
    expect(rules(".bd-button:not([data-bd-tone=info]) {}")).toEqual(["option/unknown-value"]);
    expect(rules(".bd-icon[data-bd-variant=solid] {}")).toEqual(["option/unknown"]);
  });

  it("checks attributes without a component against every component and scope", () => {
    expect(lintCss("[data-bd-variant=ghost] {}")).toEqual([]);
    expect(rules("[data-bd-variant=primary] {}")).toEqual(["option/unknown-value"]);
    expect(rules(".card [data-bd-size=xl] {}")).toEqual(["option/unknown-value"]);
    expect(rules("[data-bd-colour] {}")).toEqual(["option/unknown"]);
  });

  it("does not compare values of other attribute operators", () => {
    expect(lintCss('.bd-button[data-bd-variant^="so"], [data-bd-tone*=x] {}')).toEqual([]);
  });

  it("checks presence selectors for the name only", () => {
    expect(lintCss(".bd-button[data-bd-loading] {}")).toEqual([]);
    expect(rules(".bd-button[data-bd-loadin] {}")).toEqual(["option/unknown"]);
  });

  it("ignores classes in comments, strings and urls", () => {
    expect(
      lintCss('/* .bd-nope {} */ .a { content: ".bd-nope{"; background: url("a.bd-nope.png") }'),
    ).toEqual([]);
  });

  it("checks nested rules", () => {
    expect(rules(".card { color: red; & .bd-buton { color: blue } }")).toEqual(["class/unknown"]);
  });
});

describe("lintCss variables", () => {
  it("accepts global tokens, component tokens and scope variables", () => {
    expect(
      lintCss(
        ".a { color: var(--bd-color-text-default); --bd-button-radius: 0; transition-duration: calc(var(--bd-duration-fast) * var(--bd-motion-scale, 1)) }",
      ),
    ).toEqual([]);
  });

  it("reports unknown variables, read or set, with the closest token", () => {
    const findings = lintCss(
      ".a {\n  color: var(--bd-color-txt-default);\n  --bd-buton-radius: 0;\n}",
    );
    expect(at(findings)).toEqual(["variable/unknown 2:14", "variable/unknown 3:3"]);
    expect(findings[0]?.message).toContain('"--bd-color-text-default"');
    expect(findings[1]?.message).toContain('"--bd-button-radius"');
  });

  it("leaves other prefixes alone", () => {
    expect(lintCss(".a { --brand: red; color: var(--brand, var(--bdx)) }")).toEqual([]);
  });

  it("reports private variables set or read outside the bedrock layers", () => {
    expect(at(lintCss(".bd-button { --_bd-bg: red }"))).toEqual(["variable/private 1:14"]);
    const read = lintCss(".x { color: var(--_bd-fg) }");
    expect(at(read)).toEqual(["variable/private-read 1:17"]);
    expect(read[0]?.level).toBe("warning");
    expect(lintCss("@layer bedrock.components { .bd-button { --_bd-bg: var(--_bd-fg) } }")).toEqual(
      [],
    );
  });

  it("warns about primitive tokens set outside a theme", () => {
    const findings = lintCss(":root { --bd-palette-accent-500: #f00; --bd-space-4: 2px }");
    expect(findings.map((f) => `${f.rule} ${f.level}`)).toEqual([
      "variable/primitive warning",
      "variable/primitive warning",
    ]);
    expect(findings[0]?.message).toContain("--selector");
  });

  it("accepts primitive tokens in the bedrock.tokens layer, as a theme writes them", () => {
    expect(lintCss("@layer bedrock.tokens { :where(.brand) { --bd-radius-md: 4px } }")).toEqual([]);
    expect(
      lintCss("@layer bedrock { @layer tokens { :root { --bd-font-size-md: 1rem } } }"),
    ).toEqual([]);
  });

  it("accepts semantic tokens set anywhere, such as a size scope", () => {
    expect(lintCss(".dense { --bd-control-height: var(--bd-control-sm-height) }")).toEqual([]);
  });

  it("warns about semantic color tokens set by hand, and points to a theme", () => {
    const findings = lintCss(".card { --bd-color-text-default: #333 }");
    expect(at(findings)).toEqual(["variable/semantic-color 1:9"]);
    expect(findings[0]?.level).toBe("warning");
    expect(findings[0]?.message).toContain("contrast");
    expect(findings[0]?.message).toContain("theme file");
    expect(rules("@layer app { :root { --bd-color-accent-solid: red } }")).toEqual([
      "variable/semantic-color",
    ]);
    expect(lintCss("@layer bedrock.tokens { :root { --bd-color-accent-solid: red } }")).toEqual([]);
    expect(lintCss(".card { color: var(--bd-color-text-default) }")).toEqual([]);
  });

  it("accepts component tokens set on any selector, and still flags private ones", () => {
    expect(
      lintCss(
        ".brand .bd-button { --bd-button-radius: 0; --bd-button-border-width: 2px } :root { --bd-button-font-weight: 600 }",
      ),
    ).toEqual([]);
    expect(rules(".brand .bd-button { --_bd-radius: 0 }")).toEqual(["variable/private"]);
  });

  it("warns about component tokens of a contrast pair set by hand, and points to the theme", () => {
    const findings = lintCss(".brand .bd-button {\n  --bd-button-pressed-fg: #fff;\n}");
    expect(at(findings)).toEqual(["variable/component-contrast 2:3"]);
    expect(findings[0]?.level).toBe("warning");
    expect(findings[0]?.message).toContain("button.pressed-fg on button.pressed-bg (4.5:1)");
    expect(findings[0]?.message).toContain("components section");
    expect(findings[0]?.message).toContain("--strict");
    expect(rules("@layer app { :root { --bd-button-pressed-bg: red } }")).toEqual([
      "variable/component-contrast",
    ]);
    expect(lintCss("@layer bedrock.tokens { .bd-button { --bd-button-pressed-bg: red } }")).toEqual(
      [],
    );
    expect(lintCss(".x { color: var(--bd-button-pressed-fg, red) }")).toEqual([]);
  });

  it("reports primitives set in other layers and media queries", () => {
    expect(rules("@layer app { @media (width > 1px) { .a { --bd-radius-sm: 0 } } }")).toEqual([
      "variable/primitive",
    ]);
  });
});

describe("lintCss !important", () => {
  it("warns about !important in rules that target a component", () => {
    const findings = lintCss(".page .bd-button { color: red !important }");
    expect(at(findings)).toEqual(["css/important 1:31"]);
    expect(findings[0]?.level).toBe("warning");
    expect(rules(".bd-button { & span { color: red ! important } }")).toEqual(["css/important"]);
  });

  it("leaves !important elsewhere alone", () => {
    expect(lintCss(".app { color: red !important; content: '!important' }")).toEqual([]);
  });
});

describe("lintCss input", () => {
  it("survives broken stylesheets", () => {
    for (const css of ["{", "}", ".a {", ".a { color: ", '"', "/*", "@layer", ".bd-x[data-bd-"]) {
      expect(() => lintCss(css), css).not.toThrow();
    }
  });
});

describe("lintCss negations", () => {
  it("does not read a component in :not() as the element the attribute is on", () => {
    expect(rules('[data-bd-size="sm"]:not(.bd-heading, .bd-text) { color: red }')).toEqual([]);
    expect(rules('.bd-heading[data-bd-size="sm"] { color: red }')).toEqual([
      "option/unknown-value",
    ]);
  });

  it("checks partOf components and default-true boolean options", () => {
    expect(lintCss('.bd-menu__item[data-bd-tone="danger"] { color: red }')).toEqual([]);
    expect(lintCss('.bd-dialog[data-bd-modal="false"] { position: fixed }')).toEqual([]);
    expect(rules('.bd-button[data-bd-loading="false"] { opacity: 1 }')).toEqual([
      "option/boolean-value",
    ]);
  });
});
