import type { divider, OptionsOf } from "@design-bedrock/specs";
import { type Attrs, h, passthrough, type VNode } from "./vnode.ts";

export type DividerOptions = OptionsOf<typeof divider>;

/** Attributes a divider passes through unchanged; a test keeps it equal to the spec's list. */
export const DIVIDER_PASSTHROUGH = ["id"] as const;

export type DividerAttrs = Partial<Record<(typeof DIVIDER_PASSTHROUGH)[number], string>>;

export function renderDivider(options: DividerOptions, extra?: DividerAttrs): VNode {
  const attrs: Attrs = { class: "bd-divider" };
  if (options.orientation === "vertical") attrs["aria-orientation"] = "vertical";
  return h("hr", { ...attrs, ...passthrough(DIVIDER_PASSTHROUGH, extra) }, [], "root");
}
