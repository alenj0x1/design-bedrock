import {
  type AlertOptions,
  type AvatarOptions,
  type BadgeOptions,
  type ButtonOptions,
  type CheckboxOptions,
  type Child,
  createId,
  type FieldOptions,
  type IconName,
  needsId,
  type OptionOptions,
  type ProgressOptions,
  type RadioGroupOptions,
  type RadioOptions,
  renderAlert,
  renderAvatar,
  renderBadge,
  renderButton,
  renderCheckbox,
  renderField,
  renderIcon,
  renderKbd,
  renderOption,
  renderProgress,
  renderRadio,
  renderRadioGroup,
  renderSelect,
  renderSkeleton,
  renderSpinner,
  renderSwitch,
  type SelectOptions,
  type SkeletonOptions,
  type SpinnerOptions,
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
  alert: (props, children) => renderAlert(options<AlertOptions>(props), children, strings(props)),
  avatar: (props) => renderAvatar(options<AvatarOptions>(props), strings(props)),
  badge: (props, children) => renderBadge(options<BadgeOptions>(props), children, strings(props)),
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
  kbd: (props, children) => renderKbd(children, strings(props)),
  progress: (props) => renderProgress(options<ProgressOptions>(props), strings(props)),
  skeleton: (props) => renderSkeleton(options<SkeletonOptions>(props), strings(props)),
  spinner: (props) => renderSpinner(options<SpinnerOptions>(props), strings(props)),
};
