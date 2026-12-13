import {
  mountPopover,
  type PopoverAttrs,
  type PopoverOptions,
  renderPopover,
} from "@design-bedrock/core";
import { type ReactNode, type Ref, useId } from "react";
import { type OpenProps, useOverlay } from "./overlay.ts";
import { childList } from "./shared.ts";
import { toReact } from "./to-react.ts";

export type PopoverProps = Omit<PopoverOptions, "open"> &
  PopoverAttrs &
  OpenProps & {
    children?: ReactNode;
    ref?: Ref<HTMLDivElement>;
  };

/** A button and the non-modal panel it opens next to it. */
export function Popover(props: PopoverProps): ReactNode {
  const { children, open: _open, defaultOpen, onOpenChange, ref, id, ...options } = props;
  const generated = useId();
  const overlay = useOverlay(
    props,
    (host, change) => mountPopover(host, { onOpenChange: change }),
    [options.placement],
  );
  const tree = renderPopover<ReactNode>({ ...options, open: overlay.open }, childList(children), {
    id: id ?? generated,
  });
  return toReact(tree, { host: { ref: overlay.host }, root: { ref } });
}
