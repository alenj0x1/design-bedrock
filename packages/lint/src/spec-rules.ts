import { DYNAMIC, type Instance } from "./elements.ts";
import type { Reporter } from "./rules.ts";

/** How a rule that a spec declares in `lint` is checked: on each use, or on all uses in a view. */
export interface SpecRule {
  instance?: (use: Instance) => boolean;
  /** The uses to report, out of every use of the component in one file or document. */
  view?: (uses: readonly Instance[]) => readonly Instance[];
}

/** Whether an option or attribute is set to something; undefined when a spread may set it. */
function has(use: Instance, key: string): boolean | undefined {
  if (use.props.has(key)) {
    const value = use.props.get(key);
    if (typeof value === "string") return value.trim() !== "";
    return value === DYNAMIC || (value !== null && value !== false);
  }
  if (use.open) return undefined;
  const option = use.spec.options[key];
  if (use.source === "html" && option && !option.reflect) return undefined;
  return false;
}

/** Whether an option surely has this value (its default when it is not set). */
function is(use: Instance, key: string, value: string | boolean | number): boolean {
  const current = use.props.has(key) ? use.props.get(key) : use.spec.options[key]?.default;
  return current === value;
}

/** A text option that is surely set, folded for comparison; undefined otherwise. */
function text(use: Instance, key: string): string | undefined {
  const value = use.props.get(key);
  if (typeof value !== "string") return undefined;
  const folded = value
    .trim()
    .replace(/[\s:*]+$/, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
  return folded || undefined;
}

/** Surely without a name: no text, no labelled content, no aria-label or aria-labelledby. */
function unnamed(use: Instance): boolean {
  return (
    !use.content.text &&
    !use.content.unknown &&
    has(use, "aria-label") === false &&
    has(use, "aria-labelledby") === false
  );
}

/** Surely not inside the named component. */
const outside = (name: string) => (use: Instance) =>
  use.parent !== undefined && use.parent?.spec.name !== name;

const childrenOf = (use: Instance, name: string) =>
  use.children.filter((child) => child.spec.name === name);

/** At most this many short choices read better as radios than as a select. */
const FEW = 7;
const SHORT = 20;

/** A value that is surely set, or the default; undefined when unknown. */
function current(use: Instance, key: string) {
  const value = use.props.has(key) ? use.props.get(key) : use.spec.options[key]?.default;
  return value === DYNAMIC ? undefined : value;
}

/** Surely inside the named component, at any depth. */
function inside(use: Instance, name: string): boolean {
  for (let parent = use.parent; parent; parent = parent.parent) {
    if (parent.spec.name === name) return true;
  }
  return false;
}

/** Whether a component of this name is surely somewhere inside. */
function holds(use: Instance, name: string): boolean {
  return use.children.some((child) => child.spec.name === name || holds(child, name));
}

/** Link text that says nothing about where it goes, folded. */
const VAGUE_LINKS = new Set([
  "click here",
  "here",
  "link",
  "more",
  "read more",
  "learn more",
  "this link",
  "go",
]);

/** The checks behind each spec rule id. */
export const SPEC_RULES: Readonly<Record<string, SpecRule>> = {
  "button/accessible-name": { instance: unnamed },
  "checkbox/accessible-name": { instance: unnamed },
  "switch/accessible-name": { instance: unnamed },
  "radio/accessible-name": { instance: unnamed },
  "radio/in-group": { instance: outside("radio-group") },
  "progress/label": {
    instance: (use) => has(use, "label") === false && has(use, "aria-label") === false,
  },
  "badge/short": {
    instance: (use) => use.content.words.trim().split(/\s+/).length > 2,
  },
  "badge/not-only-color": {
    // Only a toned badge with no text at all: whether its words say the meaning is wording.
    instance: (use) => {
      const tone = current(use, "tone");
      return typeof tone === "string" && tone !== "neutral" && unnamed(use);
    },
  },
  "alert/assertive-on-load": {
    // JSX shows an alert when its code runs, often after the page has loaded.
    instance: (use) => use.source !== "jsx" && is(use, "live", "assertive"),
  },
  "option/in-select": { instance: outside("select") },
  "radio-group/enough-choices": {
    instance: (use) => !use.content.unknown && childrenOf(use, "radio").length < 2,
  },
  "radio-group/too-many-choices": {
    instance: (use) => childrenOf(use, "radio").length > FEW,
  },
  "radio-group/value-matches": {
    instance: (use) => {
      const value = use.props.get("value");
      const radios = childrenOf(use, "radio");
      if (typeof value !== "string" || use.content.unknown || radios.length === 0) return false;
      const values = radios.map((radio) => radio.props.get("value"));
      return values.every((v) => typeof v === "string") && !values.includes(value);
    },
  },
  "select/one-selected": {
    instance: (use) =>
      childrenOf(use, "option").filter((option) => is(option, "selected", true)).length > 1,
  },
  "select/placeholder-first": {
    instance: (use) => {
      const options = childrenOf(use, "option");
      const placeholders = options.filter((option) => is(option, "placeholder", true));
      if (placeholders.length === 0) return false;
      return (
        options[0] !== placeholders[0] || placeholders.length > 1 || is(use, "required", false)
      );
    },
  },
  "select/few-options": {
    instance: (use) => {
      const options = childrenOf(use, "option").filter((o) => !is(o, "placeholder", true));
      if (use.content.unknown || options.length < 2 || options.length > FEW) return false;
      return options.every((option) => {
        const label = option.props.get("label");
        return typeof label === "string" && label.trim().length <= SHORT;
      });
    },
  },
  "button/link-needs-href": {
    instance: (use) => is(use, "as", "a") && has(use, "href") === false,
  },
  "button/one-main-action": {
    view: (uses) =>
      uses.filter((use) => is(use, "variant", "solid") && is(use, "tone", "accent")).slice(1),
  },
  "field/placeholder-as-label": {
    // Only a placeholder that repeats the label: instructions in it are a matter of wording.
    instance: (use) => {
      const label = text(use, "label");
      return label !== undefined && label === text(use, "placeholder");
    },
  },
  "field/invalid-needs-message": {
    instance: (use) => is(use, "invalid", true) && has(use, "errorMessage") === false,
  },
  "field/number-type": {
    instance: (use) => is(use, "type", "number"),
  },
  "field/label-unique": {
    view: (uses) => {
      const seen = new Set<string>();
      return uses.filter((use) => {
        const label = text(use, "label");
        if (label === undefined) return false;
        if (seen.has(label)) return true;
        seen.add(label);
        return false;
      });
    },
  },
  "tabs/one-panel": {
    instance: (use) => !use.content.unknown && childrenOf(use, "tab-panel").length === 1,
  },
  "tabs/unique-values": {
    instance: (use) => {
      const values = childrenOf(use, "tab-panel")
        .map((panel) => panel.props.get("value"))
        .filter((value) => typeof value === "string");
      return new Set(values).size < values.length;
    },
  },
  "tab-panel/inside-tabs": { instance: outside("tabs") },
  "link/purpose": {
    instance: (use) => {
      const words = use.content.words.trim().replace(/\s+/g, " ").toLowerCase();
      return !use.content.unknown && VAGUE_LINKS.has(words.replace(/[.…:!]+$/, ""));
    },
  },
  "link/underline-in-text": {
    instance: (use) => use.parent?.spec.name === "text" && is(use, "underline", "hover"),
  },
  "card/no-nesting": { instance: (use) => inside(use, "card") },
  "card/section-title": {
    instance: (use) =>
      is(use, "as", "section") &&
      has(use, "title") === false &&
      !use.content.unknown &&
      !holds(use, "heading"),
  },
  "stack/form-action": {
    instance: (use) => is(use, "as", "form") && has(use, "action") === false,
  },
  "stack/landmark-name": {
    view: (uses) =>
      ["nav", "form"].flatMap((as) => {
        const landmarks = uses.filter((use) => is(use, "as", as));
        if (landmarks.length < 2) return [];
        return landmarks.filter(
          (use) => has(use, "aria-label") === false && has(use, "aria-labelledby") === false,
        );
      }),
  },
  "heading/one-h1": {
    view: (uses) => uses.filter((use) => is(use, "level", 1)).slice(1),
  },
  "heading/skipped-level": {
    // Uses arrive in the order of the file; an unknown level starts the count again.
    view: (uses) => {
      const skipped: Instance[] = [];
      let previous: number | undefined;
      for (const use of uses) {
        const level = current(use, "level");
        if (typeof level !== "number") {
          previous = undefined;
          continue;
        }
        if (previous !== undefined && level > previous + 1) skipped.push(use);
        previous = level;
      }
      return skipped;
    },
  },
  "dialog/alert-needs-actions": {
    instance: (use) =>
      is(use, "role", "alertdialog") &&
      is(use, "closeButton", false) &&
      !use.content.unknown &&
      !holds(use, "dialog-footer"),
  },
  "dialog/one-main-action": {
    instance: (use) =>
      childrenOf(use, "dialog-footer").some(
        (footer) =>
          childrenOf(footer, "button").filter((btn) => is(btn, "variant", "solid")).length > 1,
      ),
  },
  "menu/icon-only-needs-icon": {
    instance: (use) => is(use, "iconOnly", true) && has(use, "icon") === false,
  },
  "menu/not-for-navigation": {
    instance: (use) => {
      const items = childrenOf(use, "menu-item");
      return !use.content.unknown && items.length > 0 && items.every((item) => is(item, "as", "a"));
    },
  },
  "menu-item/link-needs-href": {
    instance: (use) => is(use, "as", "a") && has(use, "href") === false,
  },
  "popover/icon-only-needs-icon": {
    instance: (use) => is(use, "iconOnly", true) && has(use, "icon") === false,
  },
  "tooltip/not-on-disabled": {
    instance: (use) => {
      const trigger = use.children[0];
      return (
        use.source !== "html" &&
        trigger !== undefined &&
        is(trigger, "disabled", true) &&
        !is(trigger, "focusableWhenDisabled", true)
      );
    },
  },
  "tooltip/not-the-name": {
    instance: (use) => {
      const trigger = use.children[0];
      return use.source !== "html" && trigger !== undefined && unnamed(trigger);
    },
  },
  "tooltip/one-trigger": {
    instance: (use) => use.source !== "html" && !use.content.unknown && use.children.length !== 1,
  },
};

/** The spec rule ids this package checks. */
export const CHECKED_SPEC_RULES: readonly string[] = Object.keys(SPEC_RULES);

/** Spec rules that no file can show, each with the reason. A test requires every id here or above. */
export const NOT_CHECKABLE: Readonly<Record<string, string>> = {
  "checkbox/setting-applies-at-once":
    "Whether a setting applies at once or waits for a submit depends on the app's code, which markup and documents do not show.",
  "switch/stable-label":
    "A label that changes with the state changes at run time; a file holds one label.",
  "alert/says-the-tone":
    "Whether the title or text says what the tone means is a question of wording, not of markup.",
  "spinner/known-progress":
    "Whether the amount of work is known depends on the task the app runs, which a file does not show.",
  "avatar/decorative-next-to-name":
    "Whether the same name is shown next to the avatar depends on the layout around it, which a component's markup or a document rarely holds in one place.",
  "breadcrumbs/text-last":
    "The scanner sees the links inside breadcrumbs but not where plain text sits between them, so it cannot tell a text item in the middle from the last one.",
  "grid/content-not-layout":
    "Whether the items of a grid are alike (cards, tiles) or a column of unrelated sections is a judgment about the content, not something markup says.",
  "text/color-only":
    "Whether the words of a danger or success text already say what happened is a question of wording, not of markup.",
  "skeleton/busy-region":
    "The app sets aria-busy on the loading region while skeletons show and removes it after; a file shows one moment.",
  "dialog/trigger-needs-command":
    "A dialog can open from state or from a trigger button in another component or file, which a single file does not always hold.",
  "menu/one-radio-group-per-section":
    "Adjacent radio groups without a separator look the same in markup as one larger group; whether items belong together depends on their labels.",
  "popover/actions-belong-in-menu":
    "Whether a popover's buttons are a list of menu actions or controls with surrounding content is a judgment about the content.",
};

/** Runs the rules each component's spec declares on its uses. */
export function runSpecRules(uses: readonly Instance[], r: Reporter): void {
  const bySpec = new Map<string, Instance[]>();
  for (const use of uses) {
    const group = bySpec.get(use.spec.name) ?? [];
    group.push(use);
    bySpec.set(use.spec.name, group);
    for (const rule of use.spec.lint) {
      if (SPEC_RULES[rule.id]?.instance?.(use)) {
        r.push(rule.id, rule.level, use.offset, rule.message, use.path);
      }
    }
  }
  for (const group of bySpec.values()) {
    const spec = (group[0] as Instance).spec;
    for (const rule of spec.lint) {
      const view = SPEC_RULES[rule.id]?.view;
      if (!view) continue;
      for (const use of view(group))
        r.push(rule.id, rule.level, use.offset, rule.message, use.path);
    }
  }
}
