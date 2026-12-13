import {
  type ButtonOptions,
  type Child,
  createId,
  type FieldOptions,
  type IconName,
  renderButton,
  renderField,
  renderIcon,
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

/** How each component of a screen document becomes DOM. */
export const RENDERERS: Record<string, (props: Props, children: Child[]) => VNode> = {
  button: (props, children) =>
    renderButton(options<ButtonOptions>(props), children, strings(props)),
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
};
