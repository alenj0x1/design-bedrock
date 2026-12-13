import {
  type ComponentNode,
  type ComponentSpec,
  DocumentError,
  type DocumentNode,
  parseDocument,
} from "@design-bedrock/specs";
import { type Content, checkProp, type Instance, type Value } from "./elements.ts";
import { hasText } from "./html.ts";
import { knowledge } from "./knowledge.ts";
import type { LintOptions } from "./options.ts";
import { type Finding, Reporter, tooLarge } from "./rules.ts";
import { runSpecRules } from "./spec-rules.ts";
import { escapeUnsafe } from "./text.ts";

const MAX_NESTING = 256;
const MAX_POSITIONS = 100_000;

/**
 * Where each value of a JSON text starts, by the path parseDocument names it with, such as
 * `root.children[1].props.variant`. Iterative, and it stops at the first thing that is not JSON.
 */
export function jsonPositions(text: string): Map<string, number> {
  const positions = new Map<string, number>();
  const stack: Array<{ array: boolean; path: string; index: number; key: string }> = [];
  let i = 0;
  const space = () => {
    while (i < text.length && /\s/.test(text[i] as string)) i++;
  };
  const string = (): string => {
    const start = i;
    i++;
    while (i < text.length && text[i] !== '"') i += text[i] === "\\" ? 2 : 1;
    i++;
    try {
      return JSON.parse(text.slice(start, i)) as string;
    } catch {
      return "";
    }
  };
  const here = () => {
    const top = stack.at(-1);
    if (!top) return "";
    if (top.array) return `${top.path}[${top.index}]`;
    return top.path ? `${top.path}.${top.key}` : top.key;
  };
  let expect: "value" | "key" | "after" = "value";
  while (i < text.length && stack.length <= MAX_NESTING && positions.size < MAX_POSITIONS) {
    space();
    const c = text[i];
    if (c === undefined) break;
    const top = stack.at(-1);
    if (expect === "key") {
      if (c === "}") {
        stack.pop();
        i++;
        expect = "after";
        continue;
      }
      if (c !== '"' || !top) break;
      top.key = string();
      space();
      if (text[i] !== ":") break;
      i++;
      expect = "value";
    } else if (expect === "value") {
      if (c === "]" && top?.array) {
        stack.pop();
        i++;
        expect = "after";
        continue;
      }
      const path = here();
      positions.set(path, i);
      if (c === "{" || c === "[") {
        stack.push({ array: c === "[", path, index: 0, key: "" });
        i++;
        expect = c === "{" ? "key" : "value";
        continue;
      }
      if (c === '"') string();
      else while (i < text.length && !/[\s,}\]]/.test(text[i] as string)) i++;
      expect = "after";
    } else {
      if (!top) break;
      if (c === ",") {
        i++;
        if (top.array) {
          top.index++;
          expect = "value";
        } else expect = "key";
      } else if (c === "}" || c === "]") {
        stack.pop();
        i++;
      } else break;
    }
  }
  return positions;
}

/** The position of a path, or of the closest value around it that exists. */
function positionOf(positions: Map<string, number>, path: string): number {
  let current = path;
  for (;;) {
    const found = positions.get(current);
    if (found !== undefined) return found;
    if (current === "") return 0;
    const shorter = current.replace(/(\.[^.[\]]*|\[\d+\])$/, "");
    current = shorter === current ? "" : shorter;
  }
}

function contentOf(children: readonly DocumentNode[], byName: Map<string, ComponentSpec>): Content {
  const content: Content = { text: false, unknown: false, words: "" };
  const walk = (list: readonly DocumentNode[]) => {
    for (const child of list) {
      if (typeof child === "string") {
        if (hasText(child)) {
          content.text = true;
          content.words += ` ${child}`;
        }
        continue;
      }
      const spec = byName.get(child.component);
      if (!spec) continue;
      const props = child.props ?? {};
      const labelled = Object.entries(props).some(([key, value]) => {
        if (typeof value !== "string" || !hasText(value)) return false;
        const reflect = spec.options[key]?.reflect;
        return (
          key === "aria-label" ||
          key === "aria-labelledby" ||
          (!!reflect && "attribute" in reflect && reflect.attribute.startsWith("aria-label"))
        );
      });
      if (labelled) content.text = true;
      else if (spec.content.children.includes("text")) walk(child.children ?? []);
    }
  };
  walk(children);
  return content;
}

/**
 * Lints a screen document: everything parseDocument checks, then each spec's rules and
 * deprecations. Pass the JSON text to get lines and columns; an object gives line 0.
 */
export function lintDocument(input: unknown, options: LintOptions = {}): Finding[] {
  const specs = knowledge(options.specs).specs;
  const text = typeof input === "string" ? input : undefined;
  const r = new Reporter(text ?? "");
  let value = input;
  let positions: Map<string, number> | undefined;
  let shift = 0;
  if (text !== undefined) {
    if (tooLarge(text, r)) return r.done();
    shift = text.charCodeAt(0) === 0xfeff ? 1 : 0;
    try {
      value = JSON.parse(text.slice(shift));
    } catch (error) {
      r.add(
        "document/invalid",
        0,
        `The document is not JSON: ${escapeUnsafe((error as Error).message).slice(0, 200)}`,
      );
      return r.done();
    }
    positions = jsonPositions(text.slice(shift));
  }
  const at = (path: string) => (positions ? positionOf(positions, path) + shift : -1);

  let document: ReturnType<typeof parseDocument>;
  try {
    document = parseDocument(value, specs);
  } catch (error) {
    if (!(error instanceof DocumentError)) throw error;
    r.add("document/invalid", at(error.path), error.message, error.path || undefined);
    return r.done();
  }

  const byName = new Map(specs.map((spec) => [spec.name, spec]));
  const uses: Instance[] = [];
  const visit = (node: ComponentNode, path: string, parent: Instance | null) => {
    const spec = byName.get(node.component) as ComponentSpec;
    if (spec.status === "deprecated") {
      r.add("component/deprecated", at(path), `${spec.title} is deprecated.`, path);
    }
    const props = new Map<string, Value>(Object.entries(node.props ?? {}));
    for (const [key, prop] of props) {
      const propPath = `${path}.props.${key}`;
      checkProp(spec, key, prop, at(propPath), r, propPath);
    }
    const use: Instance = {
      spec,
      source: "document",
      props,
      open: false,
      content: contentOf(node.children ?? [], byName),
      offset: at(path),
      path,
      parent,
      children: [],
    };
    parent?.children.push(use);
    uses.push(use);
    (node.children ?? []).forEach((child, i) => {
      if (typeof child !== "string") visit(child, `${path}.children[${i}]`, use);
    });
  };
  visit(document.root, "root", null);
  runSpecRules(uses, r);
  return r.done();
}
