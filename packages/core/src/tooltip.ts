import type { OptionsOf, tooltip } from "@design-bedrock/specs";
import { type AnchoredController, mountAnchored, type OpenChangeHandler } from "./anchored.ts";
import { createId } from "./ids.ts";
import type { Placement } from "./placement.ts";
import { type Attrs, type Child, h, isVNode, passthrough, type VNode } from "./vnode.ts";

export type TooltipOptions = OptionsOf<typeof tooltip>;

/** Attributes a tooltip passes through unchanged; a test keeps it equal to the spec's list. */
export const TOOLTIP_PASSTHROUGH = ["id"] as const;

export type TooltipAttrs = Partial<Record<(typeof TOOLTIP_PASSTHROUGH)[number], string>>;

export const TOOLTIP_OPEN_DELAY = 500;
/** Time to move the pointer from the trigger onto the tooltip before it closes. */
const CLOSE_DELAY = 100;
/** Right after a tooltip closes, the next one opens without waiting. */
const WARM_TIME = 300;

/** An id list with one more id, as aria-describedby holds. */
export function addId(list: string | undefined, id: string): string {
  const ids = (list ?? "").split(" ").filter(Boolean);
  return ids.includes(id) ? ids.join(" ") : [...ids, id].join(" ");
}

/**
 * The <bd-tooltip> host around its trigger. A trigger given as a VNode gets aria-describedby
 * here; adapters with their own elements (React) add it before passing the trigger in.
 */
export function renderTooltip<C = never>(
  options: TooltipOptions,
  children: Child<C>[],
  extra?: TooltipAttrs,
): VNode<C> {
  const id = passthrough(TOOLTIP_PASSTHROUGH, extra).id ?? createId("tooltip");
  const attrs: Attrs = { class: "bd-tooltip", id, role: "tooltip", popover: "manual" };
  if (options.placement && options.placement !== "top") {
    attrs["data-bd-placement"] = options.placement;
  }
  if (typeof options.openDelay === "number" && options.openDelay !== TOOLTIP_OPEN_DELAY) {
    attrs["data-bd-open-delay"] = String(options.openDelay);
  }
  const triggers = children.map((child, index) =>
    index === 0 && isVNode(child) ? describedBy(child, id) : child,
  );
  const tip = h<C>("div", attrs, [options.content ?? ""], "root");
  return h<C>("bd-tooltip", { class: "bd-tooltip__host" }, [...triggers, tip], "host");
}

function describedBy<C>(node: VNode<C>, id: string): VNode<C> {
  return {
    ...node,
    attrs: { ...node.attrs, "aria-describedby": addId(node.attrs["aria-describedby"], id) },
  };
}

export interface TooltipMountOptions {
  placement?: Placement;
  openDelay?: number;
  onOpenChange?: OpenChangeHandler;
}

const lastClosed = new WeakMap<Document, number>();

/**
 * Wires a tooltip rendered by renderTooltip (WCAG 1.4.13): it opens after openDelay while a
 * pointer rests on the trigger and at once on keyboard focus; it stays while the pointer moves
 * onto it; it closes when the pointer or focus leaves, on a press on the trigger, and on Escape,
 * which closes nothing else.
 */
export function mountTooltip(host: Element, options: TooltipMountOptions = {}): AnchoredController {
  const tip = host.querySelector<HTMLElement>(".bd-tooltip");
  const trigger = Array.from(host.children).find((child) => child !== tip);
  if (!tip || !(trigger instanceof HTMLElement)) {
    throw new Error("mountTooltip needs the HTML of renderTooltip");
  }
  const doc = tip.ownerDocument;
  const win = doc.defaultView ?? globalThis;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const anchored = mountAnchored(tip, trigger, {
    placement:
      options.placement ?? (tip.getAttribute("data-bd-placement") as Placement | null) ?? "top",
    expands: false,
    transient: true,
    onOpenChange: options.onOpenChange,
    onToggle(open) {
      if (!open) lastClosed.set(doc, Date.now());
    },
  });
  const clear = () => {
    if (timer !== undefined) win.clearTimeout(timer);
    timer = undefined;
  };
  const later = (delay: number, run: () => void) => {
    clear();
    if (delay <= 0) run();
    else timer = win.setTimeout(run, delay);
  };
  const openDelay = () => {
    if (Date.now() - (lastClosed.get(doc) ?? Number.NEGATIVE_INFINITY) < WARM_TIME) return 0;
    const attribute = Number(tip.getAttribute("data-bd-open-delay"));
    return (
      options.openDelay ?? (tip.hasAttribute("data-bd-open-delay") ? attribute : TOOLTIP_OPEN_DELAY)
    );
  };

  const onEnter = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    if (event.currentTarget === tip) clear();
    else later(openDelay(), () => anchored.show("hover"));
  };
  const onLeave = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    later(CLOSE_DELAY, () => anchored.hide("hover"));
  };
  const onFocus = () => {
    if (!focusVisible(trigger)) return;
    clear();
    anchored.show("focus");
  };
  const onBlur = () => {
    clear();
    anchored.hide("blur");
  };
  const onPress = () => {
    clear();
    anchored.hide("trigger");
  };

  trigger.addEventListener("pointerenter", onEnter);
  trigger.addEventListener("pointerleave", onLeave);
  tip.addEventListener("pointerenter", onEnter);
  tip.addEventListener("pointerleave", onLeave);
  trigger.addEventListener("focusin", onFocus);
  trigger.addEventListener("focusout", onBlur);
  trigger.addEventListener("pointerdown", onPress);

  return {
    ...anchored,
    get open() {
      return anchored.open;
    },
    destroy() {
      clear();
      trigger.removeEventListener("pointerenter", onEnter);
      trigger.removeEventListener("pointerleave", onLeave);
      tip.removeEventListener("pointerenter", onEnter);
      tip.removeEventListener("pointerleave", onLeave);
      trigger.removeEventListener("focusin", onFocus);
      trigger.removeEventListener("focusout", onBlur);
      trigger.removeEventListener("pointerdown", onPress);
      anchored.destroy();
    },
  };
}

/** Focus from the keyboard; a click focuses buttons too, and that must not open the tooltip. */
function focusVisible(trigger: HTMLElement): boolean {
  const focused = trigger.ownerDocument.activeElement;
  if (!(focused instanceof HTMLElement)) return false;
  try {
    return focused.matches(":focus-visible");
  } catch {
    return true;
  }
}
