import { DOCUMENT_SCHEMA_ID, type DocumentNode, type ScreenDocument } from "@design-bedrock/specs";
import { documentToHtml } from "@design-bedrock/vanilla";
import { type ExportFile, fileSlug } from "./export.ts";

// What the screen's Export dialog hands out. Pure, so every escape is tested alone. The
// document is always checked again here: the writers below never see an invalid one.

/** Where agents find the component specs and the document format, on the Studio's own site. */
export const MANIFEST_URL = "https://designbedrock.alenj.dev/specs/manifest.json";

export function screenName(doc: ScreenDocument): string {
  return fileSlug(doc.title ?? "") === "theme" ? "screen" : fileSlug(doc.title ?? "");
}

/** The document as a file, naming the published schema. */
export function documentFile(doc: ScreenDocument): ExportFile {
  const { version, title, root } = doc;
  const body = title === undefined ? { version, root } : { version, title, root };
  return {
    name: `${screenName(doc)}.screen.json`,
    text: `${JSON.stringify({ $schema: DOCUMENT_SCHEMA_ID, ...body }, null, 2)}\n`,
    type: "application/json",
  };
}

/** The components' HTML, as @design-bedrock/vanilla writes it: text and attributes escaped. */
export function htmlFile(doc: ScreenDocument): ExportFile {
  return {
    name: `${screenName(doc)}.html`,
    text: `${documentToHtml(doc)}\n`,
    type: "text/html",
  };
}

/** Props the React components take under another name, as `<Render>` passes them. */
const REACT_PROPS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  checkbox: { checked: "defaultChecked" },
  switch: { checked: "defaultChecked" },
  field: { value: "defaultValue" },
  "radio-group": { value: "defaultValue" },
};

export function componentName(name: string): string {
  return name
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

const LINE_SEPARATORS = [0x2028, 0x2029];

/** A JavaScript string literal with nothing that could end it or hide: JSON, then U+2028/9. */
function literal(text: string): string {
  let json = JSON.stringify(text);
  for (const code of LINE_SEPARATORS) {
    json = json.split(String.fromCodePoint(code)).join(`\\u${code.toString(16)}`);
  }
  return json;
}

/** Characters that mean something in JSX text or a quoted attribute, or are hard to see. */
function plain(text: string): boolean {
  for (const char of text) {
    const code = char.codePointAt(0) as number;
    if ("{}<>&\"'\\`".includes(char) || code < 0x20 || code === 0x7f) return false;
    if (code >= 0x80 && code <= 0x9f) return false;
    if (code === 0x2028 || code === 0x2029) return false;
  }
  return text.trim() === text && text.length > 0;
}

function attribute(name: string, value: string | number | boolean | null): string {
  if (value === true) return name;
  if (typeof value === "string")
    return plain(value) ? `${name}="${value}"` : `${name}={${literal(value)}}`;
  return `${name}={${value === null ? "null" : String(value)}}`;
}

function jsx(node: DocumentNode, indent: string): string {
  if (typeof node === "string") return `${indent}${plain(node) ? node : `{${literal(node)}}`}`;
  const tag = componentName(node.component);
  const renames = REACT_PROPS[node.component] ?? {};
  const attrs = Object.entries(node.props ?? {}).map(([key, value]) =>
    attribute(renames[key] ?? key, value),
  );
  const open = attrs.length > 0 ? `${tag} ${attrs.join(" ")}` : tag;
  const children = node.children ?? [];
  if (children.length === 0) return `${indent}<${open} />`;
  const inner = children.map((child) => jsx(child, `${indent}  `)).join("\n");
  return `${indent}<${open}>\n${inner}\n${indent}</${tag}>`;
}

function used(node: DocumentNode, names: Set<string>): Set<string> {
  if (typeof node !== "string") {
    names.add(componentName(node.component));
    for (const child of node.children ?? []) used(child, names);
  }
  return names;
}

/** A React component that renders the screen with @design-bedrock/react. */
export function reactFile(doc: ScreenDocument): ExportFile {
  const names = [...used(doc.root, new Set())].sort();
  const name = componentName(screenName(doc)).replace(/^[^A-Za-z]+/, "") || "Screen";
  const text = [
    `import { ${names.join(", ")} } from "@design-bedrock/react";`,
    "",
    `export function ${name}() {`,
    "  return (",
    jsx(doc.root, "    "),
    "  );",
    "}",
    "",
  ].join("\n");
  return { name: `${screenName(doc)}.tsx`, text, type: "text/plain" };
}

/** What an agent needs to read this screen and write one back. */
export function agentsText(doc: ScreenDocument): string {
  return [
    "This screen is built from design-bedrock components.",
    `Components, their options and what each may hold: ${MANIFEST_URL}`,
    `Screen document format (JSON Schema): ${DOCUMENT_SCHEMA_ID}`,
    "Validate a document with parseDocument from @design-bedrock/specs before using it.",
    "To send a screen back, write a document and put it in a link with the theme:",
    "  npx bedrock-link encode theme.json --document screen.json --base <Studio URL>",
    "",
    "The screen:",
    documentFile(doc).text.trimEnd(),
    "",
  ].join("\n");
}
