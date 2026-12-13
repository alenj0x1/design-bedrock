export type Orientation = "horizontal" | "vertical";
export type Direction = "ltr" | "rtl";

export interface NavigationOptions {
  /** How many items there are. */
  count: number;
  /** Which arrows move: Left and Right, or Up and Down. Default horizontal. */
  orientation?: Orientation;
  /** Past the last item, go back to the first (and the other way). Default true. */
  loop?: boolean;
  /** In right-to-left text, Left moves forward. Default ltr. */
  dir?: Direction;
  /** Items the keyboard skips. */
  disabled?: (index: number) => boolean;
}

/**
 * The item a key moves to in a list such as a tab list: the arrows of the orientation, Home and
 * End, skipping disabled items. null when the key does not move, or no item is enabled.
 */
export function nextIndex(current: number, key: string, options: NavigationOptions): number | null {
  const { count, orientation = "horizontal", loop = true, dir = "ltr" } = options;
  const enabled = (index: number) => !options.disabled?.(index);
  const forward =
    orientation === "vertical" ? "ArrowDown" : dir === "rtl" ? "ArrowLeft" : "ArrowRight";
  const back = orientation === "vertical" ? "ArrowUp" : dir === "rtl" ? "ArrowRight" : "ArrowLeft";

  const scan = (from: number, step: 1 | -1, wrap: boolean): number | null => {
    for (let i = 1; i <= count; i++) {
      let index = from + step * i;
      if (index < 0 || index >= count) {
        if (!wrap) return null;
        index = (index + count) % count;
      }
      if (enabled(index)) return index;
    }
    return null;
  };

  if (count <= 0) return null;
  switch (key) {
    case forward:
      return scan(current, 1, loop) ?? (enabled(current) ? current : null);
    case back:
      return scan(current, -1, loop) ?? (enabled(current) ? current : null);
    case "Home":
      return scan(-1, 1, false);
    case "End":
      return scan(count, -1, false);
    default:
      return null;
  }
}

/** The text direction of an element, from the nearest dir attribute (ltr when none says rtl). */
export function directionOf(element: Element): Direction {
  const scope = element.closest("[dir]");
  return scope?.getAttribute("dir")?.toLowerCase() === "rtl" ? "rtl" : "ltr";
}

/** The scroll measures of a list, as an element has them. */
export interface ScrollBox {
  scrollLeft: number;
  scrollTop: number;
  scrollWidth: number;
  scrollHeight: number;
  clientWidth: number;
  clientHeight: number;
}

/**
 * Whether a scrolling list hides items before its start edge and past its end edge. In
 * right-to-left text scrollLeft runs from 0 to negative values, so the distance is absolute.
 */
export function overflowEdges(
  box: ScrollBox,
  orientation: Orientation = "horizontal",
): { start: boolean; end: boolean } {
  const vertical = orientation === "vertical";
  const max = vertical ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth;
  const position = Math.abs(vertical ? box.scrollTop : box.scrollLeft);
  return { start: position > 1, end: max - position > 1 };
}

/** Sets data-bd-overflow-start and -end on a list from its scroll position, for its edge fades. */
export function markOverflow(list: HTMLElement, orientation: Orientation = "horizontal"): void {
  const { start, end } = overflowEdges(list, orientation);
  list.toggleAttribute("data-bd-overflow-start", start);
  list.toggleAttribute("data-bd-overflow-end", end);
}

/**
 * Scrolls only the list (never the page, as scrollIntoView would) so `item` is fully in view,
 * clear of the list's scroll padding, where the edge fades are.
 */
export function revealInList(
  list: HTMLElement,
  item: Element,
  orientation: Orientation = "horizontal",
): void {
  if (typeof list.scrollTo !== "function") return;
  const outer = list.getBoundingClientRect();
  const inner = item.getBoundingClientRect();
  const style = list.ownerDocument.defaultView?.getComputedStyle(list);
  const vertical = orientation === "vertical";
  const pad =
    Number.parseFloat((vertical ? style?.scrollPaddingTop : style?.scrollPaddingLeft) ?? "") || 0;
  const before = (vertical ? inner.top - outer.top : inner.left - outer.left) - pad;
  const after = (vertical ? inner.bottom - outer.bottom : inner.right - outer.right) + pad;
  const delta = before < 0 ? before : after > 0 ? Math.min(after, before) : 0;
  if (delta === 0) return;
  if (vertical) list.scrollTo({ top: list.scrollTop + delta });
  else list.scrollTo({ left: list.scrollLeft + delta });
}

/**
 * Turns a vertical mouse wheel into sideways scrolling of a horizontal list, while it can still
 * move that way; at its edge the page scrolls as usual. Returns whether it scrolled.
 */
export function scrollByWheel(list: HTMLElement, event: WheelEvent, dir: Direction): boolean {
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || event.ctrlKey) return false;
  const { start, end } = overflowEdges(list, "horizontal");
  const delta =
    event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? list.clientWidth : 1);
  if ((delta > 0 && !end) || (delta < 0 && !start)) return false;
  list.scrollLeft += dir === "rtl" ? -delta : delta;
  return true;
}
