import { needsId, renderSwitch, type SwitchAttrs, type SwitchOptions } from "@design-bedrock/core";
import { type ChangeEvent, type ReactNode, type Ref, useId } from "react";
import { checkedPart, childList, defined } from "./shared.ts";
import { toReact } from "./to-react.ts";

export type SwitchProps = Omit<SwitchOptions, "checked"> &
  SwitchAttrs & {
    /** Controlled value; leave it out and use defaultChecked for an uncontrolled switch. */
    checked?: boolean;
    defaultChecked?: boolean;
    /** The person turned it on or off: `checked` is the new value. */
    onCheckedChange?: (checked: boolean) => void;
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
    children?: ReactNode;
    /** The native input. */
    ref?: Ref<HTMLInputElement>;
  };

/** A native checkbox with role="switch", drawn as a track and a thumb. */
export function Switch(props: SwitchProps): ReactNode {
  const { checked, defaultChecked, onCheckedChange, onChange, children, ref, ...rest } = props;
  const fallbackId = useId();
  const controlled = checked !== undefined;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange?.(event);
    onCheckedChange?.(event.currentTarget.checked);
  };

  const value = controlled ? checked : defaultChecked === true;
  const id = rest.id ?? (needsId(rest) ? fallbackId : undefined);
  const tree = renderSwitch<ReactNode>(
    { ...rest, checked: value },
    childList(children),
    defined({ ...rest, id }),
  );
  return toReact(tree, { input: checkedPart(controlled, value, handleChange, ref) });
}
