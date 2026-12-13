import { decodeLink, encodeLink, LinkError } from "@design-bedrock/link";
import { DocumentError, parseDocument, type ScreenDocument, SPECS } from "@design-bedrock/specs";
import { parseTheme, TokenError } from "@design-bedrock/tokens";
import { readScreen } from "./screen-doc.ts";
import type { ThemeDoc } from "./theme-doc.ts";

export type ViewMode = "light" | "dark" | "both";
export type PreviewView = "components" | "screens" | "tokens" | "contrast";

/** What the fragment holds besides the theme: the view (`v`), the mode (`m`) and the language (`l`). */
export interface FragmentView {
  view?: PreviewView;
  mode?: ViewMode;
  lang?: "en" | "es";
}

const MODES: readonly ViewMode[] = ["light", "dark", "both"];
const VIEWS: readonly PreviewView[] = ["components", "screens", "tokens", "contrast"];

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

/**
 * Decodes and validates the theme in a fragment, and the screen document when the link carries
 * one. A failure leaves the caller on its current theme and screen.
 */
export async function readTheme(
  hash: string,
): Promise<{ doc: ThemeDoc; screen?: ScreenDocument } | { failure: OpenFailure }> {
  try {
    const { theme, document } = await decodeLink(hash);
    parseTheme(theme);
    if (document === undefined) return { doc: theme as ThemeDoc };
    return { doc: theme as ThemeDoc, screen: parseDocument(document, SPECS) };
  } catch (error) {
    if (error instanceof LinkError) return { failure: { code: error.code, detail: error.message } };
    if (error instanceof DocumentError) {
      return { failure: { code: "invalid-document", detail: error.message } };
    }
    const detail = error instanceof TokenError ? error.message : String(error);
    return { failure: { code: "invalid-theme", detail } };
  }
}

/**
 * The fragment of a link to this theme, and to the screen when given; with a view, it also opens
 * that view, mode and language.
 */
export async function writeFragment(
  doc: ThemeDoc,
  view?: Required<FragmentView>,
  screen?: ScreenDocument,
): Promise<string> {
  const param = await encodeLink(
    screen
      ? { theme: doc, document: screen as unknown as Record<string, unknown> }
      : { theme: doc },
  );
  if (!view) return `#${param}`;
  const shown = view.view === "components" ? "" : `&v=${view.view}`;
  return `#${param}${shown}&m=${view.mode}&l=${view.lang}`;
}

const STORAGE_KEY = "design-bedrock.studio.v1";
/** This tab's own copy and the address it was made at: a reload keeps it, a new tab has none. */
const TAB_KEY = "design-bedrock.studio.tab.v1";

export interface Saved {
  doc?: ThemeDoc;
  screen?: ScreenDocument;
  mode?: ViewMode;
  lang?: "en" | "es";
  /**
   * The address fragment when this tab saved its copy: an edit may be newer than the address.
   * Kept per tab, so the same link opened in another tab is not mistaken for a reload.
   */
  hash?: string;
}

/**
 * Whether to open the theme in the address rather than the saved copy. The address follows edits
 * half a second late, so a reload just after an edit finds the old link: the saved copy made at
 * that address is newer. Any other link, such as one opened fresh, wins.
 */
export function linkWins(saved: Saved, hash: string): boolean {
  if (!hasTheme(hash)) return false;
  return saved.doc === undefined || saved.hash !== hash;
}

function read(storage: Storage, key: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(storage.getItem(key) ?? "{}");
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function validDoc(doc: unknown): doc is ThemeDoc {
  try {
    parseTheme(doc);
    return true;
  } catch {
    return false;
  }
}

/**
 * What this browser kept from the last visit: this tab's copy when it has one, else the newest
 * copy of any tab. Anything unreadable counts as nothing.
 */
export function loadSaved(): Saved {
  const result: Saved = {};
  try {
    const saved = read(localStorage, STORAGE_KEY);
    if (saved.doc !== undefined && validDoc(saved.doc)) result.doc = saved.doc;
    const screen = saved.screen === undefined ? null : readScreen(saved.screen);
    if (screen) result.screen = screen;
    if (MODES.includes(saved.mode as ViewMode)) result.mode = saved.mode as ViewMode;
    if (saved.lang === "en" || saved.lang === "es") result.lang = saved.lang;
    const tab = read(sessionStorage, TAB_KEY);
    if (typeof tab.hash === "string" && tab.hash.length <= 32_768 && validDoc(tab.doc)) {
      result.doc = tab.doc;
      const tabScreen = tab.screen === undefined ? null : readScreen(tab.screen);
      if (tabScreen) result.screen = tabScreen;
      result.hash = tab.hash;
    }
  } catch {
    // Storage may be blocked.
  }
  return result;
}

export function save(saved: Saved): void {
  const { hash, ...shared } = saved;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(shared));
    if (hash !== undefined) {
      sessionStorage.setItem(
        TAB_KEY,
        JSON.stringify({ doc: saved.doc, screen: saved.screen, hash }),
      );
    }
  } catch {
    // Storage may be full or blocked; the theme still lives in the address bar.
  }
}
