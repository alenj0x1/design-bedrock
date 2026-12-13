import { type GridAttrs, type GridOptions, renderGrid } from "@design-bedrock/core";
import type { ReactNode, Ref } from "react";
import { childList } from "./children.ts";
import { toReact } from "./to-react.ts";

export type GridProps = GridOptions & GridAttrs & { children?: ReactNode; ref?: Ref<HTMLElement> };

export function Grid(props: GridProps): ReactNode {
  const { children, ref, ...rest } = props;
  return toReact(renderGrid<ReactNode>(rest, childList(children), rest), { root: { ref } });
}
