import type { card, OptionsOf } from "@design-bedrock/specs";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type CardOptions = OptionsOf<typeof card>;

/** Attributes a card passes through unchanged; a test keeps it equal to the spec's list. */
export const CARD_PASSTHROUGH = ["id", "aria-label", "aria-labelledby"] as const;

export type CardAttrs = Partial<Record<(typeof CARD_PASSTHROUGH)[number], string>>;

const LEVELS = new Set([2, 3, 4, 5, 6]);

/** A card: the header with the title when there is one, the body, and the footer when given. */
export function renderCard<C = never>(
  options: CardOptions,
  children: Child<C>[],
  extra?: CardAttrs,
  footer?: Child<C>[],
): VNode<C> {
  const parts: VNode<C>[] = [];
  if (options.title) {
    const level = LEVELS.has(options.titleLevel ?? 3) ? (options.titleLevel ?? 3) : 3;
    parts.push(
      h<C>("div", { class: "bd-card__header" }, [
        h<C>(`h${level}`, { class: "bd-card__title" }, [options.title]),
      ]),
    );
  }
  parts.push(h<C>("div", { class: "bd-card__body" }, children));
  if (footer && footer.length > 0) parts.push(h<C>("div", { class: "bd-card__footer" }, footer));
  const tag = options.as === "section" || options.as === "article" ? options.as : "div";
  const attrs: Attrs = { class: "bd-card", ...passthrough(CARD_PASSTHROUGH, extra) };
  return h<C>(tag, attrs, parts, "root");
}
