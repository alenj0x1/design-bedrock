import { type KbdAttrs, renderKbd } from "@design-bedrock/core";
import type { ReactNode, Ref } from "react";
import { childList } from "./shared.ts";
import { toReact } from "./to-react.ts";

export type KbdProps = KbdAttrs & {
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
};

/** A key, or a shortcut when its children are keys. */
export function Kbd(props: KbdProps): ReactNode {
  const { children, ref, ...rest } = props;
  return toReact(renderKbd<ReactNode>(childList(children), rest), { root: { ref } });
}
