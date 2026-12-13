import { type DividerAttrs, type DividerOptions, renderDivider } from "@design-bedrock/core";
import type { ReactNode } from "react";
import { toReact } from "./to-react.ts";

export type DividerProps = DividerOptions & DividerAttrs;

export function Divider(props: DividerProps): ReactNode {
  return toReact(renderDivider(props, props));
}
