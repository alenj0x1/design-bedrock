import { readdirSync, readFileSync } from "node:fs";
import { type ComponentSpec, defineSpec, ICON_NAMES, SPECS } from "@design-bedrock/specs";
import { buildTheme, tokenCatalog } from "@design-bedrock/tokens";
import { renderTree, toHtml } from "@design-bedrock/vanilla";
import { describe, expect, it } from "vitest";
import {
  CHECKED_SPEC_RULES,
  type Finding,
  lintCss,
  lintDocument,
  lintHtml,
  lintJsx,
  NOT_CHECKABLE,
  PRIMITIVE_GROUPS,
  SCOPES,
} from "../src/index.ts";
import {
  knowledge,
  pascalCase,
  RUNTIME_ATTRIBUTES,
  SCOPE_VARIABLES,
  UTILITY_CLASSES,
} from "../src/knowledge.ts";

const packages = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, packages), "utf8");
const cssFiles = readdirSync(new URL("css/src/", packages)).filter((name) => name.endsWith(".css"));

describe("spec rules", () => {
  const declared = SPECS.flatMap((spec) => spec.lint.map((rule) => rule.id));

  it("checks every rule a spec declares, or says why it cannot", () => {
    for (const id of declared) {
      const checked = CHECKED_SPEC_RULES.includes(id);
      const reason = NOT_CHECKABLE[id];
      expect(checked || (reason !== undefined && reason.length > 20), id).toBe(true);
      expect(checked && reason !== undefined, `${id} is both checked and not checkable`).toBe(
        false,
      );
    }
  });

  it("implements no rule that no spec declares", () => {
    for (const id of [...CHECKED_SPEC_RULES, ...Object.keys(NOT_CHECKABLE)]) {
      expect(declared, id).toContain(id);
    }
  });
});

describe("what the components write", () => {
  const declared = new Set(SPECS.flatMap((spec) => spec.lint.map((rule) => rule.id)));

  it.each(
    SPECS.flatMap((spec) =>
      spec.examples.map((example) => [`${spec.name}/${example.id}`, example] as const),
    ),
  )("%s, as HTML and as a document, breaks no engine rule", (_, example) => {
    // Examples show one component alone, so the rules about where it sits or how many
    // choices a view holds may apply; the engine rules never should.
    const engine = (findings: Finding[]) => findings.filter((f) => !declared.has(f.rule));
    expect(engine(lintHtml(toHtml(renderTree(example.tree))))).toEqual([]);
    expect(engine(lintDocument({ version: 1, root: example.tree }))).toEqual([]);
  });

  it("every icon, as HTML, has no finding", () => {
    for (const name of ICON_NAMES) {
      expect(lintHtml(toHtml(renderTree({ component: "icon", props: { name } }))), name).toEqual(
        [],
      );
    }
  });

  it.each(cssFiles)("css/src/%s has no finding", (name) => {
    expect(lintCss(read(`css/src/${name}`))).toEqual([]);
  });

  it("tokens.css of a theme, scoped or not, has no finding", () => {
    expect(lintCss(buildTheme().css)).toEqual([]);
    expect(lintCss(buildTheme(undefined, { selector: ".brand" }).css)).toEqual([]);
  });

  it("tokens.css of a theme that sets component tokens and behavior has no finding", () => {
    const theme = {
      name: "Components",
      components: {
        button: { radius: { $value: "{radius.full}" }, "font-weight": { $value: 600 } },
      },
      modes: {
        dark: { components: { button: { "pressed-bg": { $value: "{palette.accent.800}" } } } },
      },
      behavior: { button: { focusableWhenDisabled: true } },
    };
    const { css } = buildTheme(theme);
    expect(css).toContain("--bd-button-radius");
    expect(lintCss(css)).toEqual([]);
    expect(lintCss(buildTheme(theme, { selector: ".brand" }).css)).toEqual([]);
  });

  it("knows every data-bd-* attribute the packages write", () => {
    const k = knowledge();
    const sources = [
      ...readdirSync(new URL("core/src/", packages), { recursive: true })
        .map(String)
        .filter((name) => name.endsWith(".ts"))
        .map((name) => read(`core/src/${name.replaceAll("\\", "/")}`)),
      ...cssFiles.map((name) => read(`css/src/${name}`)),
      read("tokens/src/css.ts"),
    ];
    for (const source of sources) {
      for (const match of source.matchAll(/data-bd-[a-z-]*[a-z]/g)) {
        expect(k.anyAttribute.has(match[0]), match[0]).toBe(true);
      }
    }
    expect(RUNTIME_ATTRIBUTES.every((name) => sources.some((s) => s.includes(name)))).toBe(true);
  });

  it("lists the scopes and their values as base.css and tokens.css write them", () => {
    const written = new Map<string, Set<string>>();
    for (const source of [read("css/src/base.css"), buildTheme().css]) {
      for (const match of source.matchAll(/\[(data-bd-[a-z-]+)="([^"]+)"\]/g)) {
        const values = written.get(match[1] as string) ?? new Set();
        values.add(match[2] as string);
        written.set(match[1] as string, values);
      }
    }
    expect(Object.fromEntries([...written].map(([name, values]) => [name, [...values]]))).toEqual(
      SCOPES,
    );
  });

  it("lists the utility classes and the variables base.css declares", () => {
    const utilities = read("css/src/utilities.css");
    expect([...utilities.matchAll(/\.(bd-[\w-]+)/g)].map((m) => m[1])).toEqual(UTILITY_CLASSES);
    const tokens = new Set(tokenCatalog(buildTheme().json).map((entry) => entry.css));
    const declared = [...read("css/src/base.css").matchAll(/(--bd-[\w-]+)\s*:/g)]
      .map((m) => m[1] as string)
      .filter((name) => !tokens.has(name));
    expect([...new Set(declared)]).toEqual(SCOPE_VARIABLES);
  });

  it("names each React component as @design-bedrock/react exports it", () => {
    const exported = new Set(
      [...read("react/src/index.ts").matchAll(/export \{([^}]*)\}/g)].flatMap((m) =>
        (m[1] as string).split(",").map((name) => name.trim()),
      ),
    );
    for (const spec of SPECS) expect(exported, spec.name).toContain(pascalCase(spec.name));
  });
});

describe("primitive tokens", () => {
  const catalog = tokenCatalog(buildTheme().json);
  const inGroup = (path: string) =>
    PRIMITIVE_GROUPS.some((group) => path === group || path.startsWith(`${group}.`));

  it("names groups that exist", () => {
    for (const group of PRIMITIVE_GROUPS) {
      expect(
        catalog.some((entry) => entry.path.startsWith(`${group}.`)),
        group,
      ).toBe(true);
    }
  });

  it("are the tokens without a description: every semantic token has one", () => {
    for (const entry of catalog) {
      if (!inGroup(entry.path)) expect(entry.description, entry.path).toBeTruthy();
      else if (!entry.path.startsWith("palette."))
        expect(entry.description, entry.path).toBe(undefined);
    }
  });
});

/** A component that does not exist yet, to show that the rules come from the specs alone. */
const stack = defineSpec({
  specVersion: 1,
  name: "stack-panel",
  title: "Stack panel",
  status: "experimental",
  since: "9.9.9",
  category: "structure",
  summary: "Test.",
  description: "Test.",
  references: [],
  implementation: { vanilla: "css", native: ["div"] },
  anatomy: [
    { part: "root", element: "div", description: "Root." },
    { part: "item", element: "div", description: "An item." },
  ],
  content: { children: ["component:*"] },
  options: {
    gap: {
      type: "enum",
      values: ["none", "small", "sm", "md"],
      default: "md",
      reflect: { attribute: "data-bd-gap" },
      deprecatedValues: { small: 'Use "sm".' },
      description: "Gap.",
    },
    dense: {
      type: "boolean",
      default: false,
      reflect: { attribute: "data-bd-dense" },
      deprecated: 'Use gap="sm".',
      description: "Dense.",
    },
  },
  passthrough: [],
  states: [],
  events: [],
  keyboard: [],
  aria: { role: "none", name: "None.", notes: [] },
  tokens: [{ name: "gap", type: "dimension", fallback: "space.2", description: "Gap." }],
  motion: { transitions: "None.", reducedMotion: "None." },
  examples: [],
  lint: [],
});
const old: ComponentSpec = { ...stack, name: "old-box", title: "Old box", status: "deprecated" };
const specs = [...SPECS, stack, old];
const options = { specs };
const ids = (findings: { rule: string }[]) => findings.map((f) => f.rule);

describe("a new spec", () => {
  it("brings its classes, parts, options and values to HTML", () => {
    expect(
      lintHtml(
        '<div class="bd-stack-panel" data-bd-gap="sm"><div class="bd-stack-panel__item">a</div></div>',
        options,
      ),
    ).toEqual([]);
    expect(ids(lintHtml('<div class="bd-stack-panel" data-bd-gap="lg"></div>', options))).toEqual([
      "option/unknown-value",
    ]);
    expect(ids(lintHtml('<div class="bd-stack-panel__itme"></div>', options))).toEqual([
      "class/unknown-part",
    ]);
    expect(ids(lintHtml('<div class="bd-stack-panel"></div>'))).toEqual(["class/unknown"]);
  });

  it("warns about deprecated options, values and components", () => {
    expect(
      ids(
        lintHtml('<div class="bd-stack-panel" data-bd-gap="small" data-bd-dense></div>', options),
      ),
    ).toEqual(["option/deprecated-value", "option/deprecated"]);
    const [value] = lintHtml('<div class="bd-stack-panel" data-bd-gap="small"></div>', options);
    expect(value?.message).toContain('Use "sm".');
    expect(ids(lintHtml('<div class="bd-old-box"></div>', options))).toEqual([
      "component/deprecated",
    ]);
    expect(ids(lintCss(".bd-stack-panel[data-bd-gap=small] {}", options))).toEqual([
      "option/deprecated-value",
    ]);
    expect(
      ids(
        lintJsx(
          'import { StackPanel, OldBox } from "@design-bedrock/react";\nconst a = <OldBox><StackPanel gap="small" dense /></OldBox>;',
          options,
        ),
      ),
    ).toEqual(["component/deprecated", "option/deprecated-value", "option/deprecated"]);
  });

  it("brings the contrast pairs of its component tokens to CSS", () => {
    const paired = {
      ...stack,
      name: "tag-chip",
      contrast: [{ foreground: "tag-chip.gap", backgrounds: ["color.bg.canvas"], minimum: 3 }],
    };
    const withPair = { specs: [...SPECS, paired] };
    expect(ids(lintCss(".a { --bd-tag-chip-gap: 0 }", withPair))).toEqual([
      "variable/component-contrast",
    ]);
    expect(lintCss(".a { --bd-stack-panel-gap: 0 }", options)).toEqual([]);
  });

  it("finds a contrast pair for every component token a spec pairs", () => {
    const k = knowledge();
    for (const spec of SPECS) {
      for (const pair of spec.contrast ?? []) {
        for (const path of [pair.foreground, ...pair.backgrounds]) {
          if (!path.startsWith(`${spec.name}.`)) continue;
          const variable = `--bd-${path.replaceAll(".", "-")}`;
          expect(k.contrastPairs.has(variable), variable).toBe(true);
        }
      }
    }
    expect([...k.contrastPairs.keys()]).toContain("--bd-button-pressed-fg");
  });

  it("brings its component tokens to CSS", () => {
    expect(lintCss(".a { --bd-stack-panel-gap: 0 }", options)).toEqual([]);
    expect(ids(lintCss(".a { --bd-stack-panel-gap: 0 }"))).toEqual(["variable/unknown"]);
  });

  it("checks documents with it, and spec rules across a whole view", () => {
    const button = (tone: string) => ({
      component: "button",
      props: { variant: "solid", tone },
      children: ["Go"],
    });
    const findings = lintDocument(
      {
        version: 1,
        root: {
          component: "stack-panel",
          props: { gap: "small" },
          children: [button("accent"), button("danger"), button("accent")],
        },
      },
      options,
    );
    expect(findings.map((f) => `${f.rule} ${f.path}`)).toEqual([
      "option/deprecated-value root.props.gap",
      "button/one-main-action root.children[2]",
    ]);
  });
});
