import type { OptionsOf, switchSpec } from "@design-bedrock/specs";
import { renderChoice } from "./choice.ts";
import { type Attrs, type Child, passthrough, type VNode } from "./vnode.ts";

export type SwitchOptions = OptionsOf<typeof switchSpec>;

/** Attributes a switch passes to its input unchanged; a test keeps it equal to the spec's list. */
export const SWITCH_PASSTHROUGH = [
  "id",
  "name",
  "value",
  "form",
  "aria-label",
  "aria-describedby",
  "aria-controls",
] as const;

export type SwitchAttrs = Partial<Record<(typeof SWITCH_PASSTHROUGH)[number], string>>;

/** `<label class="bd-switch">` around a native checkbox with role="switch". */
export function renderSwitch<C = never>(
  options: SwitchOptions,
  children: Child<C>[],
  extra?: SwitchAttrs,
): VNode<C> {
  const state: Attrs = {};
  if (options.required) state.required = "";
  if (options.disabled) state.disabled = "";
  if (options.checked) state.checked = "";
  return renderChoice(
    {
      name: "switch",
      type: "checkbox",
      role: "switch",
      state,
      size: options.size,
      description: options.description,
    },
    children,
    passthrough(SWITCH_PASSTHROUGH, extra),
  );
}
