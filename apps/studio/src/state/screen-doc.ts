// The screen document the composer edits. Every operation returns a new document, or the same one
// when the change would make it invalid: parseDocument is the only judge, so a component merged
// later works here with no change.

import {
  type ComponentNode,
  type ComponentSpec,
  type DocumentNode,
  parseDocument,
  type ScreenDocument,
  SPECS,
} from "@design-bedrock/specs";

/** A node's place: the index of each child from the root. `[]` is the root. */
export type NodePath = readonly number[];

type Props = Record<string, string | number | boolean | null>;

export const SPEC_MAP: ReadonlyMap<string, ComponentSpec> = new Map(
  SPECS.map((spec) => [spec.name, spec]),
);

/** Attributes that point at an id: a copy of a node drops them, so it never points at the original. */
const ID_ATTRIBUTES = [
  "id",
  "for",
  "form",
  "commandfor",
  "popovertarget",
  "aria-labelledby",
  "aria-describedby",
  "aria-controls",
];

export function isValid(doc: unknown): doc is ScreenDocument {
  try {
    parseDocument(doc, SPECS);
    return true;
  } catch {
    return false;
  }
}

/** The clean copy parseDocument returns, or null. */
export function readScreen(input: unknown): ScreenDocument | null {
  try {
    return parseDocument(input, SPECS);
  } catch {
    return null;
  }
}

export function nodeAt(doc: ScreenDocument, path: NodePath): DocumentNode | undefined {
  let node: DocumentNode | undefined = doc.root;
  for (const index of path) {
    if (node === undefined || typeof node === "string") return undefined;
    node = node.children?.[index];
  }
  return node;
}

export function samePath(a: NodePath, b: NodePath): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

/** Replaces the node at `path`; `null` removes it. The result is checked before it is returned. */
function replaceAt(
  doc: ScreenDocument,
  path: NodePath,
  change: (node: DocumentNode) => DocumentNode | readonly DocumentNode[] | null,
): ScreenDocument {
  const walk = (
    node: DocumentNode,
    depth: number,
  ): DocumentNode | readonly DocumentNode[] | null => {
    if (depth === path.length) return change(node);
    if (typeof node === "string") return node;
    const index = path[depth] as number;
    const children = node.children ?? [];
    const child = children[index];
    if (child === undefined) return node;
    const next = walk(child, depth + 1);
    const list = [
      ...children.slice(0, index),
      ...(next === null ? [] : Array.isArray(next) ? next : [next as DocumentNode]),
      ...children.slice(index + 1),
    ];
    return withChildren(node, list);
  };
  const root = walk(doc.root, 0);
  if (root === null || Array.isArray(root) || typeof root === "string") return doc;
  const next: ScreenDocument = { ...doc, root: root as ComponentNode };
  return isValid(next) ? next : doc;
}

function withChildren(node: ComponentNode, children: readonly DocumentNode[]): ComponentNode {
  const { children: _, ...rest } = node;
  return children.length > 0 ? { ...rest, children } : rest;
}

function withProps(node: ComponentNode, props: Props): ComponentNode {
  const { props: _, ...rest } = node;
  return Object.keys(props).length > 0 ? { ...rest, props } : rest;
}

/**
 * Sets an option or attribute; `undefined` removes it, and so does an option's default. Options
 * that only apply with another option's value go when that value changes.
 */
export function setProp(
  doc: ScreenDocument,
  path: NodePath,
  key: string,
  value: string | number | boolean | null | undefined,
): ScreenDocument {
  return replaceAt(doc, path, (node) => {
    if (typeof node === "string") return node;
    const spec = SPEC_MAP.get(node.component);
    if (!spec) return node;
    const props: Props = { ...node.props };
    const option = spec.options[key];
    if (value === undefined || (option && value === option.default)) delete props[key];
    else props[key] = value;
    for (const [name, other] of Object.entries(spec.options)) {
      if (props[name] === undefined || props[name] === null || !other.requires) continue;
      const holds = Object.entries(other.requires).every(
        ([needed, wanted]) => (props[needed] ?? spec.options[needed]?.default) === wanted,
      );
      if (!holds) delete props[name];
    }
    return withProps(node, props);
  });
}

/** Changes a text child. Text cannot be empty: remove the child instead. */
export function setText(doc: ScreenDocument, path: NodePath, text: string): ScreenDocument {
  if (path.length === 0) return doc;
  return replaceAt(doc, path, (node) => (typeof node === "string" ? text : node));
}

export function addChild(doc: ScreenDocument, path: NodePath, child: DocumentNode): ScreenDocument {
  return replaceAt(doc, path, (node) =>
    typeof node === "string" ? node : withChildren(node, [...(node.children ?? []), child]),
  );
}

export function removeAt(doc: ScreenDocument, path: NodePath): ScreenDocument {
  if (path.length === 0) return doc;
  return replaceAt(doc, path, () => null);
}

/** Moves a node among its siblings by `delta` places. */
export function move(doc: ScreenDocument, path: NodePath, delta: number): ScreenDocument {
  if (path.length === 0) return doc;
  const parentPath = path.slice(0, -1);
  const index = path.at(-1) as number;
  return replaceAt(doc, parentPath, (parent) => {
    if (typeof parent === "string") return parent;
    const children = [...(parent.children ?? [])];
    const target = index + delta;
    if (target < 0 || target >= children.length) return parent;
    const [node] = children.splice(index, 1);
    children.splice(target, 0, node as DocumentNode);
    return withChildren(parent, children);
  });
}

/** Puts a copy right after the node, without ids, so nothing points at the original. */
export function duplicate(doc: ScreenDocument, path: NodePath): ScreenDocument {
  if (path.length === 0) return doc;
  return replaceAt(doc, path, (node) => [node, withoutIds(node)]);
}

export function withoutIds(node: DocumentNode): DocumentNode {
  if (typeof node === "string") return node;
  const props: Props = { ...node.props };
  for (const key of ID_ATTRIBUTES) delete props[key];
  return withChildren(withProps(node, props), (node.children ?? []).map(withoutIds));
}

/** What a node may hold: "text" and component names, in the specs' order. */
export function allowedChildren(spec: ComponentSpec): string[] {
  const allowed = spec.content.children;
  const any = allowed.includes("component:*");
  return [
    ...(allowed.includes("text") ? ["text"] : []),
    ...SPECS.filter((other) => any || allowed.includes(`component:${other.name}`)).map(
      (other) => other.name,
    ),
  ];
}

/** A new node of a component: its first example without ids, so it is valid on its own. */
export function newNode(name: string): ComponentNode | null {
  const example = SPEC_MAP.get(name)?.examples[0];
  return example ? (withoutIds(example.tree) as ComponentNode) : null;
}

/** Each node's path, in reading order, with its depth: the outline's rows. */
export function outline(doc: ScreenDocument): { path: NodePath; node: DocumentNode }[] {
  const rows: { path: NodePath; node: DocumentNode }[] = [];
  const walk = (node: DocumentNode, path: NodePath) => {
    rows.push({ path, node });
    if (typeof node === "string") return;
    for (const [i, child] of (node.children ?? []).entries()) walk(child, [...path, i]);
  };
  walk(doc.root, []);
  return rows;
}
