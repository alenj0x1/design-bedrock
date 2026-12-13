// Fallback for the dialog closedby attribute (closedby="any" closes a modal on a click on its
// backdrop), which has Limited availability: it is missing in Safari. Expected retirement: not
// before 2029, two and a half years after it reaches every browser; then delete this file and
// let closedby do it.

/** Whether the browser closes the dialog on a backdrop click by itself. */
export function supportsClosedBy(dialog: HTMLDialogElement): boolean {
  return "closedBy" in dialog;
}

/**
 * Whether a press on a modal dialog landed on its ::backdrop: the event's target is the dialog
 * itself and the point is outside its box.
 */
export function isBackdropPress(dialog: HTMLDialogElement, event: MouseEvent): boolean {
  if (event.target !== dialog) return false;
  const box = dialog.getBoundingClientRect();
  return (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  );
}
