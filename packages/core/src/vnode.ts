/**
 * The DOM a component produces, as plain data: the one contract that every adapter renders. An
 * attribute that is present but empty (a boolean such as `disabled`) has the value "".
 */
export type Attrs = Record<string, string>;

export interface VNode<C = never> {
  tag: string;
  attrs: Attrs;
  children: Child<C>[];
  /** Names the part an adapter attaches handlers or refs to; never written to the DOM. */
  part?: string;
}

/** A child: an element, text, or a slot the adapter fills (such as React children). */
export type Child<C = never> = VNode<C> | string | C;

export const SVG_NS = "http://www.w3.org/2000/svg";

export function h<C = never>(
  tag: string,
  attrs: Attrs,
  children: Child<NoInfer<C>>[] = [],
  part?: string,
): VNode<C> {
  return part === undefined ? { tag, attrs, children } : { tag, attrs, children, part };
}

export function isVNode<C>(child: Child<C>): child is VNode<C> {
  return (
    typeof child === "object" &&
    child !== null &&
    "tag" in child &&
    "attrs" in child &&
    "children" in child
  );
}

/** Copies the attributes a spec lets through unchanged, skipping empty and unknown ones. */
export function passthrough(
  allowed: readonly string[],
  given: Readonly<Record<string, string | undefined>> | undefined,
): Attrs {
  const attrs: Attrs = {};
  if (!given) return attrs;
  for (const name of allowed) {
    const value = given[name];
    if (typeof value === "string" && value !== "") attrs[name] = value;
  }
  return attrs;
}
