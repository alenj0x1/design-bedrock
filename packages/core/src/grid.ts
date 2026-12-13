import type { grid, OptionsOf } from "@design-bedrock/specs";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type GridOptions = OptionsOf<typeof grid>;

/** Attributes a grid passes through unchanged; a test keeps it equal to the spec's list. */
export const GRID_PASSTHROUGH = ["id", "aria-label", "aria-labelledby"] as const;

export type GridAttrs = Partial<Record<(typeof GRID_PASSTHROUGH)[number], string>>;

export function gridAttrs(options: GridOptions, extra?: GridAttrs): Attrs {
  const attrs: Attrs = { class: "bd-grid" };
  const columns = options.columns;
  if (typeof columns === "number" && Number.isInteger(columns) && columns >= 1 && columns <= 12) {
    attrs["data-bd-columns"] = String(columns);
  }
  if (options.minColumnWidth && options.minColumnWidth !== "md") {
    attrs["data-bd-min-column-width"] = options.minColumnWidth;
  }
  if (options.gap && options.gap !== "4") attrs["data-bd-gap"] = options.gap;
  if (options.align && options.align !== "stretch") attrs["data-bd-align"] = options.align;
  return { ...attrs, ...passthrough(GRID_PASSTHROUGH, extra) };
}

/** Equal columns: as many as fit at the minimum width, up to `columns` when set. */
export function renderGrid<C = never>(
  options: GridOptions,
  children: Child<C>[],
  extra?: GridAttrs,
): VNode<C> {
  const tag = options.as === "section" ? "section" : "div";
  return h<C>(tag, gridAttrs(options, extra), children, "root");
}
