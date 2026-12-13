import type { badge, OptionsOf } from "@design-bedrock/specs";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type BadgeOptions = OptionsOf<typeof badge>;

/** Attributes a badge passes through unchanged; a test keeps it equal to the spec's list. */
export const BADGE_PASSTHROUGH = ["id", "title"] as const;

export type BadgeAttrs = Partial<Record<(typeof BADGE_PASSTHROUGH)[number], string>>;

export function badgeAttrs(options: BadgeOptions, extra?: BadgeAttrs): Attrs {
  const attrs: Attrs = { class: "bd-badge" };
  if (options.tone && options.tone !== "neutral") attrs["data-bd-tone"] = options.tone;
  if (options.variant && options.variant !== "soft") attrs["data-bd-variant"] = options.variant;
  if (options.size && options.size !== "md") attrs["data-bd-size"] = options.size;
  return { ...attrs, ...passthrough(BADGE_PASSTHROUGH, extra) };
}

export function renderBadge<C = never>(
  options: BadgeOptions,
  children: Child<C>[],
  extra?: BadgeAttrs,
): VNode<C> {
  return h("span", badgeAttrs(options, extra), children, "root");
}
