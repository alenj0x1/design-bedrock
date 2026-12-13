import type { ComponentSpec } from "@design-bedrock/specs";
import { checkVariable } from "./css.ts";
import {
  type Content,
  checkAttribute,
  checkClass,
  checkProp,
  checkRole,
  classOwner,
  DYNAMIC,
  type Instance,
  instanceFromAttributes,
  type Value,
} from "./elements.ts";
import { hasText } from "./html.ts";
import { type Knowledge, knowledge } from "./knowledge.ts";
import type { LintOptions } from "./options.ts";
import { type Finding, Reporter, tooLarge } from "./rules.ts";
import { runSpecRules } from "./spec-rules.ts";

/** A piece of string in code; `open*` when an interpolation touches that end of a template. */
interface Piece {
  text: string;
  offset: number;
  openStart: boolean;
  openEnd: boolean;
}

type JsxValue =
  | { kind: "none" }
  | { kind: "string"; text: string; offset: number }
  | {
      kind: "expression";
      offset: number;
      literal?: string | number | boolean;
      pieces: Piece[];
    };

interface JsxAttribute {
  name: string;
  offset: number;
  value: JsxValue;
}

interface JsxElement {
  kind: "element";
  /** Empty for a fragment. */
  name: string;
  offset: number;
  attributes: JsxAttribute[];
  /** Has a `{...spread}`, so attributes the scanner cannot see. */
  spread: boolean;
  children: JsxChild[];
  /** For an element inside an expression: the element whose attribute or child it is in. */
  container?: JsxElement;
}

type JsxChild =
  | JsxElement
  | { kind: "text"; text: string }
  | { kind: "expression"; empty: boolean };

interface Parsed {
  node: JsxElement;
  end: number;
  /** Elements inside expressions of this element, linted on their own. */
  nested: JsxElement[];
}

const MAX_DEPTH = 200;
const NAME = /[A-Za-z_$][\w$-]*(?:[.:][A-Za-z_$][\w$-]*)*/y;
const ATTRIBUTE = /[A-Za-z_$][\w$-]*(?::[\w$-]+)?/y;
const WORD = /[A-Za-z_$][\w$]*/y;
const NUMBER = /[0-9][\w.]*/y;
/** After these words an expression starts, so `<` opens an element. */
const BEFORE_VALUE = new Set([
  "return",
  "yield",
  "await",
  "case",
  "default",
  "else",
  "do",
  "in",
  "of",
  "typeof",
  "void",
  "delete",
  "new",
  "throw",
  "instanceof",
]);

/**
 * A light JSX scanner: it skips strings, comments, template literals and regular expressions,
 * and reads an element wherever an expression can start. It is not a TypeScript parser: a `<`
 * that does not lead to a well-formed element is taken as an operator, and the scan goes on.
 */
class JsxScanner {
  readonly #s: string;
  #steps = 0;
  readonly #limit: number;
  readonly roots: JsxElement[] = [];

  constructor(source: string) {
    this.#s = source;
    this.#limit = 40 * source.length + 10_000;
  }

  run(): void {
    this.scan(0, false, this.roots, 0);
  }

  /** Scans code; with `untilBrace`, up to the brace that closes it, and returns the index after. */
  scan(from: number, untilBrace: boolean, out: JsxElement[], depth: number): number {
    const s = this.#s;
    let i = from;
    let braces = 0;
    let expectValue = true;
    while (i < s.length) {
      this.#steps++;
      const c = s[i] as string;
      if (c === " " || c === "\t" || c === "\n" || c === "\r") {
        i++;
      } else if (c === "/" && s[i + 1] === "/") {
        const end = s.indexOf("\n", i);
        i = end === -1 ? s.length : end + 1;
      } else if (c === "/" && s[i + 1] === "*") {
        const end = s.indexOf("*/", i + 2);
        i = end === -1 ? s.length : end + 2;
      } else if (c === '"' || c === "'") {
        i = this.string(i).end;
        expectValue = false;
      } else if (c === "`") {
        i = this.template(i, out, depth).end;
        expectValue = false;
      } else if (c === "/") {
        i = expectValue ? this.#regex(i) : i + 1;
        expectValue = !expectValue;
      } else if (c === "{") {
        braces++;
        i++;
        expectValue = true;
      } else if (c === "}") {
        i++;
        if (braces === 0) {
          if (untilBrace) return i;
        } else braces--;
        expectValue = true;
      } else if (c === "<" && expectValue) {
        const parsed = this.element(i, depth + 1);
        if (parsed) {
          out.push(parsed.node, ...parsed.nested);
          i = parsed.end;
          expectValue = false;
        } else i++;
      } else if (/[A-Za-z_$]/.test(c)) {
        WORD.lastIndex = i;
        const word = (WORD.exec(s) as RegExpExecArray)[0];
        i += word.length;
        expectValue = BEFORE_VALUE.has(word);
      } else if (/[0-9]/.test(c)) {
        NUMBER.lastIndex = i;
        i += (NUMBER.exec(s) as RegExpExecArray)[0].length;
        expectValue = false;
      } else {
        expectValue = c !== ")" && c !== "]";
        i++;
      }
    }
    return i;
  }

  string(i: number): { end: number; piece: Piece } {
    const s = this.#s;
    const quote = s[i];
    let j = i + 1;
    while (j < s.length && s[j] !== quote && s[j] !== "\n") j += s[j] === "\\" ? 2 : 1;
    const piece = { text: s.slice(i + 1, j), offset: i + 1, openStart: false, openEnd: false };
    return { end: Math.min(j + 1, s.length), piece };
  }

  template(i: number, out: JsxElement[], depth: number): { end: number; pieces: Piece[] } {
    const s = this.#s;
    const pieces: Piece[] = [];
    let start = i + 1;
    let openStart = false;
    let j = i + 1;
    while (j < s.length) {
      if (s[j] === "\\") j += 2;
      else if (s[j] === "`") {
        pieces.push({ text: s.slice(start, j), offset: start, openStart, openEnd: false });
        return { end: j + 1, pieces };
      } else if (s[j] === "$" && s[j + 1] === "{") {
        pieces.push({ text: s.slice(start, j), offset: start, openStart, openEnd: true });
        j = depth > MAX_DEPTH ? this.#skipBraces(j + 2) : this.scan(j + 2, true, out, depth + 1);
        start = j;
        openStart = true;
      } else j++;
    }
    return { end: s.length, pieces };
  }

  #skipBraces(from: number): number {
    let depth = 0;
    for (let i = from; i < this.#s.length; i++) {
      if (this.#s[i] === "{") depth++;
      else if (this.#s[i] === "}" && depth-- === 0) return i + 1;
    }
    return this.#s.length;
  }

  #regex(i: number): number {
    const s = this.#s;
    let inClass = false;
    let j = i + 1;
    while (j < s.length) {
      const c = s[j];
      if (c === "\\") j += 2;
      else if (c === "\n") return i + 1;
      else if (inClass) {
        if (c === "]") inClass = false;
        j++;
      } else if (c === "[") {
        inClass = true;
        j++;
      } else if (c === "/") {
        j++;
        while (j < s.length && /[a-z]/i.test(s[j] as string)) j++;
        return j;
      } else j++;
    }
    return i + 1;
  }

  /** White space and comments inside a tag. */
  #space(from: number): number {
    const s = this.#s;
    let i = from;
    while (i < s.length) {
      if (/\s/.test(s[i] as string)) i++;
      else if (s.startsWith("//", i)) {
        const end = s.indexOf("\n", i);
        i = end === -1 ? s.length : end + 1;
      } else if (s.startsWith("/*", i)) {
        const end = s.indexOf("*/", i + 2);
        i = end === -1 ? s.length : end + 2;
      } else break;
    }
    return i;
  }

  /** Reads an element at `<`, or returns null when the text there is not one. */
  element(i: number, depth: number): Parsed | null {
    if (depth > MAX_DEPTH || this.#steps > this.#limit) return null;
    const s = this.#s;
    const nested: JsxElement[] = [];
    let j = i + 1;
    let name = "";
    if (s[j] !== ">") {
      NAME.lastIndex = j;
      const match = NAME.exec(s);
      if (!match) return null;
      name = match[0];
      j = NAME.lastIndex;
    }
    const node: JsxElement = {
      kind: "element",
      name,
      offset: i,
      attributes: [],
      spread: false,
      children: [],
    };
    for (;;) {
      j = this.#space(j);
      if (j >= s.length) return null;
      if (s.startsWith("/>", j)) return this.#parsed(node, j + 2, nested);
      if (s[j] === ">") {
        j++;
        break;
      }
      if (s[j] === "{") {
        node.spread = true;
        j = this.scan(j + 1, true, nested, depth);
        continue;
      }
      if (name === "") return null;
      ATTRIBUTE.lastIndex = j;
      const match = ATTRIBUTE.exec(s);
      if (!match) return null;
      const attribute: JsxAttribute = { name: match[0], offset: j, value: { kind: "none" } };
      j = this.#space(ATTRIBUTE.lastIndex);
      if (s[j] === "=") {
        j = this.#space(j + 1);
        const quote = s[j];
        if (quote === '"' || quote === "'") {
          const end = s.indexOf(quote, j + 1);
          if (end === -1) return null;
          attribute.value = { kind: "string", text: s.slice(j + 1, end), offset: j + 1 };
          j = end + 1;
        } else if (quote === "{") {
          const end = this.scan(j + 1, true, nested, depth);
          if (s[end - 1] !== "}") return null;
          attribute.value = this.#expression(j + 1, end - 1);
          j = end;
        } else if (quote === "<") {
          const parsed = this.element(j, depth + 1);
          if (!parsed) return null;
          nested.push(parsed.node, ...parsed.nested);
          attribute.value = { kind: "expression", offset: j, pieces: [] };
          j = parsed.end;
        } else return null;
      }
      node.attributes.push(attribute);
    }
    let textStart = j;
    while (j < s.length) {
      this.#steps++;
      if (this.#steps > this.#limit) return null;
      const c = s[j];
      if (c !== "<" && c !== "{") {
        j++;
        continue;
      }
      if (j > textStart) node.children.push({ kind: "text", text: s.slice(textStart, j) });
      if (c === "{") {
        const end = this.scan(j + 1, true, nested, depth);
        if (s[end - 1] !== "}") return null;
        node.children.push({ kind: "expression", empty: this.#empty(j + 1, end - 1) });
        j = end;
      } else if (s[j + 1] === "/") {
        let k = this.#space(j + 2);
        let close = "";
        if (s[k] !== ">") {
          NAME.lastIndex = k;
          const match = NAME.exec(s);
          if (!match) return null;
          close = match[0];
          k = NAME.lastIndex;
        }
        k = this.#space(k);
        if (close !== name || s[k] !== ">") return null;
        return this.#parsed(node, k + 1, nested);
      } else {
        const child = this.element(j, depth + 1);
        if (!child) return null;
        node.children.push(child.node);
        nested.push(...child.nested);
        j = child.end;
      }
      textStart = j;
    }
    return null;
  }

  #parsed(node: JsxElement, end: number, nested: JsxElement[]): Parsed {
    for (const element of nested) element.container ??= node;
    return { node, end, nested };
  }

  /** Only comments and white space. */
  #empty(from: number, to: number): boolean {
    return (
      this.#s
        .slice(from, to)
        .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")
        .trim() === ""
    );
  }

  #expression(from: number, to: number): JsxValue {
    const s = this.#s;
    const text = s.slice(from, to).trim();
    const pieces: Piece[] = [];
    let i = from;
    while (i < to) {
      const c = s[i];
      if (c === "/" && (s[i + 1] === "/" || s[i + 1] === "*")) {
        const end = s[i + 1] === "/" ? s.indexOf("\n", i) : s.indexOf("*/", i + 2) + 1;
        i = end <= 0 ? to : end + 1;
      } else if (c === '"' || c === "'") {
        const { end, piece } = this.string(i);
        pieces.push(piece);
        i = end;
      } else if (c === "`") {
        const result = this.template(i, [], MAX_DEPTH + 1);
        pieces.push(...result.pieces);
        i = result.end;
      } else i++;
    }
    const value: JsxValue = { kind: "expression", offset: from, pieces };
    const quoted = /^(["'`])([^"'`\\$]*)\1$/.exec(text);
    if (quoted) value.literal = quoted[2] as string;
    else if (text === "true" || text === "false") value.literal = text === "true";
    else if (/^-?\d+(\.\d+)?$/.test(text)) value.literal = Number(text);
    return value;
  }
}

/** Local names of the components imported from @design-bedrock/react, and namespace imports. */
function reactImports(source: string, k: Knowledge) {
  const names = new Map<string, ComponentSpec>();
  const namespaces = new Set<string>();
  const imports = /import\s+([^;'"]*?)\s*from\s*["']@design-bedrock\/react["']/g;
  for (const match of source.matchAll(imports)) {
    const clause = (match[1] as string).replace(/^type\s+/, "");
    const namespace = /\*\s*as\s+([A-Za-z_$][\w$]*)/.exec(clause);
    if (namespace) namespaces.add(namespace[1] as string);
    const braces = /\{([^}]*)\}/.exec(clause);
    for (const item of braces?.[1]?.split(",") ?? []) {
      const words = item.trim().split(/\s+as\s+/);
      const imported = words[0] as string;
      if (!imported || imported.startsWith("type ")) continue;
      const spec = k.byReactName.get(imported);
      if (spec) names.set(words[1] ?? imported, spec);
    }
  }
  return (name: string): ComponentSpec | undefined => {
    const direct = names.get(name);
    if (direct) return direct;
    const dot = name.indexOf(".");
    return dot > 0 && namespaces.has(name.slice(0, dot))
      ? k.byReactName.get(name.slice(dot + 1))
      : undefined;
  };
}

const intrinsic = (name: string) => /^[a-z]/.test(name);

function attributeValue(attribute: JsxAttribute, shorthand: Value): Value {
  const value = attribute.value;
  if (value.kind === "none") return shorthand;
  if (value.kind === "string") return value.text;
  return value.literal ?? DYNAMIC;
}

function valueOffset(attribute: JsxAttribute): number {
  const value = attribute.value;
  if (value.kind === "none") return attribute.offset;
  if (value.kind === "string") return value.offset;
  const literal = value.pieces.length === 1 && value.literal !== undefined ? value.pieces[0] : null;
  return literal ? literal.offset : value.offset;
}

/** Class names in a className value, with offsets. Names that touch an interpolation are left out. */
function classNames(value: JsxValue): Array<{ name: string; offset: number }> {
  const pieces: Piece[] =
    value.kind === "string"
      ? [{ text: value.text, offset: value.offset, openStart: false, openEnd: false }]
      : value.kind === "expression"
        ? value.pieces
        : [];
  const found: Array<{ name: string; offset: number }> = [];
  for (const piece of pieces) {
    const matches = [...piece.text.matchAll(/\S+/g)];
    matches.forEach((match, index) => {
      const at = match.index as number;
      if (piece.openStart && index === 0 && at === 0) return;
      if (
        piece.openEnd &&
        index === matches.length - 1 &&
        at + match[0].length === piece.text.length
      ) {
        return;
      }
      found.push({ name: match[0], offset: piece.offset + at });
    });
  }
  return found;
}

class JsxLinter {
  readonly #k: Knowledge;
  readonly #r: Reporter;
  readonly #component: (name: string) => ComponentSpec | undefined;
  readonly uses: Instance[] = [];

  constructor(source: string, k: Knowledge, r: Reporter) {
    this.#k = k;
    this.#r = r;
    this.#component = reactImports(source, k);
  }

  /** The component around the children of each element visited; undefined when unknown. */
  readonly #around = new Map<JsxElement, Instance | undefined>();

  /** Visits an element found in the code, and every element in it. */
  visitRoot(element: JsxElement): void {
    this.#visit(element, element.container ? this.#around.get(element.container) : undefined);
  }

  #visit(element: JsxElement, parent: Instance | undefined): void {
    const spec = this.#component(element.name);
    const uses = spec
      ? [this.#component_(spec, element)]
      : intrinsic(element.name)
        ? this.#intrinsic(element)
        : [];
    for (const use of uses) {
      use.parent = parent;
      parent?.children.push(use);
      this.uses.push(use);
    }
    const around = uses[0] ?? parent;
    this.#around.set(element, around);
    for (const child of element.children) if (child.kind === "element") this.#visit(child, around);
  }

  #component_(spec: ComponentSpec, element: JsxElement): Instance {
    if (spec.status === "deprecated") {
      this.#r.add(
        "component/deprecated",
        element.offset,
        `${spec.title} (<${element.name}>) is deprecated.`,
      );
    }
    const props = new Map<string, Value>();
    for (const attribute of element.attributes) {
      if (!spec.options[attribute.name] && !spec.passthrough.includes(attribute.name)) continue;
      const value = attributeValue(attribute, true);
      props.set(attribute.name, value);
      checkProp(spec, attribute.name, value, valueOffset(attribute), this.#r);
    }
    return {
      spec,
      source: "jsx",
      props,
      open: element.spread,
      content: this.#content(element.children),
      offset: element.offset,
      children: [],
    };
  }

  #intrinsic(element: JsxElement): Instance[] {
    const k = this.#k;
    const r = this.#r;
    const components: ComponentSpec[] = [];
    const owners: ComponentSpec[] = [];
    const attributes = new Map<string, Value>();
    for (const attribute of element.attributes) {
      const name = attribute.name === "className" ? "class" : attribute.name;
      if (attributes.has(name)) continue;
      const value = attributeValue(attribute, "");
      attributes.set(
        name,
        typeof value === "boolean" || typeof value === "number" ? String(value) : value,
      );
      if (name === "class") {
        for (const { name: token, offset } of classNames(attribute.value)) {
          checkClass(token, offset, k, r);
          const { root, owner } = classOwner(token, k);
          if (root && !components.includes(root)) components.push(root);
          if (owner && !owners.includes(owner)) owners.push(owner);
        }
      }
    }
    for (const attribute of element.attributes) {
      if (!attribute.name.startsWith("data-bd-")) continue;
      const value = attributes.get(attribute.name) as Value;
      checkAttribute(
        owners,
        {
          name: attribute.name,
          value: value === DYNAMIC ? DYNAMIC : String(value),
          offset: attribute.offset,
          valueOffset: valueOffset(attribute),
        },
        "element",
        k,
        r,
      );
    }
    checkRole(element.name, attributes.get("role"), element.offset, r);
    if (components.length === 0) return [];
    const content = this.#content(element.children);
    return components.map((spec) =>
      instanceFromAttributes(
        spec,
        element.name,
        attributes,
        element.spread,
        content,
        element.offset,
        "jsx",
      ),
    );
  }

  /** Whether the children give a name: text, a labelled element, or something unknown. */
  #content(children: readonly JsxChild[]): Content {
    const content: Content = { text: false, unknown: false, words: "" };
    const named = (value: Value | undefined) =>
      value === DYNAMIC || (typeof value === "string" && hasText(value));
    const walk = (list: readonly JsxChild[]) => {
      for (const child of list) {
        if (child.kind === "text") {
          if (hasText(child.text)) {
            content.text = true;
            content.words += ` ${child.text}`;
          }
        } else if (child.kind === "expression") {
          if (!child.empty) content.unknown = true;
        } else if (child.name === "") {
          walk(child.children);
        } else {
          const attribute = (name: string) => {
            const found = child.attributes.find((a) => a.name === name);
            return found ? attributeValue(found, "") : undefined;
          };
          const spec = this.#component(child.name);
          if (spec) {
            const labels = Object.entries(spec.options)
              .filter(([, option]) => {
                const reflect = option.reflect;
                return (
                  !!reflect && "attribute" in reflect && reflect.attribute.startsWith("aria-label")
                );
              })
              .map(([key]) => key);
            if ([...labels, "aria-label", "aria-labelledby"].some((key) => named(attribute(key)))) {
              content.text = true;
            } else if (child.spread) content.unknown = true;
            else if (spec.content.children.includes("text")) walk(child.children);
          } else if (intrinsic(child.name)) {
            const hiddenHere =
              attribute("aria-hidden") === true || attribute("aria-hidden") === "true";
            if (hiddenHere) continue;
            if (["aria-label", "aria-labelledby"].some((key) => named(attribute(key)))) {
              content.text = true;
            } else if (child.name === "img" && named(attribute("alt"))) content.text = true;
            else if (child.spread) content.unknown = true;
            walk(child.children);
          } else content.unknown = true;
        }
      }
    };
    walk(children);
    return content;
  }
}

/**
 * Lints JSX and TSX: className, data-bd-* and role on elements, the props of the components
 * imported from @design-bedrock/react, --bd-* variables in the code, and each spec's rules.
 */
export function lintJsx(source: string, options: LintOptions = {}): Finding[] {
  const r = new Reporter(source);
  if (tooLarge(source, r)) return r.done();
  const k = knowledge(options.specs);
  const scanner = new JsxScanner(source);
  scanner.run();
  const linter = new JsxLinter(source, k, r);
  for (const root of scanner.roots) linter.visitRoot(root);
  for (const match of source.matchAll(/var\(\s*(--_?bd-[\w-]+)/g)) {
    const name = match[1] as string;
    checkVariable(name, (match.index as number) + match[0].indexOf(name), false, k, r);
  }
  for (const match of source.matchAll(/["'](--_?bd-[\w-]+)["']\s*:/g)) {
    checkVariable(match[1] as string, (match.index as number) + 1, true, k, r);
  }
  runSpecRules(linter.uses, r);
  return r.done();
}
