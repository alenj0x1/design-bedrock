import { Lines } from "./text.ts";

export type Level = "error" | "warning";

/** One problem in a file. Messages are plain text: show them with textContent, never as HTML. */
export interface Finding {
  /** A stable id, such as `class/unknown` or a spec's own rule, such as `button/accessible-name`. */
  rule: string;
  level: Level;
  message: string;
  /** 1-based; 0 when the input had no text to point into (a document passed as an object). */
  line: number;
  column: number;
  /** Where in a screen document, such as `root.children[1].props.variant`. */
  path?: string;
}

export interface RuleInfo {
  level: Level;
  description: string;
}

/**
 * The rules of the engine itself. They read the specs and the tokens, so a new component, option,
 * part or token is checked without a code change. The specs add their own rules (`lint` in each
 * spec), implemented in `spec-rules.ts`.
 */
export const RULES = {
  "class/unknown": {
    level: "error",
    description:
      "A bd- class that is no component or utility, such as a typo or a BEM modifier (options are data-bd-* attributes).",
  },
  "class/unknown-part": {
    level: "error",
    description: "A .bd-<component>__<part> class whose part is not in the component's anatomy.",
  },
  "option/unknown": {
    level: "error",
    description:
      "A data-bd-* attribute that is no option or state of the component it is on, nor a scope (data-bd-mode, data-bd-size, data-bd-motion).",
  },
  "option/unknown-value": {
    level: "error",
    description:
      "An option value, as a data-bd-* attribute or a React prop, that the spec does not list.",
  },
  "option/boolean-value": {
    level: "error",
    description:
      'A boolean data-bd-* attribute set to "false": it is on whenever it is present, whatever its value.',
  },
  "option/deprecated": {
    level: "warning",
    description: "An option that its spec marks as deprecated.",
  },
  "option/deprecated-value": {
    level: "warning",
    description: "An option value that its spec marks as deprecated.",
  },
  "component/deprecated": {
    level: "warning",
    description: "A component whose spec status is deprecated.",
  },
  "variable/unknown": {
    level: "error",
    description:
      "A --bd-* variable that is no global or component token. A typo falls back without a word.",
  },
  "variable/private": {
    level: "error",
    description:
      "A private --_bd-* variable set outside the design-bedrock layers. It is internal and may change in any version.",
  },
  "variable/private-read": {
    level: "warning",
    description: "A private --_bd-* variable read outside the design-bedrock layers.",
  },
  "variable/primitive": {
    level: "warning",
    description:
      "A primitive token (palette, space, radius, size, type and duration scales) set outside a theme: the semantic tokens computed from it do not change.",
  },
  "variable/semantic-color": {
    level: "warning",
    description:
      "A semantic color token (--bd-color-*) set by hand outside a theme: the value skips the contrast checks a theme build runs.",
  },
  "variable/component-contrast": {
    level: "warning",
    description:
      "A component token that takes part in a spec's contrast pair (such as --bd-button-pressed-fg) set by hand outside a theme: the value skips the contrast check of that pair.",
  },
  "css/important": {
    level: "warning",
    description: "!important in a rule that targets a .bd-* class.",
  },
  "html/role-button": {
    level: "error",
    description: 'role="button" on a <div> or <span> instead of a native <button>.',
  },
  "document/invalid": {
    level: "error",
    description: "A screen document that parseDocument rejects, or that is not JSON.",
  },
  "lint/too-large": {
    level: "error",
    description: "A source over the size limit (1 MiB), which is not checked.",
  },
  "lint/too-many": {
    level: "warning",
    description: "The file has more findings than the limit (500); the rest are left out.",
  },
} as const satisfies Record<string, RuleInfo>;

export type RuleId = keyof typeof RULES;

/** The largest source a lint function reads, in UTF-16 code units (about 1 MiB of ASCII). */
export const MAX_SOURCE = 1024 * 1024;
export const MAX_FINDINGS = 500;

/** Collects the findings of one source, with lines and columns. */
export class Reporter {
  readonly #source: string;
  #lines: Lines | undefined;
  readonly #findings: Finding[] = [];
  #full = false;

  constructor(source: string) {
    this.#source = source;
  }

  /** A finding of an engine rule, at an offset in the source. */
  add(rule: RuleId, offset: number, message: string, path?: string): void {
    this.push(rule, RULES[rule].level, offset, message, path);
  }

  push(rule: string, level: Level, offset: number, message: string, path?: string): void {
    if (this.#full) return;
    if (this.#findings.length >= MAX_FINDINGS) {
      this.#full = true;
      this.#findings.push({
        rule: "lint/too-many",
        level: RULES["lint/too-many"].level,
        message: `More than ${MAX_FINDINGS} findings: the rest are left out.`,
        line: 0,
        column: 0,
      });
      return;
    }
    this.#lines ??= new Lines(this.#source);
    const at = offset < 0 ? { line: 0, column: 0 } : this.#lines.at(offset);
    this.#findings.push({
      rule,
      level,
      message,
      ...at,
      ...(path === undefined ? {} : { path }),
    });
  }

  /** The findings, in source order. */
  done(): Finding[] {
    return this.#findings.sort((a, b) => {
      if (a.rule === "lint/too-many") return 1;
      if (b.rule === "lint/too-many") return -1;
      return a.line - b.line || a.column - b.column;
    });
  }
}

/** Refuses a source over the limit, with one finding. */
export function tooLarge(source: string, reporter: Reporter): boolean {
  if (source.length <= MAX_SOURCE) return false;
  reporter.push(
    "lint/too-large",
    RULES["lint/too-large"].level,
    -1,
    `The source has ${source.length} characters; lint reads at most ${MAX_SOURCE}.`,
  );
  return true;
}
