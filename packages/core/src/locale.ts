/** A valid BCP 47 tag, or undefined (the runtime's default) for null, empty or invalid input. */
export function safeLocale(locale: string | null | undefined): string | undefined {
  if (!locale) return undefined;
  try {
    return Intl.getCanonicalLocales(locale)[0];
  } catch {
    return undefined;
  }
}

/** Intl objects are slow to build: one per locale, shared by every render. */
function cached<T>(make: (locale: string | undefined) => T): (locale: string | undefined) => T {
  const cache = new Map<string, T>();
  return (locale) => {
    const key = locale ?? "";
    let value = cache.get(key);
    if (value === undefined) {
      // Documents choose locales, so the cache must not grow without end.
      if (cache.size >= 32) cache.clear();
      value = make(locale);
      cache.set(key, value);
    }
    return value;
  };
}

export const percentFormat = cached(
  (locale) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }),
);

export const graphemes = cached((locale) =>
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(locale, { granularity: "grapheme" })
    : undefined,
);
