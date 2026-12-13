import "virtual:bedrock-preview.css";
import { SPECS } from "@design-bedrock/specs";
import { buildTheme } from "@design-bedrock/tokens";
import { mountDocument, start } from "@design-bedrock/vanilla";
import { showWebFonts } from "../fonts/faces.ts";
import type { WordsLang } from "../i18n/components.ts";
import { type ThemeDoc, webFontsOf } from "../state/theme-doc.ts";
import { gallery } from "./gallery.ts";
import { selectorFor } from "./marks.ts";
import { type FromPreview, type MarkPair, readToPreview } from "./protocol.ts";
import { galleryView } from "./view.ts";

// The theme's CSS goes into a constructed stylesheet: no <style> element, so the page's
// Content Security Policy keeps styles to files of this site, and @import is ignored.
const sheet = new CSSStyleSheet();
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

const root = document.documentElement;
const pane = document.querySelector("main") as HTMLElement;
const GROUPS = gallery(SPECS);

// The components behave as they do in a project: toggles flip, inert buttons ignore clicks.
start(document);
// Nothing in the preview leaves it: links and forms show what they do without navigating.
document.addEventListener("click", (event) => {
  if (event.target instanceof Element && event.target.closest("a[href]")) event.preventDefault();
});
document.addEventListener("submit", (event) => event.preventDefault());

let shownLang: WordsLang | null = null;
let rows: HTMLElement[] = [];
/** The screen document to show instead of the gallery, as it arrived, or null. */
let screen: unknown = null;
let shownScreen: string | null = null;

/** Builds the gallery in a language; building it again resets what the person changed in it. */
function render(lang: WordsLang) {
  root.lang = lang;
  if (screen !== null) {
    renderScreen();
    return;
  }
  if (shownLang === lang && shownScreen === null) return;
  pane.replaceChildren(...galleryView(GROUPS, lang, document));
  pane.classList.remove("pv-screen");
  shownLang = lang;
  shownScreen = null;
  rows = [...pane.querySelectorAll<HTMLElement>(".pv-matrix-wrap")];
  for (const row of rows) watchRow(row);
  updateFades();
}

/** Shows the screen document: checked here again with parseDocument, by mountDocument. */
function renderScreen() {
  const key = JSON.stringify(screen);
  if (key === shownScreen) return;
  const holder = document.createElement("div");
  try {
    mountDocument(holder, screen);
  } catch {
    // An invalid document never reaches the page; the last valid screen stays.
    return;
  }
  pane.replaceChildren(holder);
  pane.classList.add("pv-screen");
  shownScreen = key;
  shownLang = null;
  rows = [];
}

// Marks are outlines drawn in a layer over the page, so they never change an element's own
// outline, such as a focus ring that is itself the problem.
const layer = document.createElement("div");
layer.className = "pv-marks";
layer.setAttribute("aria-hidden", "true");
document.body.append(layer);
let marked: MarkPair = null;
let themed = false;
let revealPending = false;
const GAP = 4;

/** The part of an element that its scrolling container shows; null when none of it is shown. */
function visibleBox(element: HTMLElement): DOMRect | null {
  const box = element.getBoundingClientRect();
  const clip = element.closest(".pv-matrix-wrap")?.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return null;
  if (!clip) return box;
  const left = Math.max(box.left, clip.left);
  const right = Math.min(box.right, clip.right);
  return right - left < 1 ? null : new DOMRect(left, box.top, right - left, box.height);
}

function drawMarks() {
  const selector = marked ? selectorFor(marked.foreground, marked.background) : "";
  const elements = selector ? [...document.querySelectorAll<HTMLElement>(selector)] : [];
  const boxes = elements.map(visibleBox).filter((box) => box !== null);
  layer.replaceChildren(
    ...boxes.map((box) => {
      const mark = document.createElement("span");
      mark.className = "pv-mark";
      mark.style.setProperty("left", `${box.left + window.scrollX - GAP}px`);
      mark.style.setProperty("top", `${box.top + window.scrollY - GAP}px`);
      mark.style.setProperty("width", `${box.width + GAP * 2}px`);
      mark.style.setProperty("height", `${box.height + GAP * 2}px`);
      return mark;
    }),
  );
  return elements;
}

/** Draws the marks and, once the theme has laid the page out, brings the first one into view. */
function reveal() {
  const [first] = drawMarks();
  if (!revealPending || !themed || !first) return;
  revealPending = false;
  first.scrollIntoView({ block: "nearest", inline: "nearest" });
  drawMarks();
}

function mark(pair: MarkPair) {
  marked = pair;
  revealPending = pair !== null;
  reveal();
}

// A row wider than its pane scrolls sideways: it fades on the edge where more is hidden, and the
// wheel moves it until that edge, then scrolls the page as usual.
function updateFades() {
  for (const row of rows) {
    const end = row.scrollWidth - row.clientWidth - row.scrollLeft;
    row.classList.toggle("more-start", row.scrollLeft > 1);
    row.classList.toggle("more-end", end > 1);
  }
}
function watchRow(row: HTMLElement) {
  row.addEventListener("scroll", updateFades, { passive: true });
  row.addEventListener(
    "wheel",
    (event) => {
      if (event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const room =
        event.deltaY > 0 ? row.scrollWidth - row.clientWidth - row.scrollLeft : row.scrollLeft;
      if (room <= 1) return;
      event.preventDefault();
      row.scrollLeft += event.deltaY;
    },
    { passive: false },
  );
}
new ResizeObserver(updateFades).observe(document.body);

window.addEventListener("resize", drawMarks);
document.addEventListener("scroll", drawMarks, { capture: true, passive: true });

/** With reduced motion on, the theme's reduced-motion rules apply whatever the system says. */
function themeCss(css: string, reducedMotion: boolean): string {
  return reducedMotion ? css.replace("@media (prefers-reduced-motion: reduce)", "@media all") : css;
}

function reply(message: FromPreview) {
  // The Studio filters by source, and nothing here is secret; a sandboxed page cannot name
  // its parent's origin reliably, so the target is "*".
  window.parent.postMessage(message, "*");
}

window.addEventListener("message", (event) => {
  if (event.source !== window.parent) return;
  const message = readToPreview(event.data);
  if (!message) return;
  if (message.type === "mark") {
    mark(message.pair);
    return;
  }
  if (message.type === "screen") {
    screen = message.document;
    if (themed) render(root.lang === "es" ? "es" : "en");
    return;
  }
  const begin = performance.now();
  try {
    const { css } = buildTheme(message.doc);
    sheet.replaceSync(themeCss(css, message.reducedMotion));
    // A valid theme: the fonts it names are looked up in this page's own catalog.
    showWebFonts(webFontsOf(message.doc as ThemeDoc));
    root.dataset.bdMode = message.mode;
    root.toggleAttribute("data-pv-reduced", message.reducedMotion);
    render(message.lang);
    themed = true;
    updateFades();
    reveal();
    reply({
      type: "applied",
      seq: message.seq,
      ms: Math.round((performance.now() - begin) * 10) / 10,
    });
  } catch (error) {
    // The last valid theme stays on screen.
    reply({ type: "failed", seq: message.seq, message: String((error as Error).message ?? error) });
  }
});

reply({ type: "ready" });
