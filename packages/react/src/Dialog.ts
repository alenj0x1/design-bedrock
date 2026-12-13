import {
  type DialogAttrs,
  type DialogOptions,
  mountDialog,
  renderDialog,
  renderDialogFooter,
} from "@design-bedrock/core";
import { Children, isValidElement, type ReactNode, type Ref, useId } from "react";
import { type OpenProps, unwrap, useOverlay } from "./overlay.ts";
import { childList } from "./shared.ts";
import { toReact } from "./to-react.ts";

export type DialogProps = Omit<DialogOptions, "open"> &
  DialogAttrs &
  OpenProps & {
    /** The body; a DialogFooter among them becomes the footer. */
    children?: ReactNode;
    ref?: Ref<HTMLDialogElement>;
  };

/**
 * A native <dialog>, modal by default. Open it with `open` (controlled) or `defaultOpen`, or
 * from any button with commandfor={id} command="show-modal".
 */
export function Dialog(props: DialogProps): ReactNode {
  const { children, open: _open, defaultOpen, onOpenChange, ref, id, ...options } = props;
  const generated = useId();
  const { modal, closeOnEscape, closeOnOutsideClick } = options;
  const overlay = useOverlay(
    props,
    (host, change) =>
      mountDialog(host, {
        onOpenChange: change,
        ...(modal === undefined ? {} : { modal }),
        ...(closeOnEscape === undefined ? {} : { closeOnEscape }),
        ...(closeOnOutsideClick === undefined ? {} : { closeOnOutsideClick }),
      }),
    [modal, closeOnEscape, closeOnOutsideClick],
  );
  const body: ReactNode[] = [];
  let footer: ReactNode;
  for (const child of Children.toArray(children)) {
    const element = unwrap(child);
    if (isValidElement(element) && element.type === DialogFooter) footer = element;
    else body.push(child);
  }
  const tree = renderDialog<ReactNode>(
    { ...options, open: overlay.initialOpen },
    body,
    { id: id ?? generated },
    footer,
  );
  return toReact(tree, { host: { ref: overlay.host }, root: { ref } });
}

/** The row of actions at the bottom of a Dialog. */
export function DialogFooter(props: { children?: ReactNode }): ReactNode {
  return toReact(renderDialogFooter<ReactNode>(childList(props.children)));
}
