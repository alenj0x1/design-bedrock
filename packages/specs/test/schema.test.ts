import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import {
  type ComponentNode,
  type ComponentSpec,
  DOCUMENT_SCHEMA_ID,
  DocumentError,
  documentSchema,
  type OptionSpec,
  parseDocument,
  SPECS,
} from "../src/index.ts";

const schema = documentSchema(SPECS);
const validate = new Ajv2020({ allErrors: true }).compile(schema);

/** Whether parseDocument accepts it. Any error but a DocumentError is a bug, so it is thrown. */
function parses(input: unknown): boolean {
  try {
    parseDocument(input, SPECS);
    return true;
  } catch (error) {
    if (error instanceof DocumentError) return false;
    throw error;
  }
}

const doc = (root: unknown, extra: Record<string, unknown> = {}) => ({
  version: 1,
  root,
  ...extra,
});

// Built from code points, so no invisible character sits in this file.
const char = (code: number) => String.fromCodePoint(code);
const UNSAFE = [0x00, 0x09, 0x0d, 0x1f, 0x7f, 0x85, 0x9f, 0x061c, 0x200e, 0x202e, 0x2066, 0xfeff];

/** Values of every kind, to try in each option and attribute. */
const VALUES: readonly unknown[] = [
  null,
  true,
  false,
  0,
  -1,
  0.5,
  100,
  1e9,
  "",
  "a",
  "two words",
  "line\nbreak",
  "x".repeat(81),
  "x".repeat(201),
  "x".repeat(501),
  "x".repeat(2001),
  "https://example.com",
  "HTTPS://EXAMPLE.COM",
  "mailto:a@example.com",
  "/path",
  "./here",
  "../up",
  "#top",
  "?q=1",
  "javascript:alert(1)",
  "data:text/html,x",
  "//example.com",
  "a1",
  "a b",
  "a  b",
  "1a",
  `a${"b".repeat(63)}`,
  `a${"b".repeat(64)}`,
  [],
  {},
  ...UNSAFE.map((code) => `a${char(code)}b`),
];

/** The smallest valid props of a spec: its required options and the base of its first example. */
function base(spec: ComponentSpec): ComponentNode {
  return spec.examples[0]?.tree ?? { component: spec.name };
}

function withProp(spec: ComponentSpec, key: string, value: unknown): ComponentNode {
  const node = base(spec);
  return { ...node, props: { ...node.props, [key]: value } as NonNullable<ComponentNode["props"]> };
}

function valuesFor(option: OptionSpec | undefined): readonly unknown[] {
  return [...VALUES, ...(option?.values ?? [])];
}

describe("document.v1.schema.json", () => {
  it("is generated from the specs", () => {
    const committed: unknown = JSON.parse(
      readFileSync(new URL("../schema/document.v1.schema.json", import.meta.url), "utf8"),
    );
    expect(
      isDeepStrictEqual(committed, schema),
      "schema/document.v1.schema.json is out of date: run pnpm -C packages/specs schema",
    ).toBe(true);
    expect(schema.$id).toBe(DOCUMENT_SCHEMA_ID);
  });

  it("holds no invisible character", () => {
    const text = readFileSync(
      new URL("../schema/document.v1.schema.json", import.meta.url),
      "utf8",
    );
    const unsafe = new Set(UNSAFE);
    for (const c of text) {
      const code = c.codePointAt(0) as number;
      expect(code === 0x0a || !unsafe.has(code), code.toString(16)).toBe(true);
    }
    // Written as escapes: a backslash, escaped once more by JSON.
    expect(text).toContain(String.raw`\\u202a-\\u202e`);
  });
});

describe("the schema and parseDocument", () => {
  const agree = (input: unknown, label: string) => {
    expect(validate(input), `${label}: ${JSON.stringify(input).slice(0, 160)}`).toBe(parses(input));
  };

  it("accept every example", () => {
    for (const spec of SPECS) {
      for (const example of spec.examples) {
        const input = doc(example.tree, { title: example.title });
        expect(validate(input), `${spec.name}/${example.id}`).toBe(true);
        expect(parses(input)).toBe(true);
      }
    }
  });

  it("agree on every value of every option and attribute", () => {
    let cases = 0;
    for (const spec of SPECS) {
      const keys = [
        ...Object.keys(spec.options),
        ...spec.passthrough,
        "unknown",
        "onclick",
        "style",
      ];
      for (const key of keys) {
        for (const value of valuesFor(spec.options[key])) {
          agree(doc(withProp(spec, key, value)), `${spec.name}.${key}`);
          cases++;
        }
      }
    }
    expect(cases).toBeGreaterThan(1000);
  }, 30_000);

  it("agree on options that need another option's value", () => {
    for (const spec of SPECS) {
      for (const [key, option] of Object.entries(spec.options)) {
        for (const [other] of Object.entries(option.requires ?? {})) {
          const node = base(spec);
          for (const value of valuesFor(option)) {
            for (const otherValue of [undefined, null, ...valuesFor(spec.options[other])]) {
              const props: Record<string, unknown> = { ...node.props, [key]: value };
              if (otherValue === undefined) delete props[other];
              else props[other] = otherValue;
              agree(doc({ ...node, props }), `${spec.name}.${key} with ${other}`);
            }
          }
        }
      }
    }
  }, 15_000);

  it("agree on required options", () => {
    for (const spec of SPECS) {
      for (const [key, option] of Object.entries(spec.options)) {
        if (!option.required) continue;
        const node = base(spec);
        const props: Record<string, unknown> = { ...node.props };
        delete props[key];
        agree(doc({ ...node, props }), `${spec.name} without ${key}`);
        agree(doc({ component: spec.name }), `${spec.name} without props`);
      }
    }
  });

  it("agree on children", () => {
    const children: unknown[] = [
      "text",
      "",
      `a${char(0x202e)}`,
      "two\nlines",
      1,
      null,
      {},
      { component: "nothing" },
      ...SPECS.map((spec) => base(spec)),
    ];
    for (const spec of SPECS) {
      const node = base(spec);
      for (const child of children) {
        agree(doc({ ...node, children: [child] }), `${spec.name} holding ${JSON.stringify(child)}`);
      }
      agree(doc({ ...node, children: [] }), `${spec.name} with no children`);
      agree(doc({ ...node, children: "text" }), `${spec.name} with text children`);
      agree(doc({ ...node, props: [] }), `${spec.name} with list props`);
      agree(doc({ ...node, extra: 1 }), `${spec.name} with an extra key`);
    }
  }, 20_000);

  it("agree on the document itself", () => {
    const root = base(SPECS[0] as ComponentSpec);
    for (const input of [
      null,
      [],
      "x",
      {},
      { root },
      { version: 2, root },
      { version: "1", root },
      doc("text"),
      doc(null),
      doc(root, { title: "" }),
      doc(root, { title: "x".repeat(120) }),
      doc(root, { title: "x".repeat(121) }),
      doc(root, { title: "two\nlines" }),
      doc(root, { title: 1 }),
      doc(root, { $schema: DOCUMENT_SCHEMA_ID }),
      doc(root, { extra: 1 }),
      doc({ component: "nothing" }),
    ]) {
      agree(input, "document");
    }
  });
});
