import { type ComponentSpec, quoted } from "@design-bedrock/specs";
import { type Knowledge, pascalCase, RUNTIME_ATTRIBUTES, SCOPES } from "./knowledge.ts";
import type { Reporter } from "./rules.ts";
import { closest, list } from "./text.ts";

/** A value the scanner cannot know, such as a JSX expression. */
export const DYNAMIC: unique symbol = Symbol("dynamic");
export type Value = string | number | boolean | null | typeof DYNAMIC;

/** What a component holds, for its accessible name. */
export interface Content {
  /** Text, or an element that names it (aria-label, alt), outside aria-hidden. */
  text: boolean;
  /** Something the scanner cannot see into, such as an expression. */
  unknown: boolean;
  /** The text it holds that the scanner can read. */
  words: string;
}

/** One use of a component, as its options: from HTML, JSX or a screen document. */
export interface Instance {
  spec: ComponentSpec;
  /** HTML shows only the options a spec reflects to an attribute of the root. */
  source: "html" | "jsx" | "document";
  /** Options and passthrough attributes that are set. */
  props: Map<string, Value>;
  /** Some props come from a spread the scanner cannot read. */
  open: boolean;
  content: Content;
  offset: number;
  path?: string;
  /**
   * The nearest component around it: null when there is none, undefined when the scanner cannot
   * know, as for JSX that a component returns (its caller places it).
   */
  parent?: Instance | null | undefined;
  /** The components whose nearest component is this one. */
  children: Instance[];
}

const CLASS = /^bd-[A-Za-z0-9_-]+$/;

/**
 * The component a class makes an element (`bd-button`), and the one whose attributes it may
 * carry: its own, or the owner of a part (`bd-field__counter` carries field's states).
 */
export function classOwner(
  token: string,
  k: Knowledge,
): { root?: ComponentSpec; owner?: ComponentSpec } {
  if (!token.startsWith("bd-")) return {};
  const rootSpec = k.byRootClass.get(token);
  if (rootSpec) return { root: rootSpec, owner: rootSpec };
  const [base = "", part] = token.slice(3).split("__");
  const spec = k.byName.get(base);
  if (!spec) return {};
  if (part === undefined) return { root: spec, owner: spec };
  return k.classes.has(token) ? { owner: spec } : {};
}

/** Checks one class name of an element or a selector. */
export function checkClass(token: string, offset: number, k: Knowledge, r: Reporter): void {
  if (!token.startsWith("bd-") || !CLASS.test(token)) return;
  if (k.classes.has(token)) {
    const spec = k.byRootClass.get(token);
    if (spec?.status === "deprecated") {
      r.add("component/deprecated", offset, `${spec.title} (${token}) is deprecated.`);
    }
    return;
  }
  const [base = "", part, ...rest] = token.slice(3).split("__");
  const spec = k.byName.get(base);
  if (spec && part !== undefined && rest.length === 0) {
    const parts = k.parts.get(spec.name) ?? [];
    const names = parts.map((p) => `bd-${spec.name}__${p}`);
    const guess = closest(token, names);
    const known =
      parts.length === 0
        ? `${spec.name} has no parts with a class`
        : `its parts are ${list(names, "and")}`;
    r.add(
      "class/unknown-part",
      offset,
      `${quoted(token)} is not a part of ${spec.name}: ${known}.${guess ? ` Did you mean ${quoted(guess)}?` : ""}`,
    );
    return;
  }
  const modifier = /^bd-([a-z0-9-]+?)--([A-Za-z0-9_-]+)$/.exec(token);
  const modified = modifier ? k.byName.get(modifier[1] as string) : undefined;
  if (modifier && modified) {
    r.add(
      "class/unknown",
      offset,
      `${quoted(token)} is not a class: options are attributes${modifierHint(modified, modifier[2] as string)}.`,
    );
    return;
  }
  const guess = closest(token, k.classes);
  r.add(
    "class/unknown",
    offset,
    `${quoted(token)} is not a design-bedrock class.${guess ? ` Did you mean ${quoted(guess)}?` : ""}`,
  );
}

/** "such as data-bd-variant="solid"" for a modifier that names an option value. */
function modifierHint(spec: ComponentSpec, modifier: string): string {
  for (const option of Object.values(spec.options)) {
    const reflect = option.reflect;
    if (!reflect || !("attribute" in reflect) || !reflect.attribute.startsWith("data-bd-")) {
      continue;
    }
    if (option.values?.includes(modifier)) {
      return `, such as ${reflect.attribute}="${modifier}"`;
    }
    if (option.type === "boolean" && reflect.attribute === `data-bd-${modifier}`) {
      return `, such as ${reflect.attribute}`;
    }
  }
  return " (data-bd-*)";
}

export interface AttributeUse {
  name: string;
  /** null: no value to compare, as in the selector `[data-bd-loading]`. */
  value: string | null | typeof DYNAMIC;
  offset: number;
  valueOffset: number;
}

/**
 * Checks a data-bd-* attribute against the components on the element. On an element (HTML, JSX)
 * an option without a component does nothing; in a selector it may match any component.
 */
export function checkAttribute(
  components: readonly ComponentSpec[],
  use: AttributeUse,
  where: "element" | "selector",
  k: Knowledge,
  r: Reporter,
): void {
  const name = use.name.toLowerCase();
  if (!name.startsWith("data-bd-")) return;
  for (const spec of components) {
    const meaning = k.attributes.get(spec.name)?.get(name);
    if (!meaning) continue;
    const option = meaning.option;
    if (!option) return;
    if (option.deprecated) {
      r.add(
        "option/deprecated",
        use.offset,
        `${name} (the ${meaning.key} option of ${spec.name}) is deprecated: ${option.deprecated}`,
      );
    }
    checkValue(name, option.type, option.values, option.deprecatedValues, use, r, option.default);
    return;
  }
  const scope = SCOPES[name];
  if (scope || RUNTIME_ATTRIBUTES.includes(name)) {
    checkValue(name, scope ? "enum" : "string", scope, undefined, use, r);
    return;
  }
  if (components.length > 0) {
    const own = [...(k.attributes.get(components[0]?.name as string)?.keys() ?? [])];
    const names = components.map((spec) => spec.name).join(" and ");
    const guess = closest(name, [
      ...components.flatMap((spec) => [...(k.attributes.get(spec.name)?.keys() ?? [])]),
      ...Object.keys(SCOPES),
    ]);
    const options = own.length > 0 ? ` (${list(own, "and")})` : "";
    r.add(
      "option/unknown",
      use.offset,
      `${quoted(name)} is not an option of ${names}${options}.${guess ? ` Did you mean ${quoted(guess)}?` : ""}`,
    );
    return;
  }
  const values = k.anyAttribute.get(name);
  if (values === undefined) {
    const guess = closest(name, k.anyAttribute.keys());
    r.add(
      "option/unknown",
      use.offset,
      `${quoted(name)} is not a design-bedrock attribute.${guess ? ` Did you mean ${quoted(guess)}?` : ""}`,
    );
    return;
  }
  if (where === "element") {
    const owners = k.specs
      .filter((spec) => k.attributes.get(spec.name)?.has(name))
      .map((spec) => `bd-${spec.name}`);
    r.add(
      "option/unknown",
      use.offset,
      `${name} does nothing here: the element has no component class (${list(owners)}).`,
    );
    return;
  }
  if (values) checkValue(name, "enum", [...values], undefined, use, r);
}

function checkValue(
  name: string,
  type: string,
  values: readonly string[] | undefined,
  deprecated: Readonly<Record<string, string>> | undefined,
  use: AttributeUse,
  r: Reporter,
  defaultValue?: unknown,
): void {
  const value = use.value;
  if (value === null || value === DYNAMIC) return;
  if (type === "boolean") {
    if (defaultValue !== true && value.trim().toLowerCase() === "false") {
      r.add(
        "option/boolean-value",
        use.valueOffset,
        `${name}="false" still turns it on: the attribute counts whenever it is present. Leave it out to turn it off.`,
      );
    }
    return;
  }
  if (type !== "enum" || !values) return;
  if (!values.includes(value)) {
    const guess = closest(value, values);
    r.add(
      "option/unknown-value",
      use.valueOffset,
      `${quoted(value)} is not a value of ${name} (${list(values)}).${guess ? ` Did you mean ${quoted(guess)}?` : ""}`,
    );
    return;
  }
  const instead = deprecated?.[value];
  if (instead) {
    r.add(
      "option/deprecated-value",
      use.valueOffset,
      `${name}="${value}" is deprecated: ${instead}`,
    );
  }
}

/** Checks an option given as a prop (a React component or a screen document node). */
export function checkProp(
  spec: ComponentSpec,
  key: string,
  value: Value,
  offset: number,
  r: Reporter,
  path?: string,
): void {
  const option = spec.options[key];
  if (!option) return;
  const where = `${pascalCase(spec.name)} ${key}`;
  if (option.deprecated) {
    r.add("option/deprecated", offset, `${where} is deprecated: ${option.deprecated}`, path);
  }
  if (typeof value !== "string" || option.type !== "enum" || !option.values) return;
  if (!option.values.includes(value)) {
    const guess = closest(value, option.values);
    r.add(
      "option/unknown-value",
      offset,
      `${quoted(value)} is not a value of ${where} (${list(option.values)}).${guess ? ` Did you mean ${quoted(guess)}?` : ""}`,
      path,
    );
    return;
  }
  const instead = option.deprecatedValues?.[value];
  if (instead) {
    r.add("option/deprecated-value", offset, `${where}="${value}" is deprecated: ${instead}`, path);
  }
}

/** The options of a component element, read back from the attributes its spec reflects to. */
export function instanceFromAttributes(
  spec: ComponentSpec,
  tag: string,
  attributes: ReadonlyMap<string, Value>,
  open: boolean,
  content: Content,
  offset: number,
  source: "html" | "jsx",
): Instance {
  const props = new Map<string, Value>();
  for (const [key, option] of Object.entries(spec.options)) {
    const reflect = option.reflect;
    if (!reflect) continue;
    if ("element" in reflect) {
      if (option.values?.includes(tag)) props.set(key, tag);
      // A number written as the element: the level of h1 to h6.
      else if (option.type === "number" && /^h[1-6]$/.test(tag)) props.set(key, Number(tag[1]));
      continue;
    }
    if (!attributes.has(reflect.attribute)) continue;
    const value = attributes.get(reflect.attribute) as Value;
    if (option.type === "boolean" && value !== DYNAMIC) {
      props.set(
        key,
        option.default === true
          ? value !== "false"
          : reflect.attribute.startsWith("data-bd-") || value !== "false",
      );
    } else props.set(key, value);
  }
  for (const name of spec.passthrough) {
    if (attributes.has(name)) props.set(name, attributes.get(name) as Value);
  }
  return { spec, source, props, open, content, offset, children: [] };
}

/** role="button" on a div or span. */
export function checkRole(tag: string, role: Value | undefined, offset: number, r: Reporter): void {
  if ((tag === "div" || tag === "span") && typeof role === "string") {
    if (role.trim().toLowerCase() === "button") {
      r.add(
        "html/role-button",
        offset,
        `role="button" on a <${tag}>: use <button class="bd-button">, which brings focus, Enter and Space, and disabled for free.`,
      );
    }
  }
}
