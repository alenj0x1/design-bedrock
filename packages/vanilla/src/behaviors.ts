import { announce, isInert } from "@design-bedrock/core";
import { startFields } from "./field.ts";

const started = new WeakSet<Document>();

/**
 * Starts the behavior that HTML alone cannot give, with listeners on the document, so it works
 * for elements added later too, such as those of a screen document. Safe to call more than once,
 * and nothing touches the DOM until it is called. Not for pages where React or Angular render the
 * components: their adapters do this themselves.
 */
export function start(doc: Document = document): void {
  if (started.has(doc)) return;
  started.add(doc);
  startFields(doc);
  // Capture runs before the app's own listeners: an inert button never reaches them.
  doc.addEventListener("click", guardInertButtons, true);
  doc.addEventListener("click", toggleButtons);
}

function guardInertButtons(event: Event): void {
  const target = event.target instanceof Element ? event.target.closest(".bd-button") : null;
  if (target && isInert(target)) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}

/** A .bd-button with aria-pressed flips it, unless a bd-pressed-change listener cancels. */
function toggleButtons(event: Event): void {
  const target =
    event.target instanceof Element ? event.target.closest(".bd-button[aria-pressed]") : null;
  if (!target) return;
  const pressed = target.getAttribute("aria-pressed") !== "true";
  const change = new CustomEvent("bd-pressed-change", {
    bubbles: true,
    cancelable: true,
    detail: { pressed },
  });
  if (target.dispatchEvent(change)) target.setAttribute("aria-pressed", String(pressed));
}

/** Turns loading on or off on a button and, when it starts, says the label politely. */
export function setLoading(button: HTMLElement, loading: boolean, label = "Loading"): void {
  if (loading) {
    button.setAttribute("data-bd-loading", "");
    button.setAttribute("aria-disabled", "true");
    announce(label, button.ownerDocument);
  } else {
    button.removeAttribute("data-bd-loading");
    button.removeAttribute("aria-disabled");
  }
}
