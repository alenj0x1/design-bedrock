import { type LinkAttrs, type LinkOptions, renderLink } from "@design-bedrock/core";
import type { MouseEvent, ReactNode, Ref } from "react";
import { childList } from "./children.ts";
import { toReact } from "./to-react.ts";

export type LinkProps = LinkOptions &
  LinkAttrs & {
    children?: ReactNode;
    onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
    ref?: Ref<HTMLAnchorElement>;
  };

/** A native <a href>; external links open in a new tab and say so. */
export function Link(props: LinkProps): ReactNode {
  const { children, onClick, ref, ...rest } = props;
  return toReact(renderLink<ReactNode>(rest, childList(children), rest), {
    root: { onClick, ref },
  });
}
