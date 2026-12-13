// Fallback for the Popover API (popover attribute, showPopover, :popover-open), Baseline Newly
// available since January 2025. Expected retirement: July 2027, once it is Widely available;
// then delete this file and the `@supports not selector(:popover-open)` blocks in the CSS.
//
// Without the API the panel stays in the page: the CSS hides it until data-bd-popover-open is
// set, and places it with position: fixed and a z-index token instead of the top layer. Light
// dismiss comes from the layer stack, as it does with the API.

const OPEN = "data-bd-popover-open";

type PopoverElement = HTMLElement & {
  showPopover(options?: { source?: HTMLElement }): void;
};

/** Open fallback panels per document, to close the ones a newly opened auto panel replaces. */
const openPanels = new WeakMap<Document, Set<HTMLElement>>();

export function supportsPopover(element: HTMLElement): boolean {
  return typeof (element as Partial<PopoverElement>).showPopover === "function";
}

export function isPopoverOpen(element: HTMLElement): boolean {
  if (!supportsPopover(element)) return element.hasAttribute(OPEN);
  try {
    return element.matches(":popover-open");
  } catch {
    return false;
  }
}

/** Shows a popover. `source` is its trigger: a panel that holds it stays open. */
export function showPopover(element: HTMLElement, source?: HTMLElement): void {
  if (isPopoverOpen(element)) return;
  if (supportsPopover(element)) {
    // Browsers that do not know `source` ignore the argument.
    (element as PopoverElement).showPopover(source ? { source } : undefined);
    return;
  }
  if (!dispatchToggle(element, "beforetoggle", "closed", "open")) return;
  const doc = element.ownerDocument;
  let open = openPanels.get(doc);
  if (!open) {
    open = new Set();
    openPanels.set(doc, open);
  }
  if (element.getAttribute("popover") !== "manual") {
    for (const other of [...open]) {
      const ancestor = other.contains(element) || (source !== undefined && other.contains(source));
      if (!ancestor && other.getAttribute("popover") !== "manual") hidePopover(other);
    }
  }
  open.add(element);
  element.setAttribute(OPEN, "");
  dispatchToggle(element, "toggle", "closed", "open");
}

export function hidePopover(element: HTMLElement): void {
  if (!isPopoverOpen(element)) return;
  if (supportsPopover(element)) {
    element.hidePopover();
    return;
  }
  dispatchToggle(element, "beforetoggle", "open", "closed");
  openPanels.get(element.ownerDocument)?.delete(element);
  element.removeAttribute(OPEN);
  dispatchToggle(element, "toggle", "open", "closed");
}

export function togglePopover(element: HTMLElement, force?: boolean, source?: HTMLElement): void {
  const open = force ?? !isPopoverOpen(element);
  if (open) showPopover(element, source);
  else hidePopover(element);
}

/** A beforetoggle or toggle event as the API fires it, with oldState and newState. */
function dispatchToggle(
  element: HTMLElement,
  type: "beforetoggle" | "toggle",
  oldState: string,
  newState: string,
): boolean {
  const event = new Event(type, { cancelable: type === "beforetoggle" && newState === "open" });
  Object.defineProperties(event, {
    oldState: { value: oldState },
    newState: { value: newState },
  });
  return element.dispatchEvent(event);
}
