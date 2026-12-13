import type { OptionsOf, option, select } from "@design-bedrock/specs";
import { hintIds } from "./choice.ts";
import { renderIcon } from "./icon.ts";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type SelectOptions = OptionsOf<typeof select>;
export type OptionOptions = OptionsOf<typeof option>;

/** Attributes a select passes to its native select; a test keeps it equal to the spec's list. */
export const SELECT_PASSTHROUGH = [
  "id",
  "name",
  "form",
  "autocomplete",
  "aria-describedby",
] as const;

export type SelectAttrs = Partial<Record<(typeof SELECT_PASSTHROUGH)[number], string>>;

/**
 * A native select in the box of a field, with its label above and the description and error
 * under it. `extra.id` is required: the label points at it.
 */
export function renderSelect<C = never>(
  options: SelectOptions,
  children: Child<C>[],
  extra?: SelectAttrs,
): VNode<C> {
  const { "aria-describedby": given, ...rest } = passthrough(SELECT_PASSTHROUGH, extra);
  const id = rest.id;
  if (!id) throw new Error("A select needs an id: its label points at it");

  const root: Attrs = { class: "bd-select" };
  if (options.size) root["data-bd-size"] = options.size;
  if (options.fullWidth) root["data-bd-full-width"] = "";

  const input: Attrs = { class: "bd-select__input", ...rest };
  if (options.required) input.required = "";
  if (options.disabled) input.disabled = "";
  if (options.invalid || options.error) input["aria-invalid"] = "true";
  const described = hintIds(id, options, given);
  if (described) input["aria-describedby"] = described;

  const chevron = renderIcon({ name: "chevron-down" });
  chevron.attrs.class = "bd-icon bd-select__chevron";

  const parts: Child<C>[] = [
    h("label", { class: "bd-select__label", for: id }, options.label ? [options.label] : []),
    h("div", { class: "bd-select__box" }, [h("select", input, children, "input"), chevron], "box"),
  ];
  if (options.description) {
    parts.push(
      h("p", { class: "bd-select__description", id: `${id}-description` }, [options.description]),
    );
  }
  if (options.error) {
    parts.push(h("p", { class: "bd-select__error", id: `${id}-error` }, [options.error]));
  }
  return h("div", root, parts, "root");
}

/** The value a form sends for an option: empty for a placeholder, else its value or label. */
export function optionValue(options: OptionOptions): string {
  if (options.placeholder) return "";
  return options.value ?? options.label ?? "";
}

/** A native `<option class="bd-option">` with its label as text. */
export function renderOption(options: OptionOptions): VNode {
  const attrs: Attrs = { class: "bd-option" };
  if (options.placeholder) attrs.value = "";
  else if (options.value != null) attrs.value = options.value;
  if (options.disabled) attrs.disabled = "";
  if (options.selected) attrs.selected = "";
  return h("option", attrs, options.label ? [options.label] : [], "root");
}
