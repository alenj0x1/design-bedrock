import {
  type OptionOptions,
  optionValue,
  renderOption,
  renderSelect,
  type SelectAttrs,
  type SelectOptions,
} from "@design-bedrock/core";
import {
  type ChangeEvent,
  Children,
  Fragment,
  isValidElement,
  type ReactNode,
  type Ref,
  useId,
} from "react";
import { childList, defined } from "./shared.ts";
import { toReact } from "./to-react.ts";

export type SelectProps = SelectOptions &
  SelectAttrs & {
    /** Controlled value; leave it out and use defaultValue for an uncontrolled select. */
    value?: string;
    /** When left out, the Option marked selected, else the first one. */
    defaultValue?: string;
    /** The person chose another option: `value` is its value. */
    onValueChange?: (value: string) => void;
    onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
    /** Option elements. */
    children?: ReactNode;
    /** The native select. */
    ref?: Ref<HTMLSelectElement>;
  };

/** A native select in the box of a field, with its label, description and error. */
export function Select(props: SelectProps): ReactNode {
  const { value, defaultValue, onValueChange, onChange, children, ref, ...rest } = props;
  const fallbackId = useId();

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    onChange?.(event);
    onValueChange?.(event.currentTarget.value);
  };

  const tree = renderSelect<ReactNode>(
    rest,
    childList(children),
    defined({ ...rest, id: rest.id ?? fallbackId }),
  );
  const input =
    value !== undefined
      ? { value, onChange: handleChange, ref }
      : { defaultValue: defaultValue ?? selectedValue(children), onChange: handleChange, ref };
  return toReact(tree, { input });
}

export type OptionProps = OptionOptions;

/**
 * A native option. `selected` is read by its Select (React sets it from the select's value), so
 * it is never written here.
 */
export function Option(props: OptionProps): ReactNode {
  return toReact(renderOption({ ...props, selected: false }));
}

/** The value of the first Option marked selected, looking inside fragments. */
function selectedValue(children: ReactNode): string | undefined {
  let found: string | undefined;
  Children.forEach(children, (child) => {
    if (found !== undefined || !isValidElement(child)) return;
    const props = child.props as { children?: ReactNode } & OptionOptions;
    if (child.type === Fragment) found = selectedValue(props.children);
    else if (child.type === Option && props.selected) found = optionValue(props);
  });
  return found;
}
