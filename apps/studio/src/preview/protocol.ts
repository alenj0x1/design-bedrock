// What crosses between the Studio and its sandboxed preview: plain data, checked on arrival.
// No CSS, HTML, selectors or functions cross; the preview builds the theme itself.

export type PreviewMode = "light" | "dark";

/** A contrast pair to mark in the preview, by its token paths, or null to clear the mark. */
export type MarkPair = { foreground: string; background: string } | null;

export type ToPreview =
  | {
      type: "theme";
      seq: number;
      doc: unknown;
      mode: PreviewMode;
      lang: "en" | "es";
      reducedMotion: boolean;
    }
  | { type: "mark"; pair: MarkPair }
  /**
   * A screen document to show instead of the gallery, or null for the gallery. Plain JSON data:
   * the preview checks it with parseDocument before it renders anything.
   */
  | { type: "screen"; document: Record<string, unknown> | null };

export type FromPreview =
  | { type: "ready" }
  | { type: "applied"; seq: number; ms: number }
  | { type: "failed"; seq: number; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A color token path such as "color.accent.on-solid"; the preview only looks it up in its table. */
export function isColorPath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 64 &&
    /^color(?:\.[a-z0-9]+(?:-[a-z0-9]+)*){1,3}$/.test(value)
  );
}

export function readToPreview(value: unknown): ToPreview | null {
  if (!isRecord(value)) return null;
  if (value.type === "mark") {
    if (value.pair === null) return { type: "mark", pair: null };
    if (!isRecord(value.pair)) return null;
    const { foreground, background } = value.pair;
    if (!isColorPath(foreground) || !isColorPath(background)) return null;
    return { type: "mark", pair: { foreground, background } };
  }
  if (value.type === "screen") {
    const { document } = value;
    if (document === null) return { type: "screen", document: null };
    return isRecord(document) ? { type: "screen", document } : null;
  }
  if (value.type !== "theme") return null;
  const { seq, doc, mode, lang, reducedMotion } = value;
  if (typeof seq !== "number" || !Number.isSafeInteger(seq)) return null;
  if (mode !== "light" && mode !== "dark") return null;
  if (lang !== "en" && lang !== "es") return null;
  if (typeof reducedMotion !== "boolean") return null;
  return { type: "theme", seq, doc, mode, lang, reducedMotion };
}

export function readFromPreview(value: unknown): FromPreview | null {
  if (!isRecord(value)) return null;
  if (value.type === "ready") return { type: "ready" };
  if (typeof value.seq !== "number" || !Number.isSafeInteger(value.seq)) return null;
  if (value.type === "applied" && typeof value.ms === "number") {
    return { type: "applied", seq: value.seq, ms: value.ms };
  }
  if (value.type === "failed" && typeof value.message === "string") {
    return { type: "failed", seq: value.seq, message: value.message.slice(0, 300) };
  }
  return null;
}
