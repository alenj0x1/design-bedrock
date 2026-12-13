import type { OptionsOf, skeleton } from "@design-bedrock/specs";
import { type Attrs, h, passthrough, type VNode } from "./vnode.ts";

export type SkeletonOptions = OptionsOf<typeof skeleton>;

/** Attributes a skeleton passes through unchanged; a test keeps it equal to the spec's list. */
export const SKELETON_PASSTHROUGH = ["id"] as const;

export type SkeletonAttrs = Partial<Record<(typeof SKELETON_PASSTHROUGH)[number], string>>;

/** The most lines one skeleton draws, as in its spec. */
export const SKELETON_MAX_LINES = 12;

/** A whole number of lines from 1 to SKELETON_MAX_LINES. */
export function skeletonLines(lines: number | null | undefined): number {
  if (typeof lines !== "number" || !Number.isFinite(lines)) return 1;
  return Math.min(Math.max(Math.floor(lines), 1), SKELETON_MAX_LINES);
}

export function renderSkeleton(options: SkeletonOptions, extra?: SkeletonAttrs): VNode {
  const shape = options.shape ?? "text";
  const attrs: Attrs = { class: "bd-skeleton" };
  if (shape !== "text") attrs["data-bd-shape"] = shape;
  if (shape === "circle" && options.size) attrs["data-bd-size"] = options.size;
  attrs["aria-hidden"] = "true";
  const lines =
    shape === "text"
      ? Array.from({ length: skeletonLines(options.lines) }, () =>
          h("span", { class: "bd-skeleton__line" }),
        )
      : [];
  return h("div", { ...attrs, ...passthrough(SKELETON_PASSTHROUGH, extra) }, lines, "root");
}
