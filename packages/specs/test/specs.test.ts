import { describe, expect, it } from "vitest";
import { DocumentError, getSpec, parseDocument, parseNode, SPECS } from "../src/index.ts";

const byName = new Map(SPECS.map((spec) => [spec.name, spec]));

describe.each(SPECS.map((spec) => [spec.name, spec] as const))("%s spec", (name, spec) => {
  it("is plain JSON data", () => {
    expect(JSON.parse(JSON.stringify(spec))).toEqual(spec);
  });

  it("has a kebab-case name and the current spec version", () => {
    expect(name).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
    expect(spec.specVersion).toBe(1);
    expect(getSpec(name)).toBe(spec);
  });

  it("gives every option a valid default", () => {
    for (const [key, option] of Object.entries(spec.options)) {
      expect(key, name).toMatch(/^[a-z][A-Za-z0-9]*$/);
      if (option.default === null) continue;
      if (option.type === "enum") expect(option.values, key).toContain(option.default);
      if (option.type === "boolean") expect(typeof option.default, key).toBe("boolean");
      if (option.type === "number") expect(typeof option.default, key).toBe("number");
      if (option.type === "string" || option.type === "url") {
        expect(typeof option.default, key).toBe("string");
      }
    }
  });

  it("only deprecates values an option has, and never its default", () => {
    for (const [key, option] of Object.entries(spec.options)) {
      expect(option.deprecated ?? "x", key).not.toBe("");
      for (const [value, instead] of Object.entries(option.deprecatedValues ?? {})) {
        expect(option.values, key).toContain(value);
        expect(option.default, key).not.toBe(value);
        expect(instead, `${key}=${value}`).not.toBe("");
      }
    }
  });

  it("points every option requirement at an option and one of its values", () => {
    for (const option of Object.values(spec.options)) {
      for (const [other, value] of Object.entries(option.requires ?? {})) {
        const target = spec.options[other];
        expect(target, other).toBeDefined();
        if (target?.type === "enum") expect(target.values).toContain(value);
      }
    }
  });

  // That each fallback and each global name in a pair is a token of that type is checked in
  // @design-bedrock/tokens, which reads these specs.
  it("names its tokens and its contrast pairs from its own tokens", () => {
    const names = spec.tokens.map((token) => token.name);
    expect(new Set(names).size).toBe(names.length);
    for (const token of spec.tokens) expect(token.name).toMatch(/^[a-z0-9]+([.-][a-z0-9]+)*$/);
    const colors = new Set(
      spec.tokens.filter((token) => token.type === "color").map((token) => `${name}.${token.name}`),
    );
    for (const pair of spec.contrast ?? []) {
      expect(pair.backgrounds.length).toBeGreaterThan(0);
      expect(pair.minimum).toBeGreaterThanOrEqual(3);
      expect(pair.minimum).toBeLessThanOrEqual(21);
      for (const path of [pair.foreground, ...pair.backgrounds]) {
        if (path.startsWith(`${name}.`)) expect(colors.has(path), path).toBe(true);
        else expect(path, path).toMatch(/^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/);
      }
    }
  });

  it("has examples with unique ids that are valid documents", () => {
    const ids = spec.examples.map((example) => example.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(spec.examples.length).toBeGreaterThan(0);
    for (const example of spec.examples) {
      expect(example.tree.component).toBe(name);
      expect(() => parseNode(example.tree, example.id, byName)).not.toThrow();
    }
  });

  it("names an existing component and one of its parts when it is part of another", () => {
    if (!spec.partOf) return;
    const parent = byName.get(spec.partOf.component);
    expect(parent, spec.partOf.component).toBeDefined();
    expect(parent?.anatomy.map((part) => part.part)).toContain(spec.partOf.part);
    const children = parent?.content.children ?? [];
    expect(children.includes(`component:${name}`) || children.includes("component:*")).toBe(true);
  });

  it("only allows children that are text or existing components", () => {
    for (const child of spec.content.children) {
      if (child === "text" || child === "component:*") continue;
      expect(byName.has(child.replace(/^component:/, "")), child).toBe(true);
    }
  });
});

describe("parseDocument", () => {
  const valid = {
    version: 1,
    title: "Sign in",
    root: { component: "button", props: { variant: "solid", tone: "accent" }, children: ["Go"] },
  };

  it("returns a clean copy of a valid document", () => {
    expect(parseDocument(valid, SPECS)).toEqual(valid);
  });

  const failures: [string, unknown, string][] = [
    ["not an object", [], ""],
    ["an unknown key", { ...valid, script: "x" }, ""],
    ["a wrong version", { ...valid, version: 2 }, "version"],
    ["an unknown component", { version: 1, root: { component: "marquee" } }, "root.component"],
    [
      "an unknown prop",
      { version: 1, root: { component: "button", props: { onclick: "alert(1)" } } },
      "root.props.onclick",
    ],
    [
      "an enum value outside the list",
      { version: 1, root: { component: "button", props: { variant: "huge" } } },
      "root.props.variant",
    ],
    [
      "a javascript: URL",
      {
        version: 1,
        root: { component: "button", props: { as: "a", href: "javascript:alert(1)" } },
      },
      "root.props.href",
    ],
    [
      "href without as a",
      { version: 1, root: { component: "button", props: { href: "/x" } } },
      "root.props.href",
    ],
    [
      "a child the component cannot hold",
      { version: 1, root: { component: "icon", props: { name: "x" }, children: ["hi"] } },
      "root.children[0]",
    ],
    ["a missing required option", { version: 1, root: { component: "icon" } }, "root.props.name"],
    [
      "bidi characters in text",
      { version: 1, root: { component: "button", children: ["a‮b"] } },
      "root.children[0]",
    ],
    [
      "an id with spaces",
      { version: 1, root: { component: "button", props: { id: "a b" } } },
      "root.props.id",
    ],
  ];

  it.each(failures)("refuses %s", (_, input, path) => {
    try {
      parseDocument(input, SPECS);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(DocumentError);
      expect((error as DocumentError).path).toBe(path);
    }
  });

  it("stops at the depth and node limits", () => {
    let deep: unknown = "x";
    for (let i = 0; i < 40; i++) deep = { component: "button", children: [deep] };
    expect(() => parseDocument({ version: 1, root: deep }, SPECS)).toThrow(/nests at most/);
    const wide = { component: "button", children: Array.from({ length: 2100 }, () => "x") };
    expect(() => parseDocument({ version: 1, root: wide }, SPECS)).toThrow(/at most 2000 nodes/);
  });

  it("escapes control and bidi characters in messages", () => {
    expect(() => parseDocument({ version: 1, root: { component: "a‮b" } }, SPECS)).toThrow(
      /a\\u202eb/,
    );
  });
});
