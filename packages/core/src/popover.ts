import type { OptionsOf, popover } from "@design-bedrock/specs";
import {
  type AnchoredController,
  mountAnchored,
  type OpenChangeHandler,
  renderTrigger,
  triggerOf,
} from "./anchored.ts";
import { createId } from "./ids.ts";
import type { Placement } from "./placement.ts";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type PopoverOptions = OptionsOf<typeof popover>;

/** Attributes a popover passes through unchanged; a test keeps it equal to the spec's list. */
export const POPOVER_PASSTHROUGH = ["id"] as const;

export type PopoverAttrs = Partial<Record<(typeof POPOVER_PASSTHROUGH)[number], string>>;

/** The <bd-popover> host: trigger button, then the panel. */
export function renderPopover<C = never>(
  options: PopoverOptions,
  children: Child<C>[],
  extra?: PopoverAttrs,
): VNode<C> {
  const id = passthrough(POPOVER_PASSTHROUGH, extra).id ?? createId("popover");
  const trigger = renderTrigger(
    options,
    {
      id: `${id}-trigger`,
      "aria-expanded": String(options.open === true),
      "aria-controls": id,
      commandfor: id,
      command: "toggle-popover",
    },
    false,
  );
  const attrs: Attrs = { class: "bd-popover", id, popover: "auto" };
  if (options.placement && options.placement !== "bottom") {
    attrs["data-bd-placement"] = options.placement;
  }
  const panel = h<C>("div", attrs, children, "root");
  return h<C>("bd-popover", hostAttrs("bd-popover__host", options.size), [trigger, panel], "host");
}

/** The attributes of an overlay's host element: its class and the size scope. */
export function hostAttrs(className: string, size: string | null | undefined): Attrs {
  return size ? { class: className, "data-bd-size": size } : { class: className };
}

export interface PopoverMountOptions {
  placement?: Placement;
  onOpenChange?: OpenChangeHandler;
}

/**
 * Wires a popover rendered by renderPopover: placement next to the trigger, light dismiss with
 * Escape (focus back on the trigger) or a press outside, aria-expanded and open-change events.
 */
export function mountPopover(host: Element, options: PopoverMountOptions = {}): AnchoredController {
  const panel = host.querySelector<HTMLElement>(".bd-popover");
  if (!panel) throw new Error("mountPopover needs the HTML of renderPopover");
  const placement =
    options.placement ?? (panel.getAttribute("data-bd-placement") as Placement | null) ?? "bottom";
  return mountAnchored(panel, triggerOf(host, panel), {
    placement,
    expands: true,
    onOpenChange: options.onOpenChange,
  });
}
