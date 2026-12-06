import { decodeLink, encodeLink, LinkError } from "@design-bedrock/link";
import { parseTheme, TokenError } from "@design-bedrock/tokens";
import type { ThemeDoc } from "./theme-doc.ts";

export type ViewMode = "light" | "dark" | "both";
export type PreviewView = "components" | "tokens" | "contrast";

/** What the fragment holds besides the theme: the view (`v`), the mode (`m`) and the language (`l`). */
export interface FragmentView {
  view?: PreviewView;
  mode?: ViewMode;
  lang?: "en" | "es";
}

const MODES: readonly ViewMode[] = ["light", "dark", "both"];
const VIEWS: readonly PreviewView[] = ["components", "tokens", "contrast"];

export function readView(hash: string): FragmentView {
  const view: FragmentView = {};
  for (const part of hash.replace(/^#/, "").split("&")) {
    const [key, value] = part.split("=", 2);
    if (key === "v" && VIEWS.includes(value as PreviewView)) view.view = value as PreviewView;
    if (key === "m" && MODES.includes(value as ViewMode)) view.mode = value as ViewMode;
    if (key === "l" && (value === "en" || value === "es")) view.lang = value;
  }
  return view;
}

export function hasTheme(hash: string): boolean {
  return /(?:^#?|&)t=/.test(hash);
}

/** Why a link could not be opened, as plain text: the code says what went wrong, the detail how. */
export interface OpenFailure {
  code: string;
  detail: string;
}

/** Decodes and validates the theme in a fragment. A failure leaves the caller on its current theme. */
export async function readTheme(
  hash: string,
): Promise<{ doc: ThemeDoc } | { failure: OpenFailure }> {
  try {
    const { theme } = await decodeLink(hash);
    parseTheme(theme);
    return { doc: theme as ThemeDoc };
  } catch (error) {
    if (error instanceof LinkError) return { failure: { code: error.code, detail: error.message } };
    const detail = error instanceof TokenError ? error.message : String(error);
    return { failure: { code: "invalid-theme", detail } };
  }
}

/** The fragment of a link to this theme; with a view, it also opens that view, mode and language. */
export async function writeFragment(doc: ThemeDoc, view?: Required<FragmentView>): Promise<string> {
  const param = await encodeLink({ theme: doc });
  if (!view) return `#${param}`;
  const shown = view.view === "components" ? "" : `&v=${view.view}`;
  return `#${param}${shown}&m=${view.mode}&l=${view.lang}`;
}

const STORAGE_KEY = "design-bedrock.studio.v1";

export interface Saved {
  doc?: ThemeDoc;
  mode?: ViewMode;
  lang?: "en" | "es";
}

/** What this browser kept from the last visit. Anything unreadable counts as nothing. */
export function loadSaved(): Saved {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (typeof value !== "object" || value === null) return {};
    const saved = value as Saved;
    const result: Saved = {};
    if (saved.doc !== undefined) {
      parseTheme(saved.doc);
      result.doc = saved.doc;
    }
    if (MODES.includes(saved.mode as ViewMode)) result.mode = saved.mode as ViewMode;
    if (saved.lang === "en" || saved.lang === "es") result.lang = saved.lang;
    return result;
  } catch {
    return {};
  }
}

export function save(saved: Saved): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Storage may be full or blocked; the theme still lives in the address bar.
  }
}
