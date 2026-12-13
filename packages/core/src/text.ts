import type { OptionsOf, text } from "@design-bedrock/specs";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type TextOptions = OptionsOf<typeof text>;

/** Attributes a text passes through unchanged; a test keeps it equal to the spec's list. */
export const TEXT_PASSTHROUGH = ["id"] as const;

export type TextAttrs = Partial<Record<(typeof TEXT_PASSTHROUGH)[number], string>>;

const ELEMENTS = new Set(["p", "span", "small", "strong"]);

export function renderText<C = never>(
  options: TextOptions,
  children: Child<C>[],
  extra?: TextAttrs,
): VNode<C> {
  const attrs: Attrs = { class: "bd-text" };
  if (options.size && options.size !== "md") attrs["data-bd-size"] = options.size;
  if (options.tone && options.tone !== "default") attrs["data-bd-tone"] = options.tone;
  if (options.weight) attrs["data-bd-weight"] = options.weight;
  const tag = options.as && ELEMENTS.has(options.as) ? options.as : "p";
  return h<C>(tag, { ...attrs, ...passthrough(TEXT_PASSTHROUGH, extra) }, children, "root");
}
