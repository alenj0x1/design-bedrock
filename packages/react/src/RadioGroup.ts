import {
  needsId,
  type RadioAttrs,
  type RadioGroupAttrs,
  type RadioGroupOptions,
  type RadioGroupState,
  type RadioOptions,
  renderRadio,
  renderRadioGroup,
} from "@design-bedrock/core";
import {
  type ChangeEvent,
  createContext,
  createElement,
  type ReactNode,
  type Ref,
  useContext,
  useId,
} from "react";
import { checkedPart, childList, defined } from "./shared.ts";
import { toReact } from "./to-react.ts";

interface GroupContext extends RadioGroupState {
  controlled: boolean;
  select: (value: string) => void;
}

const RadioGroupContext = createContext<GroupContext | null>(null);

export type RadioGroupProps = Omit<RadioGroupOptions, "value" | "name"> &
  RadioGroupAttrs & {
    /** The name of every radio inside; one is created when it is left out. */
    name?: string;
    /** Controlled value; leave it out and use defaultValue for an uncontrolled group. */
    value?: string | null;
    defaultValue?: string | null;
    /** The person checked another radio: `value` is its value. */
    onValueChange?: (value: string) => void;
    children?: ReactNode;
  };

/** A native fieldset whose radios share a name, so the browser handles the arrow keys. */
export function RadioGroup(props: RadioGroupProps): ReactNode {
  const { value, defaultValue, onValueChange, children, ...rest } = props;
  const fallbackId = useId();
  const fallbackName = useId();
  const controlled = value !== undefined;
  const group: GroupContext = {
    name: rest.name ?? fallbackName,
    value: controlled ? value : defaultValue,
    required: rest.required === true,
    invalid: Boolean(rest.invalid || rest.error),
    controlled,
    select: (next) => onValueChange?.(next),
  };
  const id = rest.id ?? (needsId(rest) ? fallbackId : undefined);
  const tree = renderRadioGroup<ReactNode>(
    defined({ ...rest, name: group.name, value: group.value ?? undefined }),
    childList(children),
    defined({ ...rest, id }),
  );
  return createElement(RadioGroupContext, { value: group }, toReact(tree));
}

export type RadioProps = RadioOptions &
  RadioAttrs & {
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
    children?: ReactNode;
    /** The native input. */
    ref?: Ref<HTMLInputElement>;
  };

/** One choice of a RadioGroup; the group gives it its name and checked state. */
export function Radio(props: RadioProps): ReactNode {
  const { onChange, children, ref, ...rest } = props;
  const group = useContext(RadioGroupContext);
  const fallbackId = useId();

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange?.(event);
    if (event.currentTarget.checked && rest.value != null) group?.select(rest.value);
  };

  const checked = group?.value != null && group.value === rest.value;
  const id = rest.id ?? (needsId(rest) ? fallbackId : undefined);
  const tree = renderRadio<ReactNode>(
    rest,
    childList(children),
    defined({ ...rest, id }),
    group ?? undefined,
  );
  return toReact(tree, {
    input: checkedPart(group?.controlled === true, checked, handleChange, ref),
  });
}
