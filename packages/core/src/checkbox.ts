import type { checkbox, OptionsOf } from "@design-bedrock/specs";
import { renderChoice } from "./choice.ts";
import { type Attrs, type Child, passthrough, type VNode } from "./vnode.ts";

export type CheckboxOptions = OptionsOf<typeof checkbox>;

/** Attributes a checkbox passes to its input unchanged; a test keeps it equal to the spec's list. */
export const CHECKBOX_PASSTHROUGH = [
  "id",
  "name",
  "value",
  "form",
  "aria-label",
  "aria-describedby",
  "aria-controls",
] as const;

export type CheckboxAttrs = Partial<Record<(typeof CHECKBOX_PASSTHROUGH)[number], string>>;

/**
 * `<label class="bd-checkbox">` around a native checkbox. A description or an error needs
 * `extra.id`. `indeterminate` is written as data-bd-indeterminate: adapters set the property.
 */
export function renderCheckbox<C = never>(
  options: CheckboxOptions,
  children: Child<C>[],
  extra?: CheckboxAttrs,
): VNode<C> {
  const state: Attrs = {};
  if (options.required) state.required = "";
  if (options.disabled) state.disabled = "";
  if (options.invalid || options.error) state["aria-invalid"] = "true";
  if (options.indeterminate) state["data-bd-indeterminate"] = "";
  if (options.checked) state.checked = "";
  return renderChoice(
    {
      name: "checkbox",
      type: "checkbox",
      state,
      size: options.size,
      description: options.description,
      error: options.error,
    },
    children,
    passthrough(CHECKBOX_PASSTHROUGH, extra),
  );
}
