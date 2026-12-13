import { checkbox, radio, radioGroup, select, switchSpec } from "@design-bedrock/specs";
import { describe, expect, it } from "vitest";
import {
  CHECKBOX_PASSTHROUGH,
  inputOrder,
  inRadioGroup,
  isVNode,
  optionValue,
  RADIO_GROUP_PASSTHROUGH,
  RADIO_PASSTHROUGH,
  renderCheckbox,
  renderOption,
  renderRadio,
  renderRadioGroup,
  renderSelect,
  renderSwitch,
  SELECT_PASSTHROUGH,
  SWITCH_PASSTHROUGH,
  type VNode,
} from "../src/index.ts";

const input = <C>(node: VNode<C>) =>
  node.children.find((child) => isVNode(child) && child.part === "input") as VNode<C>;
const byClass = <C>(node: VNode<C>, name: string): VNode<C> | undefined => {
  for (const child of node.children) {
    if (!isVNode(child)) continue;
    if (child.attrs.class?.split(" ").includes(name)) return child;
    const found = byClass(child, name);
    if (found) return found;
  }
  return undefined;
};

describe("passthrough lists", () => {
  it.each([
    ["checkbox", CHECKBOX_PASSTHROUGH, checkbox.passthrough],
    ["switch", SWITCH_PASSTHROUGH, switchSpec.passthrough],
    ["radio", RADIO_PASSTHROUGH, radio.passthrough],
    ["radio-group", RADIO_GROUP_PASSTHROUGH, radioGroup.passthrough],
    ["select", SELECT_PASSTHROUGH, select.passthrough],
  ])("%s keeps its list equal to the spec", (_, core, spec) => {
    expect([...core]).toEqual([...spec]);
  });
});

describe("inputOrder", () => {
  it("writes name, checked and value last, as React's server renderer does", () => {
    const attrs = inputOrder({ value: "v", checked: "", type: "checkbox", name: "n", id: "i" });
    expect(Object.keys(attrs)).toEqual(["type", "id", "name", "checked", "value"]);
  });
});

describe("renderCheckbox", () => {
  it("wraps a native checkbox in its label and writes nothing for defaults", () => {
    const node = renderCheckbox({}, ["Accept"]);
    expect(node.tag).toBe("label");
    expect(node.attrs).toEqual({ class: "bd-checkbox" });
    expect(input(node).attrs).toEqual({ type: "checkbox", class: "bd-checkbox__input" });
    expect(byClass(node, "bd-checkbox__label")?.children).toEqual(["Accept"]);
  });

  it("reflects its options on the input, and the size on the label", () => {
    const node = renderCheckbox(
      { checked: true, required: true, disabled: true, indeterminate: true, size: "sm" },
      [],
      { name: "all", value: "yes" },
    );
    expect(node.attrs["data-bd-size"]).toBe("sm");
    expect(input(node).attrs).toEqual({
      type: "checkbox",
      class: "bd-checkbox__input",
      required: "",
      disabled: "",
      "data-bd-indeterminate": "",
      name: "all",
      checked: "",
      value: "yes",
    });
  });

  it("links a description and an error, and names the input by its label alone", () => {
    const node = renderCheckbox({ description: "Only here.", error: "Required." }, ["Remember"], {
      id: "r",
      "aria-describedby": "extra",
    });
    const attrs = input(node).attrs;
    expect(attrs["aria-labelledby"]).toBe("r-label");
    expect(attrs["aria-describedby"]).toBe("extra r-description r-error");
    expect(attrs["aria-invalid"]).toBe("true");
    expect(byClass(node, "bd-checkbox__label")?.attrs.id).toBe("r-label");
    expect(byClass(node, "bd-checkbox__description")?.attrs.id).toBe("r-description");
    expect(byClass(node, "bd-checkbox__error")?.attrs.id).toBe("r-error");
  });

  it("needs an id for a description", () => {
    expect(() => renderCheckbox({ description: "x" }, ["A"])).toThrow(/needs an id/);
  });

  it("passes only the attributes the spec allows", () => {
    const node = renderCheckbox({}, [], { "aria-label": "All", onclick: "x", type: "x" } as never);
    expect(input(node).attrs).toEqual({
      type: "checkbox",
      class: "bd-checkbox__input",
      "aria-label": "All",
    });
  });
});

describe("renderSwitch", () => {
  it("is a checkbox with role switch", () => {
    const node = renderSwitch({ checked: true }, ["Wi-Fi"]);
    expect(node.attrs.class).toBe("bd-switch");
    expect(input(node).attrs).toEqual({
      type: "checkbox",
      role: "switch",
      class: "bd-switch__input",
      checked: "",
    });
  });
});

describe("radio groups", () => {
  const radios = () => [
    renderRadio({ value: "a" }, ["A"]),
    renderRadio({ value: "b", disabled: true }, ["B"]),
  ];

  it("gives every radio the group's name, state and checked value", () => {
    const group = renderRadioGroup(
      { legend: "Pick", name: "pick", value: "b", required: true, invalid: true },
      radios(),
    );
    const items = byClass(group, "bd-radio-group__items") as VNode;
    const [a, b] = items.children.map((child) => input(child as VNode).attrs);
    expect(a).toEqual({
      type: "radio",
      class: "bd-radio__input",
      required: "",
      "aria-invalid": "true",
      name: "pick",
      value: "a",
    });
    expect(b?.checked).toBe("");
    expect(Object.keys(b ?? {}).slice(-3)).toEqual(["name", "checked", "value"]);
  });

  it("writes the same radio whether the group patches it or passes its state down", () => {
    const state = { name: "pick", value: "a", required: true, invalid: false };
    expect(inRadioGroup(renderRadio({ value: "a" }, ["A"]), state)).toEqual(
      renderRadio({ value: "a" }, ["A"], undefined, state),
    );
  });

  it("leaves children that are not radios alone", () => {
    expect(inRadioGroup("text", { name: "x" })).toBe("text");
  });

  it("is a fieldset with its legend, orientation and links", () => {
    const group = renderRadioGroup(
      {
        legend: "Pick",
        name: "pick",
        orientation: "horizontal",
        disabled: true,
        description: "One only.",
        error: "Pick one.",
      },
      [],
      { id: "g" },
    );
    expect(group.tag).toBe("fieldset");
    expect(group.attrs).toEqual({
      class: "bd-radio-group",
      "data-bd-orientation": "horizontal",
      disabled: "",
      id: "g",
      "aria-describedby": "g-description g-error",
    });
    expect(byClass(group, "bd-radio-group__legend")?.tag).toBe("legend");
    expect(renderRadioGroup({ legend: "P", name: "p", orientation: "vertical" }, []).attrs).toEqual(
      { class: "bd-radio-group" },
    );
  });
});

describe("renderSelect", () => {
  const options = [renderOption({ value: "a", label: "A" })];

  it("needs an id, which its label points at", () => {
    expect(() => renderSelect({ label: "L" }, options)).toThrow(/needs an id/);
    const node = renderSelect({ label: "Country" }, options, { id: "c", name: "country" });
    expect(byClass(node, "bd-select__label")?.attrs).toEqual({
      class: "bd-select__label",
      for: "c",
    });
    const native = byClass(node, "bd-select__input") as VNode;
    expect(native.tag).toBe("select");
    expect(native.attrs).toEqual({ class: "bd-select__input", id: "c", name: "country" });
    expect(native.children).toEqual(options);
    expect(byClass(node, "bd-select__chevron")?.attrs["aria-hidden"]).toBe("true");
  });

  it("links the description and error and marks it invalid", () => {
    const node = renderSelect(
      { label: "Role", description: "Who.", error: "Choose one.", required: true, size: "lg" },
      options,
      { id: "role" },
    );
    expect(node.attrs).toEqual({ class: "bd-select", "data-bd-size": "lg" });
    expect(byClass(node, "bd-select__input")?.attrs).toEqual({
      class: "bd-select__input",
      id: "role",
      required: "",
      "aria-invalid": "true",
      "aria-describedby": "role-description role-error",
    });
  });
});

describe("renderOption", () => {
  it("writes its label as text and an empty value for a placeholder", () => {
    expect(renderOption({ label: "Choose", placeholder: true, value: "x" })).toMatchObject({
      tag: "option",
      attrs: { class: "bd-option", value: "" },
      children: ["Choose"],
    });
    expect(renderOption({ label: "B", value: "b", disabled: true, selected: true }).attrs).toEqual({
      class: "bd-option",
      value: "b",
      disabled: "",
      selected: "",
    });
  });

  it("sends its value, else its label, else nothing for a placeholder", () => {
    expect(optionValue({ label: "A", value: "a" })).toBe("a");
    expect(optionValue({ label: "Other" })).toBe("Other");
    expect(optionValue({ label: "Choose", placeholder: true })).toBe("");
  });
});
