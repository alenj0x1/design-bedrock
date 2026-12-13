import type { Child } from "@design-bedrock/core";
import {
  type DocumentNode,
  parseDocument,
  type ScreenDocument,
  SPECS,
} from "@design-bedrock/specs";
import { RENDERERS } from "./components.ts";
import { toDom } from "./dom.ts";
import { toHtml } from "./html.ts";

/** The component tree of a document node. The node must already be valid (see renderDocument). */
export function renderTree(node: DocumentNode): Child {
  if (typeof node === "string") return node;
  const render = RENDERERS[node.component];
  if (!render) throw new Error(`No renderer for ${JSON.stringify(node.component)}`);
  const children = node.children ?? [];
  return render(node.props ?? {}, children.map(renderTree), children);
}

/** Validates an untrusted document, then returns its tree. Throws DocumentError when invalid. */
export function renderDocument(input: unknown): { document: ScreenDocument; tree: Child } {
  const document = parseDocument(input, SPECS);
  return { document, tree: renderTree(document.root) };
}

/** Validates a document and writes it as HTML. */
export function documentToHtml(input: unknown): string {
  return toHtml(renderDocument(input).tree);
}

/** Validates a document and puts its DOM inside `container`, replacing what was there. */
export function mountDocument(container: Element, input: unknown): ScreenDocument {
  const { document, tree } = renderDocument(input);
  container.replaceChildren(toDom(tree, container.ownerDocument));
  return document;
}
