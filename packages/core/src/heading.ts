import type { heading, OptionsOf } from "@design-bedrock/specs";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type HeadingOptions = OptionsOf<typeof heading>;

/** Attributes a heading passes through unchanged; a test keeps it equal to the spec's list. */
export const HEADING_PASSTHROUGH = ["id"] as const;

export type HeadingAttrs = Partial<Record<(typeof HEADING_PASSTHROUGH)[number], string>>;

/** h1 to h6 from level (h2 when it is not one of them); size only changes the look. */
export function renderHeading<C = never>(
  options: HeadingOptions,
  children: Child<C>[],
  extra?: HeadingAttrs,
): VNode<C> {
  const level = options.level;
  const valid = typeof level === "number" && Number.isInteger(level) && level >= 1 && level <= 6;
  const attrs: Attrs = { class: "bd-heading" };
  if (options.size) attrs["data-bd-size"] = options.size;
  return h<C>(
    `h${valid ? level : 2}`,
    { ...attrs, ...passthrough(HEADING_PASSTHROUGH, extra) },
    children,
    "root",
  );
}
