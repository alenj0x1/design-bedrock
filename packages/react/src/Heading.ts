import { type HeadingAttrs, type HeadingOptions, renderHeading } from "@design-bedrock/core";
import type { ReactNode, Ref } from "react";
import { childList } from "./children.ts";
import { toReact } from "./to-react.ts";

export type HeadingProps = HeadingOptions &
  HeadingAttrs & { children?: ReactNode; ref?: Ref<HTMLHeadingElement> };

export function Heading(props: HeadingProps): ReactNode {
  const { children, ref, ...rest } = props;
  return toReact(renderHeading<ReactNode>(rest, childList(children), rest), { root: { ref } });
}
