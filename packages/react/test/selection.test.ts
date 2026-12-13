// @vitest-environment jsdom
import { act, createElement, type ReactElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Checkbox, Option, Radio, RadioGroup, Render, Select, Switch } from "../src/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const errors = vi.spyOn(console, "error");
afterEach(() => {
  // React reports misuse, such as checked without onChange, through console.error.
  expect(errors).not.toHaveBeenCalled();
  errors.mockClear();
});

function mount(element: ReactElement) {
  const container = document.createElement("form");
  document.body.replaceChildren(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return { container, root };
}

const h = createElement;
const inputOf = (container: Element, selector = "input") =>
  container.querySelector(selector) as HTMLInputElement;

const options = [
  h(Option, { key: "a", value: "a", label: "A" }),
  h(Option, { key: "b", value: "b", label: "B" }),
];

const radios = [
  h(Radio, { key: "a", value: "a" }, "A"),
  h(Radio, { key: "b", value: "b" }, "B"),
  h(Radio, { key: "c", value: "c", disabled: true }, "C"),
];

function CheckboxForm() {
  const [checked, setChecked] = useState(false);
  return h(Checkbox, { checked, onCheckedChange: setChecked, name: "a" }, "A");
}

function RadioForm() {
  const [value, setValue] = useState("a");
  return h(RadioGroup, { legend: "Pick", value, onValueChange: setValue }, radios);
}

function SelectForm() {
  const [value, setValue] = useState("a");
  return h(Select, { label: "Letter", name: "letter", value, onValueChange: setValue }, options);
}

describe("Checkbox", () => {
  it("toggles uncontrolled from defaultChecked and reports the new value", () => {
    const onCheckedChange = vi.fn();
    const { container } = mount(
      h(Checkbox, { name: "terms", defaultChecked: true, onCheckedChange }, "Accept"),
    );
    const input = inputOf(container);
    expect(input.checked).toBe(true);
    act(() => input.click());
    expect(input.checked).toBe(false);
    expect(onCheckedChange).toHaveBeenCalledWith(false);
  });

  it("follows its checked prop when controlled", () => {
    const onCheckedChange = vi.fn();
    const { container, root } = mount(h(Checkbox, { checked: false, onCheckedChange }, "Accept"));
    const input = inputOf(container);
    act(() => input.click());
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(input.checked).toBe(false);
    act(() => root.render(h(Checkbox, { checked: true, onCheckedChange }, "Accept")));
    expect(input.checked).toBe(true);
  });

  it("updates with the state of its parent", () => {
    const { container } = mount(h(CheckboxForm));
    const input = inputOf(container);
    act(() => input.click());
    expect(input.checked).toBe(true);
    expect(Object.fromEntries(new FormData(container as HTMLFormElement))).toEqual({ a: "on" });
  });

  it("sets indeterminate as a property and keeps it while the prop says so", () => {
    const { container, root } = mount(h(Checkbox, { indeterminate: true }, "All"));
    const input = inputOf(container);
    expect(input.indeterminate).toBe(true);
    act(() => input.click());
    expect(input.indeterminate).toBe(true);
    act(() => root.render(h(Checkbox, { indeterminate: false }, "All")));
    expect(input.indeterminate).toBe(false);
  });

  it("links its description with ids it creates, and forwards its ref to the input", () => {
    let ref: HTMLInputElement | null = null;
    const { container } = mount(
      h(
        Checkbox,
        {
          description: "Only on this device.",
          ref: (node: HTMLInputElement | null) => {
            ref = node;
          },
        },
        "Remember me",
      ),
    );
    const input = inputOf(container);
    expect(ref).toBe(input);
    const description = document.getElementById(input.getAttribute("aria-describedby") ?? "");
    expect(description?.textContent).toBe("Only on this device.");
    const label = document.getElementById(input.getAttribute("aria-labelledby") ?? "");
    expect(label?.textContent).toBe("Remember me");
  });
});

describe("Switch", () => {
  it("is a switch that turns on and off", () => {
    const onCheckedChange = vi.fn();
    const { container } = mount(h(Switch, { onCheckedChange }, "Wi-Fi"));
    const input = inputOf(container);
    expect(input.getAttribute("role")).toBe("switch");
    act(() => input.click());
    expect(input.checked).toBe(true);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("follows its checked prop when controlled", () => {
    const { container } = mount(h(Switch, { checked: true, onCheckedChange: () => {} }, "Wi-Fi"));
    const input = inputOf(container);
    act(() => input.click());
    expect(input.checked).toBe(true);
  });
});

describe("RadioGroup", () => {
  it("gives its radios one name and checks defaultValue when uncontrolled", () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      h(RadioGroup, { legend: "Pick", name: "pick", defaultValue: "a", onValueChange }, radios),
    );
    const [a, b] = container.querySelectorAll<HTMLInputElement>("input");
    expect([a?.name, b?.name]).toEqual(["pick", "pick"]);
    expect(a?.checked).toBe(true);
    act(() => b?.click());
    expect(b?.checked).toBe(true);
    expect(a?.checked).toBe(false);
    expect(onValueChange).toHaveBeenCalledWith("b");
    expect(Object.fromEntries(new FormData(container as HTMLFormElement))).toEqual({ pick: "b" });
  });

  it("follows its value when controlled", () => {
    const { container } = mount(h(RadioForm));
    const [a, b] = container.querySelectorAll<HTMLInputElement>("input");
    expect(a?.name).not.toBe("");
    act(() => b?.click());
    expect(b?.checked).toBe(true);
    expect(a?.checked).toBe(false);
  });

  it("keeps the checked radio when the parent ignores the change", () => {
    const { container } = mount(
      h(RadioGroup, { legend: "Pick", name: "p", value: "a", onValueChange: () => {} }, radios),
    );
    const [a, b] = container.querySelectorAll<HTMLInputElement>("input");
    act(() => b?.click());
    expect(a?.checked).toBe(true);
  });

  it("marks every radio required and invalid with an error", () => {
    const { container } = mount(
      h(RadioGroup, { legend: "Pick", name: "p", required: true, error: "Pick one." }, radios),
    );
    const fieldset = container.querySelector("fieldset") as HTMLFieldSetElement;
    const error = document.getElementById(fieldset.getAttribute("aria-describedby") ?? "");
    expect(error?.textContent).toBe("Pick one.");
    for (const input of container.querySelectorAll("input")) {
      expect(input.required).toBe(true);
      expect(input.getAttribute("aria-invalid")).toBe("true");
    }
    expect((container as HTMLFormElement).checkValidity()).toBe(false);
  });
});

describe("Select", () => {
  it("reports the value chosen, and follows its value when controlled", () => {
    const { container } = mount(h(SelectForm));
    const select = container.querySelector("select") as HTMLSelectElement;
    expect(container.querySelector("label")?.htmlFor).toBe(select.id);
    expect(select.value).toBe("a");
    act(() => {
      select.value = "b";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(select.value).toBe("b");
    expect(Object.fromEntries(new FormData(container as HTMLFormElement))).toEqual({
      letter: "b",
    });
  });

  it("starts from the option marked selected in a document, without warnings", () => {
    const { container } = mount(
      h(Render, {
        node: {
          component: "select",
          props: { label: "Letter", name: "letter" },
          children: [
            { component: "option", props: { value: "a", label: "A" } },
            { component: "option", props: { value: "b", label: "B", selected: true } },
          ],
        },
      }),
    );
    expect((container.querySelector("select") as HTMLSelectElement).value).toBe("b");
  });

  it("forwards its ref to the native select", () => {
    let ref: HTMLSelectElement | null = null;
    mount(
      h(
        Select,
        {
          label: "Letter",
          ref: (node: HTMLSelectElement | null) => {
            ref = node;
          },
        },
        options,
      ),
    );
    expect((ref as HTMLSelectElement | null)?.tagName).toBe("SELECT");
  });
});

describe("documents", () => {
  it("start checkboxes, switches and radio groups from their values, still editable", () => {
    const { container } = mount(
      h(Render, {
        node: {
          component: "radio-group",
          props: { legend: "Plan", name: "plan", value: "pro" },
          children: [
            { component: "radio", props: { value: "basic" }, children: ["Basic"] },
            { component: "radio", props: { value: "pro" }, children: ["Pro"] },
          ],
        },
      }),
    );
    const [basic, pro] = container.querySelectorAll<HTMLInputElement>("input");
    expect(pro?.checked).toBe(true);
    act(() => basic?.click());
    expect(basic?.checked).toBe(true);
  });
});
