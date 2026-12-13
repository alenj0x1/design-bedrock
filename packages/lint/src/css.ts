import { type ComponentSpec, quoted } from "@design-bedrock/specs";
import { checkAttribute, checkClass } from "./elements.ts";
import { type Knowledge, knowledge } from "./knowledge.ts";
import type { LintOptions } from "./options.ts";
import { type Finding, Reporter, tooLarge } from "./rules.ts";
import { closest } from "./text.ts";

/** Comments and the inside of strings as spaces, so braces and semicolons in them do not count. */
export function maskCss(source: string): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    if (char === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? source.length : end + 2;
      out += " ".repeat(stop - i);
      i = stop;
    } else if (char === '"' || char === "'") {
      let j = i + 1;
      while (j < source.length && source[j] !== char && source[j] !== "\n") {
        j += source[j] === "\\" ? 2 : 1;
      }
      j = Math.min(j, source.length);
      out += char + " ".repeat(j - i - 1);
      if (j < source.length) out += source[j];
      i = j + 1;
    } else {
      out += char;
      i++;
    }
  }
  return out.slice(0, source.length);
}

interface Block {
  /** Cascade layer path, such as `bedrock.tokens`; empty when unlayered. */
  layer: string;
  /** Holds declarations: a style rule, or an at-rule nested in one. */
  rule: boolean;
  /** A style rule around it targets a .bd-* class. */
  bd: boolean;
}

const ROOT: Block = { layer: "", rule: false, bd: false };
const inBedrock = (layer: string) => layer === "bedrock" || layer.startsWith("bedrock.");
const inTokens = (layer: string) =>
  layer === "bedrock.tokens" || layer.startsWith("bedrock.tokens.");

/** Checks a stylesheet that starts at `base` in the file. */
export function checkStylesheet(source: string, base: number, k: Knowledge, r: Reporter): void {
  const masked = maskCss(source);
  const stack: Block[] = [];
  let start = 0;
  for (let i = 0; i < masked.length; i++) {
    const char = masked[i];
    if (char !== "{" && char !== ";" && char !== "}") continue;
    const top = stack.at(-1) ?? ROOT;
    const item = masked.slice(start, i);
    if (char === "{") {
      const prelude = item.trim();
      if (prelude.startsWith("@")) {
        const at = /^@([\w-]+)\s*([\s\S]*)$/.exec(prelude);
        let layer = top.layer;
        if (at?.[1]?.toLowerCase() === "layer") {
          const name = (at[2] ?? "").trim() || "<anonymous>";
          layer = layer ? `${layer}.${name}` : name;
        }
        stack.push({ layer, rule: top.rule, bd: top.bd });
      } else {
        checkSelector(source.slice(start, i), masked.slice(start, i), base + start, k, r);
        stack.push({ layer: top.layer, rule: true, bd: top.bd || /\.bd-/.test(prelude) });
      }
    } else {
      if (top.rule && item.trim() && !item.trimStart().startsWith("@")) {
        checkDeclaration(source.slice(start, i), item, base + start, top, k, r);
      }
      if (char === "}") stack.pop();
    }
    start = i + 1;
  }
}

/** Checks the declarations of a style attribute. */
export function checkStyleAttribute(value: string, base: number, k: Knowledge, r: Reporter): void {
  const masked = maskCss(value);
  let start = 0;
  for (let i = 0; i <= masked.length; i++) {
    if (i < masked.length && masked[i] !== ";") continue;
    const item = masked.slice(start, i);
    if (item.trim()) checkDeclaration(value.slice(start, i), item, base + start, ROOT, k, r);
    start = i + 1;
  }
}

function checkDeclaration(
  text: string,
  masked: string,
  base: number,
  block: Block,
  k: Knowledge,
  r: Reporter,
): void {
  const colon = masked.indexOf(":");
  if (colon === -1) return;
  const property = text.slice(0, colon).trim();
  const propertyAt = base + text.indexOf(property);
  if (property.startsWith("--")) checkAssignment(property, propertyAt, block, k, r);
  const value = masked.slice(colon + 1);
  for (const match of value.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/g)) {
    const name = match[1] as string;
    const at = base + colon + 1 + (match.index as number) + match[0].indexOf(name);
    checkRead(name, at, block, k, r);
  }
  const important = /!\s*important/i.exec(value);
  if (important && block.bd) {
    r.add(
      "css/important",
      base + colon + 1 + important.index,
      "!important against a design-bedrock component: the components sit in cascade layers, so any unlayered rule already wins. Remove !important, or use a component token.",
    );
  }
}

function unknownVariable(name: string, at: number, k: Knowledge, r: Reporter): void {
  const guess = closest(name, k.variables);
  r.add(
    "variable/unknown",
    at,
    `${quoted(name)} is not a design-bedrock token, so it is empty without a word.${
      guess ? ` Did you mean ${quoted(guess)}?` : " The --bd- prefix is kept for tokens."
    }`,
  );
}

function checkAssignment(name: string, at: number, block: Block, k: Knowledge, r: Reporter) {
  if (name.startsWith("--_bd-")) {
    if (!inBedrock(block.layer)) {
      r.add(
        "variable/private",
        at,
        `${quoted(name)} is private to the design-bedrock stylesheets and may change in any version. Set the component token instead (--bd-<component>-<token>).`,
      );
    }
    return;
  }
  if (!name.startsWith("--bd-")) return;
  if (!k.variables.has(name)) unknownVariable(name, at, k, r);
  else if (k.primitives.has(name) && !inTokens(block.layer)) {
    r.add(
      "variable/primitive",
      at,
      `${name} is a primitive token: setting it here does not change the semantic tokens computed from it. Change it in a theme, built with --selector for part of a page.`,
    );
  } else if (name.startsWith("--bd-color-") && !inTokens(block.layer)) {
    r.add(
      "variable/semantic-color",
      at,
      `${name} is a semantic color token: setting it by hand skips the contrast checks every theme passes. Set it in a theme file (a seed under colors, or the token under modes.light and modes.dark) and build it with bedrock-tokens --strict, with --selector for part of a page.`,
    );
  } else if (k.contrastPairs.has(name) && !inTokens(block.layer)) {
    const pairs = k.contrastPairs.get(name) ?? [];
    const one = pairs.length === 1;
    r.add(
      "variable/component-contrast",
      at,
      `${name} takes part in the contrast ${one ? "pair" : "pairs"} ${pairs.join(", ")}: setting it by hand skips the contrast check of ${one ? "that pair" : "those pairs"}. Set it in the theme file's components section (or under modes.light and modes.dark), where bedrock-tokens --strict checks it, with --selector for part of a page.`,
    );
  }
}

function checkRead(name: string, at: number, block: Block, k: Knowledge, r: Reporter) {
  if (name.startsWith("--_bd-")) {
    if (!inBedrock(block.layer)) {
      r.add(
        "variable/private-read",
        at,
        `${quoted(name)} is private to the design-bedrock stylesheets and may change in any version. Read a token instead.`,
      );
    }
    return;
  }
  if (name.startsWith("--bd-") && !k.variables.has(name)) unknownVariable(name, at, k, r);
}

/** Checks a variable named outside a stylesheet, such as in a style object in JSX: unlayered. */
export function checkVariable(name: string, at: number, set: boolean, k: Knowledge, r: Reporter) {
  if (set) checkAssignment(name, at, ROOT, k, r);
  else checkRead(name, at, ROOT, k, r);
}

/** Start and end of each compound selector: the parts between combinators and commas. */
function compounds(masked: string): Array<[number, number]> {
  const found: Array<[number, number]> = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i <= masked.length; i++) {
    const char = masked[i] ?? " ";
    if (char === "(" || char === "[") depth++;
    else if ((char === ")" || char === "]") && depth > 0) depth--;
    const separator = depth === 0 && /[\s,>+~]/.test(char);
    if (separator) {
      if (start !== -1) found.push([start, i]);
      start = -1;
    } else if (start === -1) start = i;
  }
  return found;
}

/** Start and end of each :not() argument: a class there is what the element is not. */
function negations(masked: string): Array<[number, number]> {
  const found: Array<[number, number]> = [];
  for (const match of masked.matchAll(/:not\(/gi)) {
    const from = (match.index as number) + match[0].length;
    let depth = 1;
    let i = from;
    for (; i < masked.length && depth > 0; i++) {
      if (masked[i] === "(") depth++;
      else if (masked[i] === ")") depth--;
    }
    found.push([from, i]);
  }
  return found;
}

const CLASS_IN_SELECTOR = /\.(-?[A-Za-z_][\w-]*)/g;
const ATTRIBUTE_IN_SELECTOR =
  /\[\s*([\w-]+)\s*(?:([~|^$*]?=)\s*("[^"]*"|'[^']*'|[^\s\]]+)\s*(?:[iIsS]\s*)?)?\]/g;

function checkSelector(text: string, masked: string, base: number, k: Knowledge, r: Reporter) {
  const roots: Array<{ at: number; spec: ComponentSpec }> = [];
  const negated = negations(masked);
  for (const match of masked.matchAll(CLASS_IN_SELECTOR)) {
    const name = match[1] as string;
    const at = match.index as number;
    checkClass(name, base + at + 1, k, r);
    const spec = name.startsWith("bd-") ? k.byName.get(name.slice(3)) : undefined;
    if (spec && !negated.some(([from, to]) => at >= from && at < to)) roots.push({ at, spec });
  }
  const ranges = compounds(masked);
  for (const match of masked.matchAll(ATTRIBUTE_IN_SELECTOR)) {
    const name = match[1] as string;
    if (!name.toLowerCase().startsWith("data-bd-")) continue;
    const at = match.index as number;
    const range = ranges.find(([from, to]) => at >= from && at < to) ?? [at, at];
    const components = roots
      .filter((root) => root.at >= range[0] && root.at < range[1])
      .map((root) => root.spec);
    let value: string | null = null;
    let valueAt = at;
    if (match[2] === "=" && match[3] !== undefined) {
      valueAt = at + match[0].indexOf(match[3], match[0].indexOf("=") + 1);
      const raw = text.slice(valueAt, valueAt + match[3].length);
      value = /^["']/.test(raw) ? raw.slice(1, -1) : raw;
      if (/^["']/.test(raw)) valueAt += 1;
    }
    checkAttribute(
      components,
      { name, value, offset: base + at + 1, valueOffset: base + valueAt },
      "selector",
      k,
      r,
    );
  }
}

/** Lints a stylesheet: classes, data-bd-* selectors, variables and !important. */
export function lintCss(source: string, options: LintOptions = {}): Finding[] {
  const r = new Reporter(source);
  if (!tooLarge(source, r)) checkStylesheet(source, 0, knowledge(options.specs), r);
  return r.done();
}
