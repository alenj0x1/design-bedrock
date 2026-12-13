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
