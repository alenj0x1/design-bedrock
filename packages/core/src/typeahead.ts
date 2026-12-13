export interface TypeaheadOptions {
  /** Milliseconds after which a new key starts a new search. 500 by default. */
  timeout?: number;
  /** The clock, in milliseconds; tests pass a fake one. */
  now?: () => number;
}

export interface Typeahead {
  /**
   * Adds a typed character and returns the index of the item to move to, or -1 when no label
   * matches. `current` is the item with focus, -1 for none.
   */
  type(char: string, labels: readonly string[], current: number): number;
  reset(): void;
}

/**
 * Typeahead for lists such as menus (WAI-ARIA APG): letters typed in quick succession match the
 * start of a label, after the current item and wrapping around; the same letter again cycles
 * through the items that start with it.
 */
export function createTypeahead(options: TypeaheadOptions = {}): Typeahead {
  const { timeout = 500, now = Date.now } = options;
  let buffer = "";
  let last = Number.NEGATIVE_INFINITY;

  return {
    type(char, labels, current) {
      const time = now();
      if (time - last > timeout) buffer = "";
      last = time;
      buffer += char.toLocaleLowerCase();
      const repeated = [...buffer].every((letter) => letter === buffer[0]);
      const search = repeated ? (buffer[0] as string) : buffer;
      // A new search starts after the current item; a longer one may stay on it.
      const start = search.length === 1 ? current + 1 : Math.max(current, 0);
      const count = labels.length;
      for (let offset = 0; offset < count; offset++) {
        const index = (((start + offset) % count) + count) % count;
        const label = (labels[index] ?? "").trim().toLocaleLowerCase();
        if (label.startsWith(search)) return index;
      }
      return -1;
    },
    reset() {
      buffer = "";
      last = Number.NEGATIVE_INFINITY;
    },
  };
}
