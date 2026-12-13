import { type ButtonAttrs, renderButton } from "./button.ts";
import { mountLayer } from "./dismiss.ts";
import { mountAnchor } from "./fallbacks/anchor.ts";
import { hidePopover, isPopoverOpen, showPopover } from "./fallbacks/popover.ts";
import { type IconName, renderIcon } from "./icon.ts";
import type { Layer } from "./layer-stack.ts";
import type { Placement } from "./placement.ts";
import type { Child, VNode } from "./vnode.ts";

/** Why an overlay opened or closed, as `detail.reason` of bd-open-change and in onOpenChange. */
export type OpenChangeReason =
  | "trigger"
  | "escape"
  | "outside"
  | "select"
  | "close-button"
  | "hover"
  | "focus"
  | "blur"
  | "programmatic";

export type OpenChangeHandler = (open: boolean, reason: OpenChangeReason) => void;

/** What a mount function returns: open or close without an open-change, and clean up. */
export interface OverlayController {
  readonly open: boolean;
  setOpen(open: boolean): void;
  destroy(): void;
}

export interface TriggerOptions {
  label?: string;
  icon?: IconName | null;
  iconOnly?: boolean;
  variant?: "solid" | "soft" | "outline" | "ghost";
}

/** The .bd-button that opens a menu or a popover. */
export function renderTrigger(
  options: TriggerOptions,
  attrs: ButtonAttrs,
  chevron: boolean,
): VNode<never> {
  const label = options.label ?? "";
  const children: Child[] = [];
  if (options.icon) children.push(renderIcon({ name: options.icon }));
  if (!options.iconOnly) {
    children.push(label);
    if (chevron) children.push(renderIcon({ name: "chevron-down" }));
  }
  const extra: ButtonAttrs = options.iconOnly ? { ...attrs, "aria-label": label } : attrs;
  const node = renderButton(options.variant ? { variant: options.variant } : {}, children, extra);
  return { ...node, part: "trigger" };
}

/** The trigger of a panel inside a host: the child that controls it. */
export function triggerOf(host: Element, panel: Element): HTMLElement {
  for (const child of host.children) {
    if (child !== panel && child.getAttribute("aria-controls") === panel.id) {
      return child as HTMLElement;
    }
  }
  throw new Error(`No trigger controls #${panel.id}`);
}

export interface AnchoredConfig {
  placement: Placement;
  /** Keeps aria-expanded on the trigger, and returns focus to it on Escape. */
  expands: boolean;
  transient?: boolean;
  onOpenChange?: OpenChangeHandler | undefined;
  /** Runs after the panel opened or closed, before onOpenChange. */
  onToggle?: (open: boolean) => void;
}

export interface AnchoredController extends OverlayController {
  show(reason: OpenChangeReason): void;
  hide(reason: OpenChangeReason, focusTrigger?: boolean): void;
}

/**
 * The behavior every anchored panel shares: placement next to the trigger, the layer that
 * Escape and outside presses reach, aria-expanded, and one open-change per change with its
 * reason. Changes made with setOpen are silent.
 */
export function mountAnchored(
  panel: HTMLElement,
  trigger: HTMLElement,
  config: AnchoredConfig,
): AnchoredController {
  const doc = panel.ownerDocument;
  const anchor = mountAnchor(panel, trigger, config.placement);
  let reason: OpenChangeReason | undefined;
  let silent = false;
  let wasOpen = false;
  let removeLayer: (() => void) | undefined;

  const hide = (why: OpenChangeReason, focusTrigger = false) => {
    if (!isPopoverOpen(panel)) return;
    reason = why;
    hidePopover(panel);
    if (focusTrigger) trigger.focus();
  };
  const show = (why: OpenChangeReason) => {
    if (isPopoverOpen(panel)) return;
    reason = why;
    showPopover(panel, trigger);
  };
  const layer: Layer = {
    contains: (node) => node instanceof Node && (panel.contains(node) || trigger.contains(node)),
    closeOnEscape: true,
    closeOnOutside: true,
    transient: config.transient === true,
    dismiss: (why) => hide(why, why === "escape" && config.expands),
  };

  // The browser fires toggle after the change (later, in a task), and may merge two changes.
  const sync = () => {
    const open = isPopoverOpen(panel);
    if (open === wasOpen) return;
    wasOpen = open;
    if (open) {
      removeLayer = mountLayer(doc, layer);
      anchor.start();
    } else {
      removeLayer?.();
      removeLayer = undefined;
      anchor.stop();
    }
    if (config.expands) trigger.setAttribute("aria-expanded", String(open));
    config.onToggle?.(open);
    const why = reason ?? "programmatic";
    reason = undefined;
    if (silent) silent = false;
    else config.onOpenChange?.(open, why);
  };
  // A click on the trigger runs its command after the listeners, so this comes first.
  const onTriggerClick = () => {
    reason = "trigger";
  };
  panel.addEventListener("toggle", sync);
  if (config.expands) trigger.addEventListener("click", onTriggerClick);

  const controller: AnchoredController = {
    get open() {
      return isPopoverOpen(panel);
    },
    setOpen(open) {
      if (open === isPopoverOpen(panel)) return;
      silent = true;
      if (open) showPopover(panel, trigger);
      else hidePopover(panel);
    },
    show,
    hide,
    destroy() {
      panel.removeEventListener("toggle", sync);
      trigger.removeEventListener("click", onTriggerClick);
      removeLayer?.();
      anchor.destroy();
    },
  };
  if (config.expands && trigger.getAttribute("aria-expanded") === "true") controller.setOpen(true);
  return controller;
}
