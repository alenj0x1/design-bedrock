import { announce, installInvokerShim, isInert } from "@design-bedrock/core";
import { defineElements } from "./elements.ts";
import { startFields } from "./field.ts";

const started = new WeakSet<Document | Element>();

/**
 * Starts the behavior that HTML alone cannot give, with listeners on `root` (the document by
 * default), so it works for elements added later too, such as those of a screen document, and
 * only for elements inside `root`: fields, inert and toggle buttons, the custom elements
 * (defineElements) and, where the browser lacks them, invoker commands. Safe to call more than
 * once per root, and nothing touches the DOM until it is called. Components that React or Angular
 * render get their behavior from their adapter: on such a page, start it only on the elements
 * that hold vanilla components (Angular's bdRender does this for its host). Never on a root and
 * one of its ancestors, or it runs twice.
 */
export function start(root: Document | Element = document): void {
  if (started.has(root)) return;
  started.add(root);
  const isDocument = root.nodeType === root.DOCUMENT_NODE;
  const doc = isDocument ? (root as Document) : (root.ownerDocument as Document);
  startFields(root);
  installInvokerShim(doc);
  if (doc.defaultView) defineElements(doc.defaultView as Window & typeof globalThis);
  // Capture runs before the app's own listeners: an inert button never reaches them.
  root.addEventListener("click", guardInertButtons, true);
  root.addEventListener("click", toggleButtons);
  root.addEventListener("change", clearIndeterminate);
  root.addEventListener("click", dismissAlerts);
  // Load errors do not bubble: only a capturing listener on an ancestor hears them.
  root.addEventListener("error", hideBrokenAvatars, true);
  watchIndeterminate(doc, isDocument ? doc.documentElement : (root as Element));
}

const INDETERMINATE = "data-bd-indeterminate";

/**
 * HTML has no attribute for a mixed checkbox, so data-bd-indeterminate sets the DOM property:
 * on the page now, on elements added later, and whenever the attribute changes.
 */
function watchIndeterminate(doc: Document, root: Element): void {
  const view = doc.defaultView;
  if (!view) return;
  const sync = (element: Element) => {
    if (element.tagName === "INPUT") {
      (element as HTMLInputElement).indeterminate = element.hasAttribute(INDETERMINATE);
    }
  };
  const syncTree = (root: Element) => {
    if (root.hasAttribute(INDETERMINATE)) sync(root);
    for (const element of root.querySelectorAll(`[${INDETERMINATE}]`)) sync(element);
  };
  syncTree(root);
  const observer = new view.MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") sync(record.target as Element);
      for (const node of record.addedNodes) {
        if (node.nodeType === 1) syncTree(node as Element);
      }
    }
  });
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributeFilter: [INDETERMINATE],
  });
}

/** A click clears the mixed state natively; the attribute follows, so the CSS does too. */
function clearIndeterminate(event: Event): void {
  const target = event.target;
  if (target instanceof Element && target.hasAttribute(INDETERMINATE)) {
    target.removeAttribute(INDETERMINATE);
  }
}

/** The close button of an alert fires bd-dismiss on it, then removes it unless cancelled. */
function dismissAlerts(event: Event): void {
  const button =
    event.target instanceof Element ? event.target.closest(".bd-alert__dismiss") : null;
  const alert = button?.closest(".bd-alert");
  if (!alert) return;
  const dismiss = new CustomEvent("bd-dismiss", { bubbles: true, cancelable: true });
  if (alert.dispatchEvent(dismiss)) alert.remove();
}

/** An avatar photo that fails to load is hidden, and the initials behind it show. */
function hideBrokenAvatars(event: Event): void {
  const target = event.target;
  if (target instanceof Element && target.matches("img.bd-avatar__image")) {
    target.setAttribute("hidden", "");
  }
}

function guardInertButtons(event: Event): void {
  const target = event.target instanceof Element ? event.target.closest(".bd-button") : null;
  if (target && isInert(target)) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}

/**
 * A .bd-button with aria-pressed flips it, unless the click was prevented (as an adapter's toggle
 * does to keep its value) or a bd-pressed-change listener cancels.
 */
function toggleButtons(event: Event): void {
  const target =
    event.target instanceof Element ? event.target.closest(".bd-button[aria-pressed]") : null;
  if (!target || event.defaultPrevented) return;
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
