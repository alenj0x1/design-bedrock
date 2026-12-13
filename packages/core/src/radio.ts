import type { OptionsOf, radio, radioGroup } from "@design-bedrock/specs";
import { choiceInput, hintIds, inputOrder, renderChoice } from "./choice.ts";
import { type Attrs, type Child, h, isVNode, passthrough, type VNode } from "./vnode.ts";

export type RadioOptions = OptionsOf<typeof radio>;
export type RadioGroupOptions = OptionsOf<typeof radioGroup>;

/** Attributes a radio passes to its input unchanged; a test keeps it equal to the spec's list. */
export const RADIO_PASSTHROUGH = ["id", "aria-label", "aria-describedby"] as const;
/** Attributes a radio group passes to its fieldset; a test keeps it equal to the spec's list. */
export const RADIO_GROUP_PASSTHROUGH = ["id", "form", "aria-describedby"] as const;

export type RadioAttrs = Partial<Record<(typeof RADIO_PASSTHROUGH)[number], string>>;
export type RadioGroupAttrs = Partial<Record<(typeof RADIO_GROUP_PASSTHROUGH)[number], string>>;

/** What a radio group gives each of its radios. */
export interface RadioGroupState {
  name?: string | undefined;
  /** The value of the checked radio. */
  value?: string | null | undefined;
  required?: boolean | undefined;
  invalid?: boolean | undefined;
}

/** The group's state written on a radio's input attributes. */
export function radioGroupInput(input: Attrs, group: RadioGroupState): Attrs {
  const attrs: Attrs = { ...input };
  if (group.required) attrs.required = "";
  if (group.invalid) attrs["aria-invalid"] = "true";
  if (group.name) attrs.name = group.name;
  if (group.value != null && group.value === input.value) attrs.checked = "";
  return inputOrder(attrs);
}

/** A radio with the group's state on its input; anything that is not a radio is returned as is. */
export function inRadioGroup<C>(child: Child<C>, group: RadioGroupState): Child<C> {
  if (!isVNode(child) || child.attrs.class !== "bd-radio") return child;
  const input = choiceInput(child);
  if (!input) return child;
  const patched = { ...input, attrs: radioGroupInput(input.attrs, group) };
  return { ...child, children: child.children.map((c) => (c === input ? patched : c)) };
}

/** `<label class="bd-radio">` around a native radio; `group` comes from its radio group. */
export function renderRadio<C = never>(
  options: RadioOptions,
  children: Child<C>[],
  extra?: RadioAttrs,
  group?: RadioGroupState,
): VNode<C> {
  const state: Attrs = {};
  if (options.disabled) state.disabled = "";
  if (options.value != null) state.value = options.value;
  const node = renderChoice(
    { name: "radio", type: "radio", state, description: options.description },
    children,
    passthrough(RADIO_PASSTHROUGH, extra),
  );
  return group ? (inRadioGroup(node, group) as VNode<C>) : node;
}

/**
 * A native `<fieldset class="bd-radio-group">` with its legend. Radios rendered by the core get
 * the group's name and state here; adapters with their own children (React) pass it down.
 */
export function renderRadioGroup<C = never>(
  options: RadioGroupOptions,
  children: Child<C>[],
  extra?: RadioGroupAttrs,
): VNode<C> {
  const { "aria-describedby": given, ...rest } = passthrough(RADIO_GROUP_PASSTHROUGH, extra);
  const id = rest.id;
  if ((options.description || options.error) && !id) {
    throw new Error("A radio group with a description or an error needs an id");
  }
  const attrs: Attrs = { class: "bd-radio-group" };
  if (options.orientation && options.orientation !== "vertical") {
    attrs["data-bd-orientation"] = options.orientation;
  }
  if (options.size) attrs["data-bd-size"] = options.size;
  if (options.disabled) attrs.disabled = "";
  Object.assign(attrs, rest);
  const described = hintIds(id, options, given);
  if (described) attrs["aria-describedby"] = described;

  const group: RadioGroupState = {
    name: options.name,
    value: options.value,
    required: options.required,
    invalid: Boolean(options.invalid || options.error),
  };
  const parts: Child<C>[] = [
    h("legend", { class: "bd-radio-group__legend" }, options.legend ? [options.legend] : []),
  ];
  if (options.description) {
    parts.push(
      h("p", { class: "bd-radio-group__description", id: `${id}-description` }, [
        options.description,
      ]),
    );
  }
  parts.push(
    h(
      "div",
      { class: "bd-radio-group__items" },
      children.map((child) => inRadioGroup(child, group)),
      "items",
    ),
  );
  if (options.error) {
    parts.push(h("p", { class: "bd-radio-group__error", id: `${id}-error` }, [options.error]));
  }
  return h("fieldset", attrs, parts, "root");
}
