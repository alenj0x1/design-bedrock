import { announce, isInert } from "@design-bedrock/core";
import { fieldElement } from "./field.ts";

const started = new WeakSet<Document>();

/** The custom elements of the components that need one, each made from the page's HTMLElement. */
const ELEMENTS: Record<string, (base: typeof HTMLElement) => CustomElementConstructor> = {
  "bd-field": fieldElement,
};

/**
 * Starts the behavior that HTML alone cannot give: listeners on the document, so it works for
 * elements added later too, and the custom elements (`<bd-field>`), each defined unless the page
 * already has one with its name. Safe to call more than once. Not for pages where React or
 * Angular render the components: their adapters do this themselves.
 */
export function start(doc: Document = document): void {
  if (started.has(doc)) return;
  started.add(doc);
  const view = doc.defaultView;
  if (view?.customElements) {
    for (const [name, make] of Object.entries(ELEMENTS)) {
      if (!view.customElements.get(name)) view.customElements.define(name, make(view.HTMLElement));
    }
  }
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
