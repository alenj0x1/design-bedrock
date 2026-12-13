import { renderSpinner, type SpinnerAttrs, type SpinnerOptions } from "@design-bedrock/core";
import type { ReactNode, Ref } from "react";
import { toReact } from "./to-react.ts";

export type SpinnerProps = SpinnerOptions &
  SpinnerAttrs & {
    ref?: Ref<HTMLSpanElement>;
  };

/** A loading indicator with a hidden label in a status region. */
export function Spinner(props: SpinnerProps): ReactNode {
  const { ref, ...rest } = props;
  return toReact(renderSpinner(rest, rest), { root: { ref } });
}
