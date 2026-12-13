import { renderStack, type StackAttrs, type StackOptions } from "@design-bedrock/core";
import type { FormEvent, ReactNode, Ref } from "react";
import { childList } from "./children.ts";
import { toReact } from "./to-react.ts";

export type StackProps = StackOptions &
  StackAttrs & {
    children?: ReactNode;
    /** For as="form". */
    onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
    ref?: Ref<HTMLElement>;
  };

/** A flex column or row; with as="form", a form. */
export function Stack(props: StackProps): ReactNode {
  const { children, onSubmit, ref, ...rest } = props;
  return toReact(renderStack<ReactNode>(rest, childList(children), rest), {
    root: { onSubmit, ref },
  });
}
