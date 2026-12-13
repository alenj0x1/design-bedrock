import type { ComponentSpec } from "@design-bedrock/specs";
import { checkStyleAttribute, checkStylesheet } from "./css.ts";
import {
  type AttributeUse,
  type Content,
  checkAttribute,
  checkClass,
  checkRole,
  classOwner,
  type Instance,
  instanceFromAttributes,
  type Value,
} from "./elements.ts";
import { type Knowledge, knowledge } from "./knowledge.ts";
import type { LintOptions } from "./options.ts";
import { type Finding, Reporter, tooLarge } from "./rules.ts";
import { runSpecRules } from "./spec-rules.ts";

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);
/** Elements whose content is not markup. */
const RAW = new Set(["script", "style", "textarea", "title", "xmp", "noembed", "noframes"]);

interface Attribute {
  name: string;
  value: string;
  offset: number;
  valueOffset: number;
}

interface Open {
  tag: string;
  hidden: boolean;
  /** The components this element is: created when it opens, filled until it closes. */
  components: Instance[];
  offset: number;
}

const TAG_NAME = /[A-Za-z][^\s/>]*/y;
const ATTRIBUTE_NAME = /[^\s"'>/=][^\s"'>/=]*/y;
const UNQUOTED = /[^\s>]*/y;
const SPACE = /\s*/y;

/** Text that a screen reader reads: anything but white space. */
export const hasText = (text: string) =>
  text.replace(/&nbsp;|&#160;|&#xa0;/gi, " ").trim().length > 0;

class HtmlLinter {
  readonly #source: string;
  readonly #k: Knowledge;
  readonly #r: Reporter;
  readonly #stack: Open[] = [];
  readonly #uses: Instance[] = [];

  readonly #page: boolean;

  constructor(source: string, k: Knowledge, r: Reporter) {
    this.#source = source;
    this.#page = /<(html|body)[\s>]/i.test(source);
    this.#k = k;
    this.#r = r;
  }

  run(): void {
    const s = this.#source;
    let i = 0;
    while (i < s.length) {
      const lt = s.indexOf("<", i);
      if (lt === -1) {
        this.#text(s.slice(i));
        break;
      }
      if (lt > i) this.#text(s.slice(i, lt));
      const next = s[lt + 1] ?? "";
      if (s.startsWith("<!--", lt)) {
        const end = s.indexOf("-->", lt + 4);
        i = end === -1 ? s.length : end + 3;
      } else if (next === "!" || next === "?") {
        const end = s.indexOf(">", lt);
        i = end === -1 ? s.length : end + 1;
      } else if (next === "/") {
        i = this.#close(lt);
      } else if (/[A-Za-z]/.test(next)) {
        i = this.#open(lt);
      } else {
        this.#text("<");
        i = lt + 1;
      }
    }
    while (this.#stack.length > 0) this.#pop();
    runSpecRules(this.#uses, this.#r);
  }

  #text(text: string): void {
    if (!hasText(text)) return;
    this.#named(text);
  }

  /** Something readable appeared: it names every component around it, unless it is hidden. */
  #named(text = ""): void {
    if (this.#stack.at(-1)?.hidden) return;
    for (const open of this.#stack) {
      for (const use of open.components) {
        use.content.text = true;
        if (text) use.content.words += ` ${text}`;
      }
    }
  }

  #close(lt: number): number {
    const s = this.#source;
    const end = s.indexOf(">", lt);
    TAG_NAME.lastIndex = lt + 2;
    const name = TAG_NAME.exec(s)?.[0].toLowerCase();
    if (name) {
      const index = this.#stack.findLastIndex((open) => open.tag === name);
      if (index !== -1) while (this.#stack.length > index) this.#pop();
    }
    return end === -1 ? s.length : end + 1;
  }

  #pop(): void {
    this.#stack.pop();
  }

  #open(lt: number): number {
    const s = this.#source;
    TAG_NAME.lastIndex = lt + 1;
    const tag = (TAG_NAME.exec(s) as RegExpExecArray)[0].toLowerCase();
    let j = TAG_NAME.lastIndex;
    const attributes: Attribute[] = [];
    let selfClosing = false;
    while (j < s.length) {
      SPACE.lastIndex = j;
      SPACE.exec(s);
      j = SPACE.lastIndex;
      if (j >= s.length) break;
      if (s.startsWith("/>", j)) {
        selfClosing = true;
        j += 2;
        break;
      }
      if (s[j] === "/") {
        j++;
        continue;
      }
      if (s[j] === ">") {
        j++;
        break;
      }
      ATTRIBUTE_NAME.lastIndex = j;
      const name = ATTRIBUTE_NAME.exec(s);
      if (!name) {
        j++;
        continue;
      }
      const offset = j;
      j = ATTRIBUTE_NAME.lastIndex;
      let k = j;
      while (k < s.length && /\s/.test(s[k] as string)) k++;
      let value = "";
      let valueOffset = offset;
      if (s[k] === "=") {
        k++;
        while (k < s.length && /\s/.test(s[k] as string)) k++;
        const quote = s[k];
        if (quote === '"' || quote === "'") {
          const end = s.indexOf(quote, k + 1);
          const stop = end === -1 ? s.length : end;
          value = s.slice(k + 1, stop);
          valueOffset = k + 1;
          j = stop + 1;
        } else {
          UNQUOTED.lastIndex = k;
          value = (UNQUOTED.exec(s) as RegExpExecArray)[0];
          valueOffset = k;
          j = UNQUOTED.lastIndex;
        }
      }
      const lower = name[0].toLowerCase();
      if (!attributes.some((a) => a.name === lower)) {
        attributes.push({ name: lower, value, offset, valueOffset });
      }
    }
    this.#element(tag, lt, attributes, selfClosing || VOID.has(tag));
    if (RAW.has(tag) && !selfClosing) return this.#raw(tag, j);
    return j;
  }

  #raw(tag: string, from: number): number {
    const s = this.#source;
    const close = new RegExp(`</${tag}[\\s/>]`, "ig");
    close.lastIndex = from;
    const match = close.exec(s);
    const end = match ? match.index : s.length;
    const content = s.slice(from, end);
    if (tag === "style") checkStylesheet(content, from, this.#k, this.#r);
    else if (tag !== "script") this.#text(content);
    if (!match) return s.length;
    const gt = s.indexOf(">", end);
    this.#close(end);
    return gt === -1 ? s.length : gt + 1;
  }

  #element(tag: string, offset: number, attributes: Attribute[], closed: boolean): void {
    const k = this.#k;
    const r = this.#r;
    const byName = new Map<string, Value>(attributes.map((a) => [a.name, a.value]));
    const components: ComponentSpec[] = [];
    const owners: ComponentSpec[] = [];
    const classes = attributes.find((a) => a.name === "class");
    if (classes) {
      for (const match of classes.value.matchAll(/\S+/g)) {
        checkClass(match[0], classes.valueOffset + (match.index as number), k, r);
        const { root, owner } = classOwner(match[0], k);
        if (root && !components.includes(root)) components.push(root);
        if (owner && !owners.includes(owner)) owners.push(owner);
      }
    }
    for (const a of attributes) {
      if (a.name.startsWith("data-bd-")) {
        const use: AttributeUse = { ...a };
        checkAttribute(owners, use, "element", k, r);
      } else if (a.name === "style") checkStyleAttribute(a.value, a.valueOffset, k, r);
    }
    checkRole(tag, byName.get("role"), offset, r);

    const parentHidden = this.#stack.at(-1)?.hidden ?? false;
    const hidden =
      parentHidden ||
      byName.get("aria-hidden") === "true" ||
      byName.has("hidden") ||
      tag === "template";
    const label = ["aria-label", "aria-labelledby"].some((name) =>
      hasText(String(byName.get(name) ?? "")),
    );
    if (!hidden && (label || (tag === "img" && hasText(String(byName.get("alt") ?? ""))))) {
      this.#named();
    }
    // In a whole page, a component with none around it has none; a fragment may be included
    // anywhere.
    const parent =
      this.#stack.findLast((open) => open.components.length > 0)?.components[0] ??
      (this.#page ? null : undefined);
    const open: Open = {
      tag,
      hidden,
      offset,
      components: components.map((spec) => {
        const content: Content = { text: false, unknown: false, words: "" };
        const use = instanceFromAttributes(spec, tag, byName, false, content, offset, "html");
        use.parent = parent;
        parent?.children.push(use);
        this.#uses.push(use);
        return use;
      }),
    };
    this.#stack.push(open);
    if (closed) this.#pop();
  }
}

/** Lints HTML: classes, data-bd-* attributes, style attributes and <style>, and each spec's rules. */
export function lintHtml(source: string, options: LintOptions = {}): Finding[] {
  const r = new Reporter(source);
  if (!tooLarge(source, r)) new HtmlLinter(source, knowledge(options.specs), r).run();
  return r.done();
}
