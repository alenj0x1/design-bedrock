import { DOCUMENT_LIMITS } from "./document.ts";
import type { ComponentSpec, OptionSpec } from "./types.ts";

export const DOCUMENT_SCHEMA_ID = "https://designbedrock.alenj.dev/schemas/document.v1.schema.json";

type Schema = Record<string, unknown>;

/** Code points `parseDocument` refuses in text: controls, bidi controls and the byte order mark. */
const UNSAFE: readonly (readonly [number, number])[] = [
  [0x00, 0x1f],
  [0x7f, 0x9f],
  [0x061c, 0x061c],
  [0x200e, 0x200f],
  [0x202a, 0x202e],
  [0x2066, 0x2069],
  [0xfeff, 0xfeff],
];

/** Written as `\uXXXX` text, so the schema file holds no invisible character. */
function escaped(code: number): string {
  return `\\u${code.toString(16).padStart(4, "0")}`;
}

/** A pattern for text without unsafe code points; with `lines`, new lines are allowed. */
function textPattern(lines: boolean): string {
  const ranges = UNSAFE.flatMap(([from, to]): (readonly [number, number])[] =>
    lines && from <= 0x0a && 0x0a <= to
      ? [
          [from, 0x09],
          [0x0b, to],
        ]
      : [[from, to]],
  );
  const set = ranges
    .map(([from, to]) => (from === to ? escaped(from) : `${escaped(from)}-${escaped(to)}`))
    .join("");
  return `^[^${set}]+$`;
}

/** Each letter of a scheme in both cases, since a JSON Schema pattern has no flags. */
function anyCase(word: string): string {
  return [...word].map((c) => `[${c.toUpperCase()}${c}]`).join("");
}

const URL_PATTERN = `^(${anyCase("http")}${anyCase("s")}?:|${anyCase("mailto")}:|/|\\./|\\.\\./|#|\\?)`;
const ID_PATTERN = "[A-Za-z][A-Za-z0-9_-]{0,63}";
const ID_LISTS = new Set(["aria-labelledby", "aria-describedby", "aria-controls"]);
const IDS = new Set(["id", "commandfor", "popovertarget", "form"]);
const URLS = new Set(["href", "action"]);

const ref = (name: string): Schema => ({ $ref: `#/$defs/${name}` });

function text(max: number, lines: boolean): Schema {
  return { type: "string", allOf: [ref(lines ? "text" : "line")], maxLength: max };
}

function optionSchema(option: OptionSpec): Schema {
  const schema: Schema = { description: option.description };
  switch (option.type) {
    case "enum":
      schema.enum = [...(option.values ?? [])];
      break;
    case "boolean":
      schema.type = "boolean";
      break;
    case "number":
      schema.type = "number";
      if (option.min !== undefined) schema.minimum = option.min;
      if (option.max !== undefined) schema.maximum = option.max;
      if (option.step !== undefined) schema.multipleOf = option.step;
      break;
    case "url":
      Object.assign(schema, text(option.maxLength ?? DOCUMENT_LIMITS.attribute, false));
      schema.allOf = [ref("line"), ref("url")];
      break;
    case "string":
      Object.assign(schema, text(option.maxLength ?? DOCUMENT_LIMITS.text, true));
      break;
  }
  if (option.default !== null) schema.default = option.default;
  // null means "no value", which only options without a default accept.
  return option.default === null ? { anyOf: [schema, { type: "null" }] } : schema;
}

function passthroughSchema(key: string): Schema {
  const schema = text(DOCUMENT_LIMITS.attribute, false);
  const all = schema.allOf as Schema[];
  if (IDS.has(key)) all.push({ pattern: `^${ID_PATTERN}$` });
  if (ID_LISTS.has(key)) all.push({ pattern: `^${ID_PATTERN}( ${ID_PATTERN})*$` });
  if (URLS.has(key)) all.push(ref("url"));
  return schema;
}

/** The rules between options: required ones, and options that need another option's value. */
function optionRules(spec: ComponentSpec): Schema[] {
  const rules: Schema[] = [];
  for (const [key, option] of Object.entries(spec.options)) {
    if (option.required) {
      rules.push({ required: [key], properties: { [key]: { not: { type: "null" } } } });
    }
    for (const [other, value] of Object.entries(option.requires ?? {})) {
      // As in parseDocument, a missing or null option counts as its default.
      const fallsBack = spec.options[other]?.default === value;
      rules.push({
        if: { required: [key], properties: { [key]: { not: { type: "null" } } } },
        // biome-ignore lint/suspicious/noThenProperty: JSON Schema conditional keyword
        then: fallsBack
          ? { properties: { [other]: { enum: [value, null] } } }
          : { required: [other], properties: { [other]: { const: value } } },
      });
    }
  }
  return rules;
}

function childSchema(spec: ComponentSpec, names: readonly string[]): Schema {
  const allowed = spec.content.children;
  if (allowed.length === 0) return { type: "array", maxItems: 0 };
  const any = allowed.includes("component:*");
  const items: Schema[] = [];
  if (allowed.includes("text")) items.push(ref("text"));
  for (const name of names) {
    if (any || allowed.includes(`component:${name}`)) items.push(ref(`component-${name}`));
  }
  return { type: "array", items: items.length === 1 ? items[0] : { anyOf: items } };
}

function componentSchema(spec: ComponentSpec, names: readonly string[]): Schema {
  const properties: Record<string, Schema> = {};
  for (const key of spec.passthrough) properties[key] = passthroughSchema(key);
  for (const [key, option] of Object.entries(spec.options)) properties[key] = optionSchema(option);
  const props: Schema = { type: "object", properties, additionalProperties: false };
  const rules = optionRules(spec);
  if (rules.length > 0) props.allOf = rules;
  const required = Object.entries(spec.options).some(([, option]) => option.required);
  return {
    title: spec.title,
    description: spec.summary,
    type: "object",
    required: required ? ["component", "props"] : ["component"],
    additionalProperties: false,
    properties: {
      component: { const: spec.name },
      props,
      children: childSchema(spec, names),
    },
  };
}

/**
 * The JSON Schema of screen documents, generated from the specs. It accepts and rejects the same
 * documents as `parseDocument`, except the limits on nodes and depth, which a schema cannot count,
 * and lengths of text with characters outside the Basic Multilingual Plane, which a schema counts
 * in code points and `parseDocument` in UTF-16 units.
 */
export function documentSchema(specs: readonly ComponentSpec[]): Schema {
  const names = specs.map((spec) => spec.name);
  const defs: Record<string, Schema> = {
    text: {
      description: "Text without control or bidi characters; new lines are allowed.",
      type: "string",
      pattern: textPattern(true),
    },
    line: {
      description: "Text on one line, without control or bidi characters.",
      type: "string",
      pattern: textPattern(false),
    },
    url: {
      description: "An http, https or mailto URL, or a relative one.",
      type: "string",
      pattern: URL_PATTERN,
    },
    component: { anyOf: names.map((name) => ref(`component-${name}`)) },
  };
  for (const spec of specs) defs[`component-${spec.name}`] = componentSchema(spec, names);
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: DOCUMENT_SCHEMA_ID,
    title: "design-bedrock screen document, version 1",
    description: `A screen built from design-bedrock components. At most ${DOCUMENT_LIMITS.nodes} nodes and ${DOCUMENT_LIMITS.depth} levels. Validate it with parseDocument from @design-bedrock/specs before rendering it.`,
    type: "object",
    required: ["version", "root"],
    additionalProperties: false,
    properties: {
      $schema: {},
      version: { const: 1 },
      title: text(DOCUMENT_LIMITS.title, false),
      root: ref("component"),
    },
    $defs: defs,
  };
}
