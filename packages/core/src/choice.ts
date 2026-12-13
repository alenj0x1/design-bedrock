import { type Attrs, type Child, h, isVNode, type VNode } from "./vnode.ts";

/**
 * Attributes React's server renderer writes last on an <input>, in this order. The core writes
 * them last too, so every adapter produces the same HTML.
 */
const INPUT_LAST = ["name", "checked", "value"] as const;

/** Input attributes in the order every adapter writes them. */
export function inputOrder(attrs: Attrs): Attrs {
  const out: Attrs = {};
  for (const [name, value] of Object.entries(attrs)) {
    if (!(INPUT_LAST as readonly string[]).includes(name)) out[name] = value;
  }
  for (const name of INPUT_LAST) if (attrs[name] !== undefined) out[name] = attrs[name];
  return out;
}

/** The optional texts linked to a control with aria-describedby. */
export interface Hints {
  description?: string | null | undefined;
  error?: string | null | undefined;
}

/** The ids for aria-describedby: any the caller passed, then the description and the error. */
export function hintIds(id: string | undefined, hints: Hints, given?: string): string | undefined {
  const ids: string[] = given ? [given] : [];
  if (hints.description) ids.push(`${id}-description`);
  if (hints.error) ids.push(`${id}-error`);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

/** A description or error needs an id to be linked; adapters create one when none is given. */
export function needsId(hints: Hints): boolean {
  return Boolean(hints.description || hints.error);
}

export interface ChoiceSpec {
  name: "checkbox" | "radio" | "switch";
  type: "checkbox" | "radio";
  role?: string;
  /** State attributes of the input, such as required or checked. */
  state: Attrs;
  size?: string | null | undefined;
  description?: string | null | undefined;
  error?: string | null | undefined;
}

/**
 * A native checkbox or radio wrapped in its label: `<label class="bd-<name>">` with the input,
 * the text, and the optional description and error. Passthrough attributes go on the input.
 */
export function renderChoice<C>(spec: ChoiceSpec, children: Child<C>[], extra: Attrs): VNode<C> {
  const { name, description, error } = spec;
  const { "aria-describedby": given, ...rest } = extra;
  const id = rest.id;
  if (needsId(spec) && !id) {
    throw new Error(`A ${name} with a description or an error needs an id`);
  }
  const hasLabel = children.length > 0;
  // With a description inside the <label>, the label element would name the input with it.
  const labelledBy = hasLabel && needsId(spec) ? `${id}-label` : undefined;

  const input: Attrs = { type: spec.type };
  if (spec.role) input.role = spec.role;
  Object.assign(input, { class: `bd-${name}__input` }, rest, spec.state);
  if (labelledBy) input["aria-labelledby"] = labelledBy;
  const described = hintIds(id, spec, given);
  if (described) input["aria-describedby"] = described;

  const root: Attrs = { class: `bd-${name}` };
  if (spec.size) root["data-bd-size"] = spec.size;

  const parts: Child<C>[] = [h<C>("input", inputOrder(input), [], "input")];
  if (hasLabel) {
    const attrs: Attrs = { class: `bd-${name}__label` };
    if (labelledBy) attrs.id = labelledBy;
    parts.push(h("span", attrs, children, "label"));
  }
  if (description) {
    parts.push(
      h("span", { class: `bd-${name}__description`, id: `${id}-description` }, [description]),
    );
  }
  if (error) parts.push(h("span", { class: `bd-${name}__error`, id: `${id}-error` }, [error]));
  return h("label", root, parts, "root");
}

/** The input element of a rendered choice. */
export function choiceInput<C>(node: VNode<C>): VNode<C> | undefined {
  return node.children.find((child): child is VNode<C> => isVNode(child) && child.part === "input");
}
