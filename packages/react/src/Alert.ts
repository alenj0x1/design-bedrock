import { type AlertAttrs, type AlertOptions, renderAlert } from "@design-bedrock/core";
import type { MouseEvent, ReactNode, Ref } from "react";
import { childList } from "./shared.ts";
import { toReact } from "./to-react.ts";

export type AlertProps = AlertOptions &
  AlertAttrs & {
    children?: ReactNode;
    /** The close button was pressed: remove the alert, and move focus somewhere sensible. */
    onDismiss?: (event: MouseEvent<HTMLButtonElement>) => void;
    ref?: Ref<HTMLDivElement>;
  };

/** An inline message; role=status or role=alert only when live is set. */
export function Alert(props: AlertProps): ReactNode {
  const { children, onDismiss, ref, ...rest } = props;
  const tree = renderAlert<ReactNode>(rest, childList(children), rest);
  return toReact(tree, { root: { ref }, dismiss: { onClick: onDismiss } });
}
