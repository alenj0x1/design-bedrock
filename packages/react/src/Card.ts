import { type CardAttrs, type CardOptions, renderCard } from "@design-bedrock/core";
import type { ReactNode, Ref } from "react";
import { childList } from "./children.ts";
import { toReact } from "./to-react.ts";

export type CardProps = CardOptions &
  CardAttrs & {
    children?: ReactNode;
    /** Actions at the bottom, in a row that wraps. */
    footer?: ReactNode;
    ref?: Ref<HTMLElement>;
  };

export function Card(props: CardProps): ReactNode {
  const { children, footer, ref, ...rest } = props;
  const footerList = childList(footer);
  const tree =
    footerList.length > 0
      ? renderCard<ReactNode>(rest, childList(children), rest, footerList)
      : renderCard<ReactNode>(rest, childList(children), rest);
  return toReact(tree, { root: { ref } });
}
