import type { OptionsOf, stack } from "@design-bedrock/specs";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type StackOptions = OptionsOf<typeof stack>;

/** Attributes a stack passes through unchanged; a test keeps it equal to the spec's list. */
export const STACK_PASSTHROUGH = ["id", "aria-label", "aria-labelledby"] as const;

export type StackAttrs = Partial<Record<(typeof STACK_PASSTHROUGH)[number], string>>;

const ELEMENTS = new Set(["div", "section", "header", "footer", "main", "nav", "form"]);

export function stackAttrs(options: StackOptions, extra?: StackAttrs): Attrs {
  const attrs: Attrs = { class: "bd-stack" };
  if (options.direction === "row") attrs["data-bd-direction"] = "row";
  if (options.gap && options.gap !== "4") attrs["data-bd-gap"] = options.gap;
  if (options.align && options.align !== "stretch") attrs["data-bd-align"] = options.align;
  if (options.justify && options.justify !== "start") attrs["data-bd-justify"] = options.justify;
  if (options.wrap) attrs["data-bd-wrap"] = "";
  const form: Attrs = {};
  if (options.as === "form") {
    if (options.action) form.action = options.action;
    if (options.method === "post") form.method = "post";
  }
  // Last, where React writes a form's action and method.
  return { ...attrs, ...passthrough(STACK_PASSTHROUGH, extra), ...form };
}

/** A flex column or row; with as="form", a form with its action and method. */
export function renderStack<C = never>(
  options: StackOptions,
  children: Child<C>[],
  extra?: StackAttrs,
): VNode<C> {
  const tag = options.as && ELEMENTS.has(options.as) ? options.as : "div";
  return h<C>(tag, stackAttrs(options, extra), children, "root");
}
