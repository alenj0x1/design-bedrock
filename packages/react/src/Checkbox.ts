import {
  type CheckboxAttrs,
  type CheckboxOptions,
  needsId,
  renderCheckbox,
} from "@design-bedrock/core";
import {
  type ChangeEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
} from "react";
import { assignRef, checkedPart, childList, defined } from "./shared.ts";
import { toReact } from "./to-react.ts";

export type CheckboxProps = Omit<CheckboxOptions, "checked"> &
  CheckboxAttrs & {
    /** Controlled value; leave it out and use defaultChecked for an uncontrolled checkbox. */
    checked?: boolean;
    defaultChecked?: boolean;
    /** The person checked or unchecked it: `checked` is the new value. */
    onCheckedChange?: (checked: boolean) => void;
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
    children?: ReactNode;
    /** The native input. */
    ref?: Ref<HTMLInputElement>;
  };

/** A native checkbox in its label. `indeterminate` is controlled: clear it in onCheckedChange. */
export function Checkbox(props: CheckboxProps): ReactNode {
  const { checked, defaultChecked, onCheckedChange, onChange, children, ref, ...rest } = props;
  const fallbackId = useId();
  const input = useRef<HTMLInputElement | null>(null);
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const controlled = checked !== undefined;
  const indeterminate = rest.indeterminate === true;

  // HTML has no attribute for it: the property follows the prop after every render.
  useLayoutEffect(() => {
    if (input.current) input.current.indeterminate = indeterminate;
  });

  const setRef = useCallback(
    (node: HTMLInputElement | null) => {
      input.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange?.(event);
    onCheckedChange?.(event.currentTarget.checked);
    // The click cleared the mixed state; a render puts back what the props say.
    if (indeterminate) rerender();
  };

  const value = controlled ? checked : defaultChecked === true;
  const id = rest.id ?? (needsId(rest) ? fallbackId : undefined);
  const tree = renderCheckbox<ReactNode>(
    { ...rest, checked: value },
    childList(children),
    defined({ ...rest, id }),
  );
  return toReact(tree, { input: checkedPart(controlled, value, handleChange, setRef) });
}
