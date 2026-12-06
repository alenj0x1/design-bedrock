import { buildTheme } from "@design-bedrock/tokens";
import { type FromPreview, readToPreview } from "./protocol.ts";

// The theme's CSS goes into a constructed stylesheet: no <style> element, so the page's
// Content Security Policy keeps styles to files of this site, and @import is ignored.
const sheet = new CSSStyleSheet();
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

const root = document.documentElement;

/** English text is in the markup; Spanish is in data-es attributes. Both are set as text. */
function translate(lang: "en" | "es") {
  if (root.lang === lang) return;
  for (const element of document.querySelectorAll<HTMLElement>("[data-es]")) {
    element.dataset.en ??= element.textContent ?? "";
    element.textContent = lang === "es" ? (element.dataset.es ?? "") : element.dataset.en;
  }
  for (const element of document.querySelectorAll<HTMLElement>("[data-es-label]")) {
    element.dataset.enLabel ??= element.getAttribute("aria-label") ?? "";
    const label = lang === "es" ? element.dataset.esLabel : element.dataset.enLabel;
    element.setAttribute("aria-label", label ?? "");
  }
  for (const input of document.querySelectorAll<HTMLInputElement>("[data-es-value]")) {
    input.dataset.enValue ??= input.value;
    input.value = (lang === "es" ? input.dataset.esValue : input.dataset.enValue) ?? "";
  }
  root.lang = lang;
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
  const start = performance.now();
  try {
    const { css } = buildTheme(message.doc);
    sheet.replaceSync(css);
    root.dataset.bdMode = message.mode;
    root.classList.toggle("reduced", message.reducedMotion);
    translate(message.lang);
    reply({
      type: "applied",
      seq: message.seq,
      ms: Math.round((performance.now() - start) * 10) / 10,
    });
  } catch (error) {
    // The last valid theme stays on screen.
    reply({ type: "failed", seq: message.seq, message: String((error as Error).message ?? error) });
  }
});

reply({ type: "ready" });
