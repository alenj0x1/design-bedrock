// What crosses between the Studio and its sandboxed preview: plain data, checked on arrival.
// No CSS, HTML or functions cross; the preview builds the theme itself.

export type PreviewMode = "light" | "dark";

export type ToPreview = {
  type: "theme";
  seq: number;
  doc: unknown;
  mode: PreviewMode;
  lang: "en" | "es";
  reducedMotion: boolean;
};

export type FromPreview =
  | { type: "ready" }
  | { type: "applied"; seq: number; ms: number }
  | { type: "failed"; seq: number; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readToPreview(value: unknown): ToPreview | null {
  if (!isRecord(value) || value.type !== "theme") return null;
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
