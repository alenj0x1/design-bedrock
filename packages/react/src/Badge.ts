import { type BadgeAttrs, type BadgeOptions, renderBadge } from "@design-bedrock/core";
import type { ReactNode, Ref } from "react";
import { childList } from "./shared.ts";
import { toReact } from "./to-react.ts";

export type BadgeProps = BadgeOptions &
  BadgeAttrs & {
    children?: ReactNode;
    ref?: Ref<HTMLSpanElement>;
  };

/** A short status label. */
export function Badge(props: BadgeProps): ReactNode {
  const { children, ref, ...rest } = props;
  return toReact(renderBadge<ReactNode>(rest, childList(children), rest), { root: { ref } });
}
