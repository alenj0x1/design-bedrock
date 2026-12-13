// Fallback for CSS anchor positioning (anchor-name, position-anchor, position-area,
// position-try-fallbacks), Baseline Newly available since January 2026. Expected retirement:
// July 2028, once it is Widely available; then delete this file and placement.ts, and keep only
// the anchor names.
//
// Without it the panel is placed by script: position: fixed at coordinates from
// computePosition (flip to the other side, then shift along the trigger), kept up to date while
// the page scrolls or resizes.

import { toIdent } from "../ids.ts";
import { computePosition, type Placement } from "../placement.ts";

export interface Anchor {
  /** Starts following the trigger; call it once the panel is shown. */
  start(): void;
  stop(): void;
  destroy(): void;
}

export function supportsAnchorPositioning(doc: Document): boolean {
  const css = doc.defaultView?.CSS;
  return typeof css?.supports === "function" && css.supports("anchor-name: --a");
}

/** Ties a panel to its trigger, natively when the browser can and by script when it cannot. */
export function mountAnchor(
  panel: HTMLElement,
  trigger: HTMLElement,
  placement: Placement,
): Anchor {
  const doc = panel.ownerDocument;
  if (supportsAnchorPositioning(doc)) {
    const name = toIdent(panel.id);
    trigger.style.setProperty("anchor-name", name);
    panel.style.setProperty("position-anchor", name);
    return {
      start() {},
      stop() {},
      destroy() {
        trigger.style.removeProperty("anchor-name");
        panel.style.removeProperty("position-anchor");
      },
    };
  }

  const win = doc.defaultView;
  const styleOf = (element: Element) => (win ?? globalThis).getComputedStyle(element);
  let frame = 0;
  let following = false;
  const update = () => {
    frame = 0;
    const offset = toPixels(styleOf(panel).getPropertyValue("--_bd-offset"), panel, styleOf);
    const { x, y } = computePosition({
      anchor: trigger.getBoundingClientRect(),
      floating: { width: panel.offsetWidth, height: panel.offsetHeight },
      viewport: {
        width: doc.documentElement.clientWidth,
        height: doc.documentElement.clientHeight,
      },
      placement,
      offset,
      dir: styleOf(trigger).direction === "rtl" ? "rtl" : "ltr",
    });
    panel.style.setProperty("position", "fixed");
    panel.style.setProperty("inset", "auto");
    panel.style.setProperty("margin", "0");
    panel.style.setProperty("left", `${x}px`);
    panel.style.setProperty("top", `${y}px`);
    panel.style.removeProperty("visibility");
  };
  const schedule = () => {
    if (!frame && win) frame = win.requestAnimationFrame(update);
  };
  // Hidden until placed, so it never shows a frame in the middle of the screen.
  const hideUntilPlaced = (event: Event) => {
    if ((event as Event & { newState?: string }).newState === "open") {
      panel.style.setProperty("visibility", "hidden");
    }
  };
  panel.addEventListener("beforetoggle", hideUntilPlaced);

  const stop = () => {
    if (frame && win) win.cancelAnimationFrame(frame);
    frame = 0;
    if (!following || !win) return;
    following = false;
    win.removeEventListener("scroll", schedule, { capture: true });
    win.removeEventListener("resize", schedule);
  };

  return {
    start() {
      update();
      if (following || !win) return;
      following = true;
      win.addEventListener("scroll", schedule, { capture: true, passive: true });
      win.addEventListener("resize", schedule, { passive: true });
    },
    stop,
    destroy() {
      stop();
      panel.removeEventListener("beforetoggle", hideUntilPlaced);
      for (const property of ["position", "inset", "margin", "left", "top", "visibility"]) {
        panel.style.removeProperty(property);
      }
    },
  };
}

/** A token length (px, rem or em, as the tokens write them) in pixels; 0 when it is not one. */
export function toPixels(
  value: string,
  element: Element,
  styleOf: (element: Element) => CSSStyleDeclaration,
): number {
  const match = /^\s*(-?[\d.]+)(px|rem|em)?\s*$/.exec(value);
  if (!match) return 0;
  const number = Number.parseFloat(match[1] ?? "");
  if (!Number.isFinite(number)) return 0;
  const unit = match[2] ?? "px";
  if (unit === "px") return number;
  const base = unit === "rem" ? element.ownerDocument.documentElement : element;
  return number * (Number.parseFloat(styleOf(base).fontSize) || 16);
}
