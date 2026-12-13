import { renderText, type TextAttrs, type TextOptions } from "@design-bedrock/core";
import type { ReactNode, Ref } from "react";
import { childList } from "./children.ts";
import { toReact } from "./to-react.ts";

export type TextProps = TextOptions & TextAttrs & { children?: ReactNode; ref?: Ref<HTMLElement> };

export function Text(props: TextProps): ReactNode {
  const { children, ref, ...rest } = props;
  return toReact(renderText<ReactNode>(rest, childList(children), rest), { root: { ref } });
}
