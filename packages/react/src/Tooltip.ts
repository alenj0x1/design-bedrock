import {
  addId,
  mountTooltip,
  renderTooltip,
  type TooltipAttrs,
  type TooltipOptions,
} from "@design-bedrock/core";
import { cloneElement, isValidElement, type ReactElement, type ReactNode, useId } from "react";
import { type OpenProps, unwrap, useOverlay } from "./overlay.ts";
import { toReact } from "./to-react.ts";

export type TooltipProps = Omit<TooltipOptions, "open"> &
  TooltipAttrs &
  OpenProps & {
    /** The trigger: one element that passes aria-describedby to its DOM, such as a Button. */
    children?: ReactElement<{ "aria-describedby"?: string }>;
  };

/** A short hint on hover or keyboard focus, linked to its trigger with aria-describedby. */
export function Tooltip(props: TooltipProps): ReactNode {
  const { children, open: _open, defaultOpen, onOpenChange, id, ...options } = props;
  const generated = useId();
  const tipId = id ?? generated;
  const { openDelay } = options;
  const overlay = useOverlay(
    props,
    (host, change) =>
      mountTooltip(host, {
        onOpenChange: change,
        ...(openDelay === undefined ? {} : { openDelay }),
      }),
    [openDelay, options.placement],
  );
  const child = unwrap(children);
  const trigger = isValidElement<{ "aria-describedby"?: string }>(child)
    ? cloneElement(child, { "aria-describedby": addId(child.props["aria-describedby"], tipId) })
    : child;
  const tree = renderTooltip<ReactNode>(options, [trigger], { id: tipId });
  return toReact(tree, { host: { ref: overlay.host } });
}
