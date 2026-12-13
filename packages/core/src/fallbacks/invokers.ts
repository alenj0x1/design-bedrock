// Fallback for invoker commands (commandfor and command on buttons), Baseline Newly available
// since December 2025. Expected retirement: June 2028, once they are Widely available; then
// delete this file and the call in vanilla's start().
//
// One click listener on the document does what the browser would: it fires a cancelable
// `command` event on the target and, unless it was cancelled, runs the built-in command.

import { hidePopover, showPopover, togglePopover } from "./popover.ts";

const installed = new WeakSet<Document>();

export function supportsInvokers(doc: Document): boolean {
  const button = doc.defaultView?.HTMLButtonElement;
  return button !== undefined && "commandForElement" in button.prototype;
}

/** Makes commandfor and command work where the browser lacks them. Safe to call more than once. */
export function installInvokerShim(doc: Document): void {
  if (installed.has(doc) || supportsInvokers(doc)) return;
  installed.add(doc);
  doc.addEventListener("click", (event) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const source = event.target.closest("button[commandfor]");
    if (!(source instanceof HTMLElement) || source.matches(":disabled")) return;
    const root = source.getRootNode() as Document | ShadowRoot;
    const target = root.getElementById(source.getAttribute("commandfor") ?? "");
    const command = (source.getAttribute("command") ?? "").toLowerCase();
    if (!target || !command) return;
    const commandEvent = new Event("command", { cancelable: true });
    Object.defineProperties(commandEvent, {
      command: { value: command },
      source: { value: source },
    });
    if (!target.dispatchEvent(commandEvent)) return;
    run(command, target, source);
  });
}

/** The built-in commands. Custom ones (starting with --) only fire the event. */
export function run(command: string, target: HTMLElement, source: HTMLElement): void {
  if (target.localName === "dialog") {
    const dialog = target as HTMLDialogElement;
    if (command === "show-modal" && !dialog.open) dialog.showModal();
    if (command === "close" && dialog.open) dialog.close((source as HTMLButtonElement).value);
    if (command === "request-close" && dialog.open) requestClose(dialog);
  }
  if (!target.hasAttribute("popover")) return;
  if (command === "toggle-popover") togglePopover(target, undefined, source);
  if (command === "show-popover") showPopover(target, source);
  if (command === "hide-popover") hidePopover(target);
}

/** dialog.requestClose(), or what it does: a cancelable cancel event, then close. */
function requestClose(dialog: HTMLDialogElement): void {
  const native = (dialog as { requestClose?: () => void }).requestClose;
  if (typeof native === "function") {
    native.call(dialog);
    return;
  }
  if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
}
