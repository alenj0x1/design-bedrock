import type { OptionsOf, spinner } from "@design-bedrock/specs";
import { type Attrs, h, passthrough, type VNode } from "./vnode.ts";

export type SpinnerOptions = OptionsOf<typeof spinner>;

/** Attributes a spinner passes through unchanged; a test keeps it equal to the spec's list. */
export const SPINNER_PASSTHROUGH = ["id"] as const;

export type SpinnerAttrs = Partial<Record<(typeof SPINNER_PASSTHROUGH)[number], string>>;

export function renderSpinner(options: SpinnerOptions, extra?: SpinnerAttrs): VNode {
  const attrs: Attrs = { class: "bd-spinner", role: "status" };
  if (options.size) attrs["data-bd-size"] = options.size;
  return h(
    "span",
    { ...attrs, ...passthrough(SPINNER_PASSTHROUGH, extra) },
    [h("span", { class: "bd-spinner__label" }, [options.label || "Loading"])],
    "root",
  );
}
