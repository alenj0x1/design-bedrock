const ATTRIBUTE = "data-bd-announcer";

/**
 * Says `text` through one shared polite live region, such as "Loading" when a button starts
 * loading. The text is set as text, never as HTML.
 */
export function announce(text: string, doc: Document = document): void {
  let region = doc.querySelector<HTMLElement>(`[${ATTRIBUTE}]`);
  if (!region) {
    region = doc.createElement("div");
    region.setAttribute(ATTRIBUTE, "");
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "true");
    region.className = "bd-sr-only";
    doc.body.append(region);
  }
  const target = region;
  // Clearing first makes screen readers repeat a message that did not change.
  target.textContent = "";
  setTimeout(() => {
    target.textContent = text;
  }, 50);
}
