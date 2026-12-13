import {
  type ButtonOptions,
  type CheckboxOptions,
  type Child,
  createId,
  type FieldOptions,
  type IconName,
  needsId,
  type OptionOptions,
  type RadioGroupOptions,
  type RadioOptions,
  renderButton,
  renderCheckbox,
  renderField,
  renderIcon,
  renderOption,
  renderRadio,
  renderRadioGroup,
  renderSelect,
  renderSwitch,
  type SelectOptions,
  type SwitchOptions,
  type VNode,
} from "@design-bedrock/core";

type Props = Readonly<Record<string, string | number | boolean | null>>;
type Strings = Record<string, string>;

/** Option values of a document node, typed for a core render function. */
const options = <T>(props: Props) => props as unknown as T;

/** Passthrough attributes of a document node: only its text values. */
function strings(props: Props): Strings {
  const out: Strings = {};
  for (const [key, value] of Object.entries(props)) if (typeof value === "string") out[key] = value;
  return out;
}

/** Passthrough attributes with an id created when the component needs one and has none. */
function withId(props: Props, needed: boolean, prefix: string): Strings {
  const attrs = strings(props);
  if (needed && !attrs.id) attrs.id = createId(prefix);
  return attrs;
}

const hints = (props: Props) =>
  needsId({
    description: typeof props.description === "string" ? props.description : null,
    error: typeof props.error === "string" ? props.error : null,
  });

/** How each component of a screen document becomes DOM. */
export const RENDERERS: Record<string, (props: Props, children: Child[]) => VNode> = {
  button: (props, children) =>
    renderButton(options<ButtonOptions>(props), children, strings(props)),
  checkbox: (props, children) =>
    renderCheckbox(
      options<CheckboxOptions>(props),
      children,
      withId(props, hints(props), "bd-checkbox"),
    ),
  field: (props) => {
    const attrs = strings(props);
    return renderField(options<FieldOptions>(props), { ...attrs, id: attrs.id ?? createId() });
  },
  icon: (props) =>
    renderIcon({
      name: props.name as IconName,
      label: typeof props.label === "string" ? props.label : null,
      ...(typeof props.id === "string" ? { id: props.id } : {}),
    }),
  option: (props) => renderOption(options<OptionOptions>(props)),
  radio: (props, children) =>
    renderRadio(options<RadioOptions>(props), children, withId(props, hints(props), "bd-radio")),
  "radio-group": (props, children) =>
    renderRadioGroup(
      options<RadioGroupOptions>(props),
      children,
      withId(props, hints(props), "bd-radio-group"),
    ),
  select: (props, children) =>
    renderSelect(options<SelectOptions>(props), children, withId(props, true, "bd-select")),
  switch: (props, children) =>
    renderSwitch(options<SwitchOptions>(props), children, withId(props, hints(props), "bd-switch")),
};
