import { type Child, isVNode, type VNode } from "@design-bedrock/core";

/** Elements a component may produce; anything else is refused, so no data becomes a <script>. */
const TAGS = new Set([
  "a",
  "bd-dialog",
  "bd-menu",
  "bd-popover",
  "bd-tabs",
  "bd-tooltip",
  "button",
  "circle",
  "dialog",
  "div",
  "fieldset",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "footer",
  "hr",
  "input",
  "label",
  "legend",
  "li",
  "main",
  "nav",
  "ol",
  "option",
  "p",
  "path",
  "progress",
  "rect",
  "section",
  "select",
  "small",
  "span",
  "strong",
  "svg",
  "textarea",
  "ul",
  "img",
  "kbd",
  "aside",
  "article",
  "output",
]);
const VOID = new Set(["input", "hr", "img"]);
const NAME = /^[a-zA-Z][a-zA-Z0-9:-]*$/;
const UNSAFE_ATTRIBUTE = /^on/i;

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#x27;",
};

/** Escapes text and attribute values, the same characters React escapes. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ESCAPES[char] as string);
}

export function checkElement(node: VNode<unknown>): void {
  if (!TAGS.has(node.tag)) throw new Error(`Refused element ${JSON.stringify(node.tag)}`);
  for (const name of Object.keys(node.attrs)) {
    if (!NAME.test(name) || UNSAFE_ATTRIBUTE.test(name) || name === "style" || name === "srcdoc") {
      throw new Error(`Refused attribute ${JSON.stringify(name)}`);
    }
  }
}

/** HTML for a component tree, for servers, static pages and copying into a project. */
export function toHtml(node: Child): string {
  if (typeof node === "string") return escapeHtml(node);
  if (!isVNode(node)) throw new Error("Only elements and text can be written as HTML");
  checkElement(node);
  const attrs = Object.entries(node.attrs)
    .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
    .join("");
  if (VOID.has(node.tag)) return `<${node.tag}${attrs}/>`;
  const content = node.children.map(toHtml).join("");
  // The parser drops one new line right after <textarea>, so a value starting with one keeps it.
  const lead = node.tag === "textarea" && content.startsWith("\n") ? "\n" : "";
  return `<${node.tag}${attrs}>${lead}${content}</${node.tag}>`;
}
