import {
  afterRenderEffect,
  DOCUMENT,
  inject,
  type ModelSignal,
  type OutputEmitterRef,
  untracked,
} from "@angular/core";
import {
  installInvokerShim,
  type OpenChangeHandler,
  type OpenChangeReason,
  type OverlayController,
} from "@design-bedrock/core";

/**
 * Shared overlay mounting for Dialog, Popover, Menu and Tooltip. Remounts in the browser when
 * tracked options change inside `mount`, and keeps `open` in step with the mounted controller.
 */
export function useOverlay(
  open: ModelSignal<boolean>,
  openReason: OutputEmitterRef<OpenChangeReason>,
  mount: (onOpenChange: OpenChangeHandler) => OverlayController,
): void {
  const doc = inject(DOCUMENT);
  let controller: OverlayController | undefined;
  afterRenderEffect((onCleanup) => {
    installInvokerShim(doc);
    const mounted = mount((next, reason) => {
      open.set(next);
      openReason.emit(reason);
    });
    controller = mounted;
    mounted.setOpen(untracked(open));
    onCleanup(() => {
      mounted.destroy();
      if (controller === mounted) controller = undefined;
    });
  });
  afterRenderEffect(() => {
    controller?.setOpen(open());
  });
}
