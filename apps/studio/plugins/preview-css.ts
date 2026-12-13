// A copy of the component stylesheets for the Studio's preview only, where every state can be
// shown at once: `data-bd-preview-state="hover"` on a component draws it as if hovered, and
// `data-pv-reduced` on the root draws it as with reduced motion. The published CSS never changes.

/** The attribute the preview sets on a component to force interaction states. */
export const STATE_ATTRIBUTE = "data-bd-preview-state";
/** The attribute the preview sets on its root to draw the reduced-motion rules. */
export const REDUCED_ATTRIBUTE = "data-pv-reduced";

/** Pseudo-classes that can be forced, and the state word that forces each. */
const FORCED: Record<string, string> = {
  hover: "hover",
  active: "active",
  "focus-visible": "focus",
  "focus-within": "focus",
  focus: "focus",
};
const PSEUDO = /:(hover|active|focus-visible|focus-within|focus)(?![\w-])/g;

type CssNode =
  | { kind: "rule"; prelude: string; body: string }
  | { kind: "at"; prelude: string; children: CssNode[] | null; raw?: string };

/** The element itself or anything inside it, so parts follow their component's forced state. */
function forced(state: string): string {
  const attribute = `[${STATE_ATTRIBUTE}~="${state}"]`;
  return `${attribute}, ${attribute} *`;
}

/** `:hover` becomes `:is(:hover, <forced>)`: the same specificity, so the cascade is unchanged. */
export function forceStates(selector: string): string {
  return selector.replace(
    PSEUDO,
    (pseudo, name: string) => `:is(${pseudo}, ${forced(FORCED[name] as string)})`,
  );
}

/** Only the forced half, for rules that the page keeps behind a media query. */
function forceOnly(selector: string): string {
  return selector.replace(
    PSEUDO,
    (_pseudo, name: string) => `:is(${forced(FORCED[name] as string)})`,
  );
}

/** Splits a selector list on its top-level commas. */
export function splitSelectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const char = list[i];
    if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth--;
    else if (char === "," && depth === 0) {
      out.push(list.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(list.slice(start).trim());
  return out.filter(Boolean);
}

/** Scopes a selector to the reduced-motion root without adding specificity. */
function underReduced(selector: string): string {
  const scope = `:where([${REDUCED_ATTRIBUTE}])`;
  return splitSelectors(selector)
    .map((one) => (one.startsWith(":root") ? `:root${scope}${one.slice(5)}` : `${scope} ${one}`))
    .join(", ");
}

/** Reads a stylesheet into rules and at-rules. Comments are dropped. */
export function parseCss(css: string): CssNode[] {
  let i = 0;
  const text = css;

  function skipComment(): boolean {
    if (text.startsWith("/*", i)) {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 2;
      return true;
    }
    return false;
  }

  /** Reads up to `{`, `;` or `}` at depth 0, skipping strings and comments. */
  function readPrelude(): { prelude: string; stop: string } {
    let out = "";
    let parens = 0;
    while (i < text.length) {
      if (skipComment()) continue;
      const char = text.charAt(i);
      if (char === '"' || char === "'") {
        const end = findStringEnd(text, i);
        out += text.slice(i, end);
        i = end;
        continue;
      }
      if (char === "(") parens++;
      if (char === ")") parens--;
      if (parens === 0 && (char === "{" || char === ";" || char === "}")) {
        i++;
        return { prelude: out.trim(), stop: char };
      }
      out += char;
      i++;
    }
    return { prelude: out.trim(), stop: "" };
  }

  /** The raw text of a block whose `{` was just read, up to its matching `}`. */
  function readBlock(): string {
    const start = i;
    let depth = 1;
    while (i < text.length) {
      if (skipComment()) continue;
      const char = text.charAt(i);
      if (char === '"' || char === "'") {
        i = findStringEnd(text, i);
        continue;
      }
      if (char === "{") depth++;
      if (char === "}") {
        depth--;
        if (depth === 0) {
          i++;
          return text.slice(start, i - 1);
        }
      }
      i++;
    }
    throw new Error("A block in the stylesheet is not closed");
  }

  function readList(): CssNode[] {
    const nodes: CssNode[] = [];
    while (i < text.length) {
      const { prelude, stop } = readPrelude();
      if (stop === "}" || stop === "") break;
      if (stop === ";") {
        if (prelude) nodes.push({ kind: "at", prelude, children: null });
        continue;
      }
      if (prelude.startsWith("@")) {
        if (/^@(media|layer|supports|container|scope)\b/.test(prelude)) {
          nodes.push({ kind: "at", prelude, children: readList() });
        } else {
          nodes.push({ kind: "at", prelude, children: null, raw: readBlock() });
        }
      } else {
        nodes.push({ kind: "rule", prelude, body: stripComments(readBlock()) });
      }
    }
    return nodes;
  }

  return readList();
}

function findStringEnd(text: string, start: number): number {
  const quote = text.charAt(start);
  let i = start + 1;
  while (i < text.length && text.charAt(i) !== quote) i += text.charAt(i) === "\\" ? 2 : 1;
  return i + 1;
}

function stripComments(body: string): string {
  return body.replace(/\/\*[\s\S]*?\*\//g, "");
}

function hasPseudo(selector: string): boolean {
  PSEUDO.lastIndex = 0;
  const found = PSEUDO.test(selector);
  PSEUDO.lastIndex = 0;
  return found;
}

function transform(nodes: readonly CssNode[]): CssNode[] {
  const out: CssNode[] = [];
  for (const node of nodes) {
    if (node.kind === "rule") {
      out.push({ ...node, prelude: forceStates(node.prelude) });
      continue;
    }
    if (!node.children) {
      out.push(node);
      continue;
    }
    out.push({ ...node, children: transform(node.children) });
    if (/^@media\b/.test(node.prelude) && /\(\s*hover\s*:\s*hover\s*\)/.test(node.prelude)) {
      // Touch screens never match (hover: hover); the forced state still has to show there.
      out.push(...copyRules(node.children, (rule) => hasPseudo(rule.prelude), forceOnly));
    }
    if (
      /^@media\b/.test(node.prelude) &&
      /prefers-reduced-motion\s*:\s*reduce/.test(node.prelude)
    ) {
      out.push(
        ...copyRules(
          node.children,
          () => true,
          (s) => underReduced(forceStates(s)),
        ),
      );
    }
  }
  return out;
}

/** Copies the style rules of a block (and of blocks inside it) with a new selector. */
function copyRules(
  nodes: readonly CssNode[],
  keep: (rule: { prelude: string }) => boolean,
  rewrite: (selector: string) => string,
): CssNode[] {
  const out: CssNode[] = [];
  for (const node of nodes) {
    if (node.kind === "rule") {
      if (keep(node)) out.push({ ...node, prelude: rewrite(node.prelude) });
    } else if (node.children) {
      const children = copyRules(node.children, keep, rewrite);
      if (children.length > 0) out.push({ ...node, children });
    }
  }
  return out;
}

function write(nodes: readonly CssNode[], indent = ""): string {
  return nodes
    .map((node) => {
      if (node.kind === "rule")
        return `${indent}${node.prelude} {${node.body.trimEnd()}\n${indent}}`;
      if (node.children) {
        return `${indent}${node.prelude} {\n${write(node.children, `${indent}  `)}\n${indent}}`;
      }
      return node.raw === undefined
        ? `${indent}${node.prelude};`
        : `${indent}${node.prelude} {${node.raw}}`;
    })
    .join("\n");
}

/** The preview's copy of a stylesheet: states can be forced and reduced motion turned on. */
export function previewCss(css: string): string {
  return `${write(transform(parseCss(css)))}\n`;
}

/** Joins the stylesheets as all.css does: layers, base, components by name, utilities. */
export function joinStylesheets(files: ReadonlyMap<string, string>): string {
  const fixed = ["layers.css", "base.css", "utilities.css"];
  const components = [...files.keys()].filter((name) => !fixed.includes(name)).sort();
  return ["layers.css", "base.css", ...components, "utilities.css"]
    .filter((name) => files.has(name))
    .map((name) => files.get(name) as string)
    .join("\n");
}
