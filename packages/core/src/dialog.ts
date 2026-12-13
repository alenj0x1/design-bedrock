import type { dialog, OptionsOf } from "@design-bedrock/specs";
import type { OpenChangeHandler, OpenChangeReason, OverlayController } from "./anchored.ts";
import { renderButton } from "./button.ts";
import { isTopLayer, mountLayer, pressedLayer } from "./dismiss.ts";
import { isBackdropPress, supportsClosedBy } from "./fallbacks/closedby.ts";
import { renderIcon } from "./icon.ts";
import { createId } from "./ids.ts";
import type { Layer } from "./layer-stack.ts";
import { type Attrs, type Child, h, isVNode, passthrough, type VNode } from "./vnode.ts";

export type DialogOptions = OptionsOf<typeof dialog>;

/** Attributes a dialog passes through unchanged; a test keeps it equal to the spec's list. */
export const DIALOG_PASSTHROUGH = ["id"] as const;

export type DialogAttrs = Partial<Record<(typeof DIALOG_PASSTHROUGH)[number], string>>;

const FOOTER = "bd-dialog__footer";

/**
 * The closedby attribute for the dialog's options: "any" when an outside click closes it (which
 * implies Escape, as in the platform), "none" when nothing does, else the platform default.
 */
export function dialogClosedBy(options: DialogOptions): "any" | "closerequest" | "none" | null {
  const modal = options.modal !== false;
  const onEscape = options.closeOnEscape !== false;
  const outside = options.closeOnOutsideClick === true && options.role !== "alertdialog";
  if (outside) return "any";
  if (!onEscape) return "none";
  return modal ? null : "closerequest";
}

/** The attributes of the <dialog> element; an option at its default writes nothing. */
export function dialogAttrs(options: DialogOptions, id: string): Attrs {
  const attrs: Attrs = { class: "bd-dialog", id };
  if (options.role === "alertdialog") attrs.role = "alertdialog";
  attrs["aria-labelledby"] = `${id}-title`;
  if (options.description) attrs["aria-describedby"] = `${id}-description`;
  if (options.modal === false) attrs["data-bd-modal"] = "false";
  if (options.width && options.width !== "md") attrs["data-bd-width"] = options.width;
  const closedBy = dialogClosedBy(options);
  if (closedBy) attrs.closedby = closedBy;
  if (options.open) attrs.open = "";
  return attrs;
}

/** A child that is a dialog-footer, which goes after the body instead of inside it. */
export function isDialogFooter(child: Child<unknown>): boolean {
  return isVNode(child) && child.attrs.class === FOOTER;
}

/**
 * The <bd-dialog> host with its <dialog>: header (title and close button), body (description
 * and children) and, when given, the footer.
 */
export function renderDialog<C = never>(
  options: DialogOptions,
  children: Child<C>[],
  extra?: DialogAttrs,
  footer?: Child<C>,
): VNode<C> {
  const id = passthrough(DIALOG_PASSTHROUGH, extra).id ?? createId("dialog");
  const header: Child<C>[] = [
    h("h2", { class: "bd-dialog__title", id: `${id}-title` }, [options.title ?? ""]),
  ];
  if (options.closeButton !== false) {
    const close = renderButton({ variant: "ghost" }, [renderIcon({ name: "x" })], {
      "aria-label": options.closeLabel ?? "Close",
      commandfor: id,
      command: "close",
    });
    header.push({
      ...close,
      attrs: { ...close.attrs, class: "bd-button bd-dialog__close" },
      part: "close",
    });
  }
  const body: Child<C>[] = [];
  if (options.description) {
    body.push(
      h("p", { class: "bd-dialog__description", id: `${id}-description` }, [options.description]),
    );
  }
  body.push(...children);
  const parts: Child<C>[] = [
    h("header", { class: "bd-dialog__header" }, header),
    h("div", { class: "bd-dialog__body" }, body),
  ];
  if (footer !== undefined) parts.push(footer);
  const element = h<C>("dialog", dialogAttrs(options, id), parts, "root");
  return h<C>("bd-dialog", { class: "bd-dialog__host" }, [element], "host");
}

export function renderDialogFooter<C = never>(children: Child<C>[]): VNode<C> {
  return h("footer", { class: FOOTER }, children, "root");
}

export interface DialogMountOptions {
  modal?: boolean;
  closeOnEscape?: boolean;
  closeOnOutsideClick?: boolean;
  onOpenChange?: OpenChangeHandler;
}

/**
 * Wires a dialog rendered by renderDialog. The options default to what its attributes say.
 * A dialog that has the open attribute when mounted is reopened as a modal. Escape and a click
 * on the backdrop close it as configured, only when it is the top layer; focus goes back to the
 * control that opened it; each change the person makes reports its reason. setOpen is silent.
 */
export function mountDialog(host: Element, options: DialogMountOptions = {}): OverlayController {
  const dialog = (
    host.localName === "dialog" ? host : host.querySelector("dialog.bd-dialog")
  ) as HTMLDialogElement | null;
  if (!dialog) throw new Error("mountDialog needs the HTML of renderDialog");
  const doc = dialog.ownerDocument;
  const closedBy = dialog.getAttribute("closedby");
  const modal = options.modal ?? dialog.getAttribute("data-bd-modal") !== "false";
  const outside =
    options.closeOnOutsideClick ??
    (closedBy === "any" && dialog.getAttribute("role") !== "alertdialog");
  const onEscape = options.closeOnEscape ?? (outside || closedBy !== "none");

  let reason: OpenChangeReason | undefined;
  let silent = false;
  let wasOpen = false;
  let opener: HTMLElement | null = null;
  let pressedOutside = false;
  let removeLayer: (() => void) | undefined;

  const close = (why: OpenChangeReason) => {
    if (!dialog.open) return;
    reason = why;
    dialog.close();
  };
  const layer: Layer = {
    contains: (node) => node instanceof Node && dialog.contains(node),
    closeOnEscape: onEscape,
    // A modal's outside is its backdrop, whose presses land on the dialog itself: see below.
    closeOnOutside: outside && !modal,
    dismiss: (why) => close(why),
  };
  const show = () => {
    if (modal) dialog.showModal();
    else dialog.show();
  };

  const sync = () => {
    const open = dialog.open;
    if (open === wasOpen) return;
    wasOpen = open;
    if (open) {
      removeLayer = mountLayer(doc, layer);
      opener ??= focusedOutside(dialog);
    } else {
      removeLayer?.();
      removeLayer = undefined;
      const focused = doc.activeElement;
      if (opener?.isConnected && (!focused || focused === doc.body || dialog.contains(focused))) {
        opener.focus();
      }
      opener = null;
    }
    const why = reason ?? "programmatic";
    reason = undefined;
    if (silent) silent = false;
    else options.onOpenChange?.(open, why);
  };
  const observer = new (doc.defaultView ?? globalThis).MutationObserver(sync);
  observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });

  // Invoker commands, native or from the shim, say who opened or closed it.
  const onCommand = (event: Event) => {
    const { command, source } = event as Event & { command?: string; source?: Element | null };
    reason = command === "show-modal" ? "trigger" : "close-button";
    if (command === "show-modal" && source instanceof HTMLElement) opener = source;
  };
  const onPointerDown = (event: PointerEvent) => {
    pressedOutside = modal && isBackdropPress(dialog, event) && pressedLayer(doc) === layer;
    if (pressedOutside && outside) reason = "outside";
  };
  const onClick = (event: MouseEvent) => {
    const backdrop = pressedOutside && isBackdropPress(dialog, event);
    pressedOutside = false;
    // Where closedby works the browser has closed it already.
    if (backdrop && outside && isTopLayer(doc, layer) && !supportsClosedBy(dialog))
      close("outside");
    if (dialog.open && reason === "outside") reason = undefined;
  };
  dialog.addEventListener("command", onCommand);
  dialog.addEventListener("pointerdown", onPointerDown);
  dialog.addEventListener("click", onClick);

  if (dialog.open) {
    // The open attribute showed it in place, without the top layer: reopen it as a modal.
    if (modal && !isModal(dialog)) {
      dialog.close();
      show();
    }
    silent = true;
    sync();
  }

  return {
    get open() {
      return dialog.open;
    },
    setOpen(open) {
      if (open === dialog.open) return;
      silent = true;
      if (open) {
        opener = focusedOutside(dialog);
        show();
      } else {
        dialog.close();
      }
    },
    destroy() {
      observer.disconnect();
      dialog.removeEventListener("command", onCommand);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("click", onClick);
      removeLayer?.();
    },
  };
}

function isModal(dialog: HTMLDialogElement): boolean {
  try {
    return dialog.matches(":modal");
  } catch {
    return false;
  }
}

function focusedOutside(dialog: HTMLDialogElement): HTMLElement | null {
  const focused = dialog.ownerDocument.activeElement;
  return focused instanceof HTMLElement &&
    !dialog.contains(focused) &&
    focused !== focused.ownerDocument.body
    ? focused
    : null;
}
