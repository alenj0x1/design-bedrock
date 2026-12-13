import type { ComponentNode, ComponentSpec, DocumentNode, OptionSpec } from "./types.ts";

/** A screen document: a tree of components, written by the Studio's composer or by an agent. */
export interface ScreenDocument {
  version: 1;
  title?: string;
  root: ComponentNode;
}

/** Hard limits for untrusted documents, such as one that came in a shared link. */
export const DOCUMENT_LIMITS = {
  nodes: 2000,
  depth: 32,
  text: 2000,
  attribute: 500,
  title: 120,
} as const;

/** An invalid document. `path` names the node, such as `root.children[2].props.variant`. */
export class DocumentError extends Error {
  readonly path: string;
  constructor(path: string, message: string) {
    super(path ? `${path}: ${message}` : message);
    this.name = "DocumentError";
    this.path = path;
  }
}

const DOCUMENT_KEYS = new Set(["$schema", "version", "title", "root"]);
const NODE_KEYS = new Set(["component", "props", "children"]);
const SAFE_URL = /^(https?:|mailto:|\/|\.\/|\.\.\/|#|\?)/i;
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const ID_LISTS = new Set(["aria-labelledby", "aria-describedby", "aria-controls"]);
const IDS = new Set(["id", "commandfor", "popovertarget", "form"]);

/** Reads and validates a document against the specs. Throws `DocumentError` naming the node. */
export function parseDocument(input: unknown, specs: readonly ComponentSpec[]): ScreenDocument {
  if (!isObject(input)) throw new DocumentError("", "a document must be a JSON object");
  for (const key of Object.keys(input)) {
    if (!DOCUMENT_KEYS.has(key)) {
      throw new DocumentError("", `${quoted(key)} is not a document property`);
    }
  }
  if (input.version !== 1) throw new DocumentError("version", "must be 1");
  const { title } = input;
  if (title !== undefined && !isText(title, DOCUMENT_LIMITS.title)) {
    throw new DocumentError("title", `must be text of at most ${DOCUMENT_LIMITS.title} characters`);
  }
  const byName = new Map(specs.map((spec) => [spec.name, spec]));
  const count = { nodes: 0 };
  const root = parseNode(input.root, "root", byName, 1, count);
  if (typeof root === "string") throw new DocumentError("root", "must be a component");
  return title === undefined ? { version: 1, root } : { version: 1, title, root };
}

/** Validates one node; the same checks as inside a document. */
export function parseNode(
  input: unknown,
  path: string,
  specs: ReadonlyMap<string, ComponentSpec>,
  depth = 1,
  count = { nodes: 0 },
): DocumentNode {
  count.nodes += 1;
  if (count.nodes > DOCUMENT_LIMITS.nodes) {
    throw new DocumentError(path, `a document holds at most ${DOCUMENT_LIMITS.nodes} nodes`);
  }
  if (depth > DOCUMENT_LIMITS.depth) {
    throw new DocumentError(path, `a document nests at most ${DOCUMENT_LIMITS.depth} levels`);
  }
  if (typeof input === "string") {
    if (!isText(input, DOCUMENT_LIMITS.text, true)) {
      throw new DocumentError(
        path,
        `text must have at most ${DOCUMENT_LIMITS.text} characters and no control characters`,
      );
    }
    return input;
  }
  if (!isObject(input)) throw new DocumentError(path, "must be text or a component object");
  for (const key of Object.keys(input)) {
    if (!NODE_KEYS.has(key)) throw new DocumentError(path, `${quoted(key)} is not a node property`);
  }
  const name = input.component;
  const spec = typeof name === "string" ? specs.get(name) : undefined;
  if (!spec) {
    throw new DocumentError(
      `${path}.component`,
      `${quoted(name)} is not a component (${[...specs.keys()].join(", ")})`,
    );
  }
  const props = parseProps(input.props, `${path}.props`, spec);
  const children: DocumentNode[] = [];
  if (input.children !== undefined) {
    if (!Array.isArray(input.children)) {
      throw new DocumentError(`${path}.children`, "must be a list");
    }
    input.children.forEach((child, i) => {
      const childPath = `${path}.children[${i}]`;
      const node = parseNode(child, childPath, specs, depth + 1, count);
      if (!allowsChild(spec, node)) {
        const what = typeof node === "string" ? "text" : quoted(node.component);
        const allowed = spec.content.children.join(", ") || "nothing";
        throw new DocumentError(
          childPath,
          `${spec.name} cannot hold ${what} (it holds ${allowed})`,
        );
      }
      children.push(node);
    });
  }
  const node: ComponentNode = { component: spec.name };
  return {
    ...node,
    ...(Object.keys(props).length > 0 ? { props } : {}),
    ...(children.length > 0 ? { children } : {}),
  };
}

function allowsChild(spec: ComponentSpec, node: DocumentNode): boolean {
  const allowed = spec.content.children;
  if (typeof node === "string") return allowed.includes("text");
  return allowed.includes("component:*") || allowed.includes(`component:${node.component}`);
}

type PropValue = string | number | boolean | null;

function parseProps(input: unknown, path: string, spec: ComponentSpec): Record<string, PropValue> {
  const props: Record<string, PropValue> = {};
  if (input !== undefined) {
    if (!isObject(input)) throw new DocumentError(path, "must be an object");
    for (const [key, value] of Object.entries(input)) {
      const option = spec.options[key];
      if (option) props[key] = parseOption(value, `${path}.${key}`, option);
      else if (spec.passthrough.includes(key)) {
        props[key] = parsePassthrough(value, `${path}.${key}`, key);
      } else {
        throw new DocumentError(`${path}.${key}`, `is not an option of ${spec.name}`);
      }
    }
  }
  for (const [key, option] of Object.entries(spec.options)) {
    if (option.required && (props[key] === undefined || props[key] === null)) {
      throw new DocumentError(`${path}.${key}`, `is required by ${spec.name}`);
    }
    if (props[key] === undefined || props[key] === null || !option.requires) continue;
    for (const [other, value] of Object.entries(option.requires)) {
      const current = props[other] ?? spec.options[other]?.default;
      if (current !== value) {
        throw new DocumentError(`${path}.${key}`, `only applies when ${other} is ${quoted(value)}`);
      }
    }
  }
  return props;
}

function parseOption(value: unknown, path: string, option: OptionSpec): PropValue {
  if (value === null) {
    if (option.default === null) return null;
    throw new DocumentError(path, "cannot be null");
  }
  switch (option.type) {
    case "enum":
      if (typeof value !== "string" || !option.values?.includes(value)) {
        throw new DocumentError(path, `must be one of ${option.values?.join(", ")}`);
      }
      return value;
    case "boolean":
      if (typeof value !== "boolean") throw new DocumentError(path, "must be true or false");
      return value;
    case "number": {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new DocumentError(path, "must be a number");
      }
      if (
        (option.min !== undefined && value < option.min) ||
        (option.max !== undefined && value > option.max)
      ) {
        throw new DocumentError(path, `must be between ${option.min} and ${option.max}`);
      }
      if (option.step !== undefined && !Number.isInteger(value / option.step)) {
        throw new DocumentError(path, `must be a multiple of ${option.step}`);
      }
      return value;
    }
    case "url":
      if (!isText(value, option.maxLength ?? DOCUMENT_LIMITS.attribute) || !SAFE_URL.test(value)) {
        throw new DocumentError(path, "must be an http, https or mailto URL, or a relative one");
      }
      return value;
    case "string":
      if (!isText(value, option.maxLength ?? DOCUMENT_LIMITS.text, true)) {
        throw new DocumentError(path, "must be text without control characters");
      }
      return value;
  }
}

function parsePassthrough(value: unknown, path: string, key: string): string {
  if (!isText(value, DOCUMENT_LIMITS.attribute)) {
    throw new DocumentError(path, "must be text without control characters");
  }
  if (IDS.has(key) && !ID.test(value)) {
    throw new DocumentError(path, "must be an id: a letter, then letters, digits, - or _");
  }
  if (ID_LISTS.has(key) && !value.split(" ").every((id) => ID.test(id))) {
    throw new DocumentError(path, "must be ids separated by single spaces");
  }
  if ((key === "href" || key === "action") && !SAFE_URL.test(value)) {
    throw new DocumentError(path, "must be an http, https or mailto URL, or a relative one");
  }
  return value;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Text without control or bidi characters (new lines allowed in content text). */
function isText(value: unknown, max: number, lines = false): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > max) return false;
  for (const char of value) {
    const code = char.codePointAt(0) as number;
    if (lines && code === 0x0a) continue;
    if (isUnsafe(code)) return false;
  }
  return true;
}

function isUnsafe(code: number): boolean {
  return (
    code < 0x20 ||
    (code >= 0x7f && code <= 0x9f) ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069) ||
    code === 0x200e ||
    code === 0x200f ||
    code === 0x061c ||
    code === 0xfeff
  );
}

/** JSON text with control and bidi characters as \uXXXX, safe in a plain-text message. */
export function quoted(value: unknown): string {
  let text: string;
  try {
    text = JSON.stringify(value) ?? String(value);
  } catch {
    text = String(value);
  }
  if (text.length > 80) text = `${text.slice(0, 77)}…`;
  let out = "";
  for (const char of text) {
    const code = char.codePointAt(0) as number;
    out += isUnsafe(code) ? `\\u${code.toString(16).padStart(4, "0")}` : char;
  }
  return out;
}
