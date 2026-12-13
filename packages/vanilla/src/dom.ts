import { type Child, isVNode, SVG_NS } from "@design-bedrock/core";
import { checkElement } from "./html.ts";

const SVG_TAGS = new Set(["svg", "path", "circle", "rect"]);

/** Builds real DOM nodes for a component tree. Text is always a text node, never HTML. */
export function toDom(node: Child, doc: Document = document): Node {
  if (typeof node === "string") return doc.createTextNode(node);
  if (!isVNode(node)) throw new Error("Only elements and text can be built");
  checkElement(node);
  const element = SVG_TAGS.has(node.tag)
    ? doc.createElementNS(SVG_NS, node.tag)
    : doc.createElement(node.tag);
  for (const [name, value] of Object.entries(node.attrs)) element.setAttribute(name, value);
  for (const child of node.children) element.append(toDom(child, doc));
  return element;
}
