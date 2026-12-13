/**
 * The format of a component spec. A spec is plain data: it survives `JSON.stringify` unchanged
 * (a test checks it), so it is published as JSON for the Studio, agents and lint.
 */

export type Category = "actions" | "forms" | "overlays" | "navigation" | "structure" | "display";

export interface Reference {
  title: string;
  url: string;
}

/** A piece of the component's DOM. Its class is `.bd-<name>` for `root`, else `.bd-<name>__<part>`. */
export interface PartSpec {
  part: string;
  /** The elements it may be, or a pseudo-element such as `::after`. */
  element: string | readonly string[];
  role?: string;
  /** The option or state that makes it appear. */
  when?: string;
  description: string;
}

export type OptionType = "enum" | "boolean" | "string" | "number" | "url";

/**
 * How an option reaches the DOM: an attribute, the element itself, or nowhere (behavior only).
 * `behavior: true` marks an attribute that only scripts read, so the CSS does not style it.
 * `component` names a nested component that carries the attribute and styles it, such as the
 * button that opens a menu.
 */
export type Reflect =
  | { attribute: string; behavior?: true; component?: string }
  | { element: true }
  | null;

export interface OptionSpec {
  type: OptionType;
  values?: readonly string[];
  /** null: no value, so the option is off or follows the context (a size scope, for example). */
  default: string | number | boolean | null;
  reflect: Reflect;
  /** The option only applies together with these option values. */
  requires?: Readonly<Record<string, string>>;
  /** Its default can be changed in the theme's `behavior` section. */
  themeable?: boolean;
  /** Text shown to people: translatable. */
  i18n?: boolean;
  /** The option is required in a document. */
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  maxLength?: number;
  description: string;
  valueDescriptions?: Readonly<Record<string, string>>;
  /** The option is on its way out: what to use instead. Lint warns where it is used. */
  deprecated?: string;
  /** Values on their way out, each with what to use instead. Lint warns where they are used. */
  deprecatedValues?: Readonly<Record<string, string>>;
}

/** How a state shows in the DOM, which is also what the CSS hooks on. */
export interface StateExpose {
  pseudo?: string;
  aria?: Readonly<Record<string, string>>;
  data?: string;
  attribute?: string;
}

export interface StateSpec {
  name: string;
  expose: StateExpose;
  media?: string;
  description: string;
}

export interface EventSpec {
  /** DOM name without the `bd-` prefix, such as `pressed-change`; native events keep their name. */
  name: string;
  native?: boolean;
  cancelable?: boolean;
  detail?: Readonly<Record<string, string>>;
  description: string;
}

export interface KeySpec {
  keys: readonly string[];
  action: string;
  native?: boolean;
}

export interface AriaSpec {
  role: string;
  name: string;
  notes: readonly string[];
}

export type ComponentTokenType = "color" | "dimension" | "fontWeight" | "number" | "duration";

/**
 * A component token: `--bd-<component>-<name with dots as dashes>`. Not declared by default; the
 * component falls back to `fallback`, a global token path or the keyword `transparent`.
 */
export interface ComponentTokenSpec {
  name: string;
  type: ComponentTokenType;
  fallback: string;
  description: string;
}

/**
 * A color pair the component draws, checked by every theme build in both modes. Names are the
 * component's own color tokens, such as `button.pressed-fg` (its fallback when the theme does not
 * set it), or global token paths such as `color.bg.canvas`.
 */
export interface ContrastPairSpec {
  foreground: string;
  backgrounds: readonly string[];
  /** WCAG 2 ratio the pair must reach: 4.5 for text, 3 for the parts of a control. */
  minimum: number;
}

/** A node of a screen document: text, or a component with props and children. */
export type DocumentNode = string | ComponentNode;

export interface ComponentNode {
  component: string;
  props?: Readonly<Record<string, string | number | boolean | null>>;
  children?: readonly DocumentNode[];
}

export interface ExampleSpec {
  id: string;
  title: string;
  tree: ComponentNode;
}

export interface LintRuleSpec {
  id: string;
  level: "error" | "warning";
  message: string;
}

export interface ComponentSpec {
  specVersion: 1;
  /** kebab-case, unique: `.bd-<name>`, `<name>.css`, `<bd-name>` when there is a custom element. */
  name: string;
  /**
   * A child component that renders a part of another, such as a menu's items: its root is
   * `.bd-<component>__<part>` and its styles live in `<component>.css`.
   */
  partOf?: { component: string; part: string };
  title: string;
  status: "experimental" | "stable" | "deprecated";
  since: string;
  category: Category;
  /** One line, for lists and agents. */
  summary: string;
  /** When to use it and when not. */
  description: string;
  references: readonly Reference[];
  implementation: {
    /** `css`: classes and attributes only; `element`: a `<bd-name>` custom element adds behavior. */
    vanilla: "css" | "element";
    /** Platform elements and APIs it relies on. */
    native: readonly string[];
  };
  anatomy: readonly PartSpec[];
  /** What a document may put inside: `text`, `component:<name>`, or nothing when empty. */
  content: { children: readonly string[] };
  options: Readonly<Record<string, OptionSpec>>;
  /** HTML attributes a document or an adapter may pass to the root unchanged. */
  passthrough: readonly string[];
  states: readonly StateSpec[];
  events: readonly EventSpec[];
  keyboard: readonly KeySpec[];
  aria: AriaSpec;
  tokens: readonly ComponentTokenSpec[];
  /** The pairs of its color tokens a theme could make unreadable. */
  contrast?: readonly ContrastPairSpec[];
  motion: { transitions: string; reducedMotion: string };
  examples: readonly ExampleSpec[];
  lint: readonly LintRuleSpec[];
}

/** Keeps the literal types of a spec (option names and values) without `as const`. */
export function defineSpec<const T extends ComponentSpec>(spec: T): T {
  return spec;
}

/** The value type of each option of a spec, for adapter props. */
export type OptionsOf<T extends ComponentSpec> = {
  -readonly [K in keyof T["options"]]?: OptionValue<T["options"][K]>;
};

type OptionValue<O> = O extends { type: "enum"; values: readonly (infer V)[] }
  ? V
  : O extends { type: "boolean"; default: null }
    ? boolean | null
    : O extends { type: "boolean" }
      ? boolean
      : O extends { type: "number" }
        ? number
        : string;
