/**
 * Writes control characters (except tab and line feed), C1 controls and bidi overrides as
 * `\uXXXX`. Checked by code point, not with a regular expression: editing tools have saved
 * escapes in character classes as the invisible characters themselves.
 */
export function escapeUnsafe(text: string): string {
  let out = "";
  for (const c of text) {
    const code = c.codePointAt(0) ?? 0;
    const unsafe =
      (code < 0x20 && code !== 0x09 && code !== 0x0a) ||
      (code >= 0x7f && code <= 0x9f) ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069) ||
      code === 0x200e ||
      code === 0x200f ||
      code === 0x061c ||
      code === 0xfeff;
    out += unsafe ? `\\u${code.toString(16).padStart(4, "0")}` : c;
  }
  return out;
}

/** Turns offsets into 1-based lines and columns (columns count UTF-16 code units). */
export class Lines {
  readonly #starts: number[] = [0];

  constructor(source: string) {
    for (let i = 0; i < source.length; i++) {
      if (source.charCodeAt(i) === 0x0a) this.#starts.push(i + 1);
    }
  }

  at(offset: number): { line: number; column: number } {
    let low = 0;
    let high = this.#starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if ((this.#starts[mid] as number) <= offset) low = mid;
      else high = mid - 1;
    }
    return { line: low + 1, column: offset - (this.#starts[low] as number) + 1 };
  }
}

/** Edit distance, cut short once it passes `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(
        (previous[j] as number) + 1,
        (current[j - 1] as number) + 1,
        (previous[j - 1] as number) + cost,
      );
      current.push(value);
      if (value < best) best = value;
    }
    if (best > max) return max + 1;
    previous = current;
  }
  return previous[b.length] as number;
}

/**
 * The candidate closest to `name`, when it is close enough to be a typo. A prefix that every
 * name shares, such as `data-bd-`, does not count toward the length.
 */
export function closest(name: string, candidates: Iterable<string>): string | undefined {
  const prefix = /^(--_?bd-|data-bd-|bd-)/.exec(name)?.[0] ?? "";
  const strip = (text: string) =>
    (text.startsWith(prefix) ? text.slice(prefix.length) : text).toLowerCase();
  const lower = strip(name);
  const max = Math.max(1, Math.min(3, Math.floor(lower.length / 3)));
  let found: string | undefined;
  let best = max + 1;
  for (const candidate of candidates) {
    if (candidate.toLowerCase() === name.toLowerCase()) return candidate;
    const d = distance(lower, strip(candidate), max);
    if (d < best || (d === best && found !== undefined && candidate < found)) {
      best = d;
      found = candidate;
    }
  }
  return best <= max ? found : undefined;
}

/** "a, b or c" */
export function list(items: readonly string[], last = "or"): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${last} ${items.at(-1)}`;
}
