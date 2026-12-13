import { type ProgressAttrs, type ProgressOptions, renderProgress } from "@design-bedrock/core";
import { type ReactNode, type Ref, useId } from "react";
import { toReact } from "./to-react.ts";

export type ProgressProps = ProgressOptions &
  ProgressAttrs & {
    /** The native <progress> element. */
    ref?: Ref<HTMLProgressElement>;
  };

/** A labelled native progress bar; indeterminate while value is null. */
export function Progress(props: ProgressProps): ReactNode {
  const { ref, ...rest } = props;
  const barId = useId();
  return toReact(renderProgress(rest, rest, barId), { bar: { ref } });
}
