import { renderSkeleton, type SkeletonAttrs, type SkeletonOptions } from "@design-bedrock/core";
import type { ReactNode, Ref } from "react";
import { toReact } from "./to-react.ts";

export type SkeletonProps = SkeletonOptions &
  SkeletonAttrs & {
    ref?: Ref<HTMLDivElement>;
  };

/** The shape of content that is still loading, hidden from screen readers. */
export function Skeleton(props: SkeletonProps): ReactNode {
  const { ref, ...rest } = props;
  return toReact(renderSkeleton(rest, rest), { root: { ref } });
}
