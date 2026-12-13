import { type Child, h, passthrough, type VNode } from "./vnode.ts";

/** Attributes a key passes through unchanged; a test keeps it equal to the spec's list. */
export const KBD_PASSTHROUGH = ["id", "title"] as const;

export type KbdAttrs = Partial<Record<(typeof KBD_PASSTHROUGH)[number], string>>;

/** A key, or a shortcut when its children are keys. */
export function renderKbd<C = never>(children: Child<C>[], extra?: KbdAttrs): VNode<C> {
  return h("kbd", { class: "bd-kbd", ...passthrough(KBD_PASSTHROUGH, extra) }, children, "root");
}
