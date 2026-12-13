import { existsSync, readdirSync, readFileSync } from "node:fs";
import { SPECS } from "@design-bedrock/specs";
import { buildTheme, tokenCatalog } from "@design-bedrock/tokens";
import { describe, expect, it } from "vitest";

const ORDER = "@layer bedrock.tokens, bedrock.base, bedrock.components, bedrock.utilities;";
const src = new URL("../src/", import.meta.url);
const read = (name: string) => readFileSync(new URL(name, src), "utf8");

const globals = new Set(tokenCatalog(buildTheme().json).map((entry) => entry.css));
/** Variables that base.css declares for every component. */
const SCOPE_VARIABLES = new Set(["--bd-motion-scale"]);
const tokenVariable = (component: string, name: string) =>
  `--bd-${component}-${name.replaceAll(".", "-")}`;
const componentTokens = new Map(
  SPECS.flatMap((spec) =>
    spec.tokens.map((token) => [tokenVariable(spec.name, token.name), spec.name] as const),
  ),
);

interface Rule {
  prelude: string;
  /** The at-rules around it, outermost first. */
  context: string[];
  body: string;
}

/** A small CSS walker: enough to know which at-rules each style rule sits in. */
function rules(css: string): Rule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const found: Rule[] = [];
  const stack: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === ";" && stack.length === 0) start = i + 1;
    if (char === "{") {
      const prelude = text.slice(start, i).trim();
      if (prelude.startsWith("@")) {
        stack.push(prelude);
        start = i + 1;
        continue;
      }
      const end = text.indexOf("}", i);
      found.push({ prelude, context: [...stack], body: text.slice(i + 1, end) });
      i = end;
      start = i + 1;
    } else if (char === "}") {
      stack.pop();
      start = i + 1;
    }
  }
  return found;
}

const used = (css: string, pattern: RegExp) => new Set([...css.matchAll(pattern)].map((m) => m[1]));

describe("stylesheets", () => {
  const files = readdirSync(src).filter((name) => name.endsWith(".css"));

  it.each(files)("%s declares the layer order first and never uses !important", (name) => {
    const css = read(name);
    expect(css.startsWith(ORDER)).toBe(true);
    expect(css).not.toContain("!important");
  });

  it.each(files)(
    "%s keeps every rule inside a bedrock layer and hover in (hover: hover)",
    (name) => {
      for (const rule of rules(read(name))) {
        if (rule.context.some((at) => at.startsWith("@keyframes"))) continue;
        expect(rule.context[0], `${name}: ${rule.prelude}`).toMatch(/^@layer bedrock\.[a-z]+$/);
        if (/:hover/.test(rule.prelude)) {
          expect(rule.context.join(" "), `${name}: ${rule.prelude}`).toContain("(hover: hover)");
        }
      }
    },
  );

  it.each(files)("%s only names keyframes with the bd- prefix", (name) => {
    for (const match of read(name).matchAll(/@keyframes\s+([\w-]+)/g)) {
      expect(match[1]).toMatch(/^bd-/);
    }
  });

  it.each(files)("%s only reads variables that exist or that it declares", (name) => {
    const css = read(name);
    const declared = used(css, /(--[\w-]+)\s*:/g);
    for (const variable of used(css, /var\(\s*(--[\w-]+)/g)) {
      if (variable?.startsWith("--_bd-")) {
        expect(declared.has(variable), `${name} reads ${variable}`).toBe(true);
      } else {
        const known =
          globals.has(variable as string) ||
          componentTokens.has(variable as string) ||
          SCOPE_VARIABLES.has(variable as string);
        expect(known, `${name} reads ${variable}, which is not a token`).toBe(true);
      }
    }
    for (const variable of declared) {
      if (variable?.startsWith("--_bd-")) continue;
      const allowed =
        name === "base.css"
          ? globals.has(variable as string) || SCOPE_VARIABLES.has(variable as string)
          : componentTokens.has(variable as string);
      expect(allowed, `${name} declares ${variable}`).toBe(true);
    }
  });
});

describe.each(SPECS.map((spec) => [spec.name, spec] as const))("%s.css", (name, spec) => {
  // A component that is a part of another lives in that one's stylesheet, as .bd-<parent>__<part>.
  const owner = spec.partOf?.component ?? name;
  const file = `${owner}.css`;
  const rootClass = spec.partOf ? `bd-${owner}__${spec.partOf.part}` : `bd-${name}`;

  it("exists and styles its root class", () => {
    expect(existsSync(new URL(file, src))).toBe(true);
    expect(read(file)).toMatch(new RegExp(`\\.${rootClass}(?![\\w-])`));
  });

  it("styles every value of every option reflected to a data-bd attribute", () => {
    for (const [key, option] of Object.entries(spec.options)) {
      const reflect = option.reflect;
      if (
        !reflect ||
        !("attribute" in reflect) ||
        !reflect.attribute.startsWith("data-bd-") ||
        reflect.behavior
      ) {
        continue;
      }
      // The attribute lands on a nested component, such as the button that opens a menu.
      const css = read(`${reflect.component ?? owner}.css`) + read("base.css");
      if (option.type === "boolean") {
        // A boolean that is on by default writes "false" when turned off.
        const hook =
          option.default === true ? `[${reflect.attribute}="false"]` : `[${reflect.attribute}]`;
        expect(css, `${key}`).toContain(hook);
        continue;
      }
      for (const value of option.values ?? []) {
        if (value === option.default) continue;
        expect(css, `${key}=${value}`).toContain(`[${reflect.attribute}="${value}"]`);
      }
    }
  });

  it("hooks every state the spec exposes", () => {
    const css = read(file);
    for (const state of spec.states) {
      const { pseudo, aria, data, attribute } = state.expose;
      const hooks = [
        ...(pseudo ? [pseudo] : []),
        ...Object.entries(aria ?? {}).map(([k, v]) => `[${k}="${v}"]`),
        ...(data ? [`[${data}`] : []),
        ...(attribute ? [`[${attribute}`] : []),
      ];
      expect(
        hooks.some((hook) => css.includes(hook)),
        `${state.name}: one of ${hooks.join(" ")}`,
      ).toBe(true);
    }
  });

  it("uses every component token it declares, and declares every one it uses", () => {
    const css = read(file);
    const own = new Set(spec.tokens.map((token) => tokenVariable(name, token.name)));
    const read_ = used(css, /var\(\s*(--bd-[\w-]+)/g);
    for (const variable of own) expect(read_.has(variable), variable).toBe(true);
    for (const variable of read_) {
      const owner = componentTokens.get(variable as string);
      if (variable?.startsWith(`--bd-${name}-`) && (owner === undefined || owner === name)) {
        expect(own.has(variable), variable).toBe(true);
      }
    }
  });
});

describe("size scopes", () => {
  const CONTROL_SIZES = ["sm", "md", "lg"];
  /** Components whose size option sets their type, not the size of the controls inside. */
  const typographic = SPECS.filter((spec) => {
    const size = spec.options.size;
    return (
      size?.reflect !== null &&
      size?.reflect !== undefined &&
      "attribute" in size.reflect &&
      size.reflect.attribute === "data-bd-size" &&
      !(size.values ?? []).every((value) => CONTROL_SIZES.includes(value))
    );
  }).map((spec) => `.bd-${spec.name}`);

  it("finds the components that size their type", () => {
    expect(typographic).toEqual(expect.arrayContaining([".bd-heading", ".bd-text"]));
  });

  it("never redeclare the control tokens on heading or text", () => {
    const scopes = rules(read("base.css")).filter((rule) => /--bd-control-/.test(rule.body));
    expect(scopes.length).toBe(CONTROL_SIZES.length);
    for (const rule of scopes) {
      const excluded = /:not\(([^)]*)\)/
        .exec(rule.prelude)?.[1]
        ?.split(",")
        .map((s) => s.trim());
      for (const selector of typographic) {
        // A button inside .bd-text[data-bd-size="lg"] must keep the control size around it.
        expect(excluded, `${rule.prelude} must skip ${selector}`).toContain(selector);
      }
    }
  });
});
