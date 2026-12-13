import type { breadcrumbs, OptionsOf } from "@design-bedrock/specs";
import { type Child, h, isVNode, passthrough, type VNode } from "./vnode.ts";

export type BreadcrumbsOptions = OptionsOf<typeof breadcrumbs>;

/** Attributes breadcrumbs pass through unchanged; a test keeps it equal to the spec's list. */
export const BREADCRUMBS_PASSTHROUGH = ["id"] as const;

export type BreadcrumbsAttrs = Partial<Record<(typeof BREADCRUMBS_PASSTHROUGH)[number], string>>;

/**
 * Marks an item as the current page: text becomes a span, a link element gets the attribute.
 * Other slots (such as React elements) are returned as they are: their adapter marks them.
 */
export function markCurrent<C>(item: Child<C>): Child<C> {
  if (typeof item === "string") {
    return h<C>("span", { class: "bd-breadcrumbs__current", "aria-current": "page" }, [item]);
  }
  if (isVNode(item) && item.tag === "a" && item.attrs["aria-current"] === undefined) {
    return { ...item, attrs: { ...item.attrs, "aria-current": "page" } };
  }
  return item;
}

/** A breadcrumb trail: each item in a list item; the last one is the current page. */
export function renderBreadcrumbs<C = never>(
  options: BreadcrumbsOptions,
  items: Child<C>[],
  extra?: BreadcrumbsAttrs,
): VNode<C> {
  const last = items.length - 1;
  const listItems = items.map((item, i) =>
    h<C>("li", { class: "bd-breadcrumbs__item" }, [i === last ? markCurrent(item) : item]),
  );
  return h<C>(
    "nav",
    {
      class: "bd-breadcrumbs",
      "aria-label": options.label || "Breadcrumb",
      ...passthrough(BREADCRUMBS_PASSTHROUGH, extra),
    },
    [h<C>("ol", { class: "bd-breadcrumbs__list" }, listItems)],
    "root",
  );
}
