// @vitest-environment jsdom
import { act, createElement, type ReactNode, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Field, type FieldProps, Render } from "../src/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let roots: Root[] = [];
afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(element: ReactNode) {
  const container = document.createElement("form");
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  act(() => root.render(element));
  const q = <T extends Element = HTMLElement>(selector: string) =>
    container.querySelector(selector) as T;
  return {
    container,
    root,
    input: q<HTMLInputElement>(".bd-field__input"),
    error: () => q(".bd-field__error"),
    errorText: () => q(".bd-field__error-text").textContent,
    counter: () => q(".bd-field__counter"),
    clear: () => q<HTMLButtonElement>('[data-bd-action="clear"]'),
    reveal: () => q<HTMLButtonElement>('[data-bd-action="reveal"]'),
  };
}

const field = (props: Partial<FieldProps> = {}) =>
  createElement(Field, { label: "Email", id: "f", ...props });

/** Types as a person would: React's onChange hears the native input event. */
function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  act(() => {
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function leave(input: HTMLElement) {
  const outside = document.createElement("button");
  document.body.append(outside);
  act(() => {
    input.focus();
    outside.focus();
  });
}

/** A controlled field that writes in capitals. */
function Controlled(): ReactNode {
  const [value, setValue] = useState("Ana");
  return createElement(Field, {
    label: "Name",
    id: "f",
    value,
    onChange: (event) => setValue(event.target.value.toUpperCase()),
  });
}

describe("Field", () => {
  it("makes an id with useId when none is given, and ties the label to it", () => {
    const { container, input } = mount(createElement(Field, { label: "Name" }));
    expect(input.id).not.toBe("");
    expect((container.querySelector("label") as HTMLLabelElement).control).toBe(input);
  });

  it("is uncontrolled with defaultValue and calls onChange", () => {
    const onChange = vi.fn();
    const { input } = mount(field({ defaultValue: "ana", onChange }));
    expect(input.value).toBe("ana");
    type(input, "ana@");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input.value).toBe("ana@");
  });

  it("is controlled with value and onChange", () => {
    const { input } = mount(createElement(Controlled));
    type(input, "Ana b");
    expect(input.value).toBe("ANA B");
  });

  it("starts a document's value as its default value", () => {
    const { input } = mount(
      createElement(Render, {
        node: { component: "field", props: { id: "f", label: "Name", value: "Ana" } },
      }),
    );
    expect(input.value).toBe("Ana");
    type(input, "Ana B");
    expect(input.value).toBe("Ana B");
  });

  it("blames late and forgives early", () => {
    const { input, error, errorText } = mount(field({ required: true }));
    leave(input);
    expect(input.getAttribute("aria-invalid")).toBe("false");
    act(() => input.focus());
    type(input, "a");
    type(input, "");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    leave(input);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(error().hidden).toBe(false);
    expect(errorText()).toBe(input.validationMessage);
    expect(input.getAttribute("aria-describedby")).toBe("f-error");
    type(input, "x");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.getAttribute("aria-describedby")).toBeNull();
  });

  it("checks while typing with the input timing, with the app's message", () => {
    const { input, errorText } = mount(
      field({ type: "email", validationTiming: "input", errorMessage: "Use name@example.com" }),
    );
    type(input, "ana");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(errorText()).toBe("Use name@example.com");
  });

  it("waits for the form with the submit timing and focuses the first wrong field", () => {
    const { container, input } = mount(field({ required: true, validationTiming: "submit" }));
    act(() => input.focus());
    type(input, "a");
    type(input, "");
    leave(input);
    expect(input.getAttribute("aria-invalid")).toBe("false");
    act(() => {
      (container as HTMLFormElement).checkValidity();
    });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(input);
  });

  it("keeps an error the app gives until the app clears it", () => {
    const { input, root, errorText } = mount(
      field({ invalid: true, errorMessage: "That email is taken", defaultValue: "a@b.co" }),
    );
    expect(errorText()).toBe("That email is taken");
    expect(input.getAttribute("aria-describedby")).toBe("f-error");
    type(input, "c@d.co");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    act(() => root.render(field({ invalid: false, defaultValue: "a@b.co" })));
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  it("says the error politely half a second after leaving", () => {
    vi.useFakeTimers();
    const { input } = mount(field({ required: true, errorMessage: "Enter your email" }));
    act(() => input.focus());
    type(input, "a");
    type(input, "");
    leave(input);
    const region = () => document.querySelector("[data-bd-announcer]")?.textContent ?? "";
    act(() => vi.advanceTimersByTime(400));
    expect(region()).toBe("");
    act(() => vi.advanceTimersByTime(200));
    expect(region()).toBe("Enter your email");
  });

  it("updates the counter and blocks the form over the limit", () => {
    const { input, counter, errorText } = mount(field({ maxLength: 4 }));
    act(() => input.focus());
    type(input, "ab");
    expect(counter().hidden).toBe(true);
    type(input, "abc🇪🇨");
    expect(counter().hidden).toBe(false);
    expect(counter().textContent).toBe("Characters left: 0");
    expect(input.getAttribute("aria-describedby")).toBe("f-counter");
    type(input, "abcdef");
    expect(counter().hasAttribute("data-bd-over-limit")).toBe(true);
    expect(input.validity.valid).toBe(false);
    leave(input);
    expect(errorText()).toBe("Characters over the limit: 2");
    expect(counter().hidden).toBe(true);
    expect(input.getAttribute("aria-describedby")).toBe("f-error");
  });

  it("shows the password while Show password is pressed, keeping its label", () => {
    const { input, reveal } = mount(field({ type: "password", revealable: true }));
    act(() => reveal().click());
    expect(input.type).toBe("text");
    expect(reveal().getAttribute("aria-pressed")).toBe("true");
    expect(reveal().getAttribute("aria-label")).toBe("Show password");
    act(() => reveal().click());
    expect(input.type).toBe("password");
  });

  it("clears through onChange and keeps the focus in the input", () => {
    const onChange = vi.fn();
    const { input, clear } = mount(field({ type: "search", clearable: true, onChange }));
    expect(clear().hidden).toBe(true);
    type(input, "design");
    expect(clear().hidden).toBe(false);
    act(() => clear().focus());
    act(() => clear().click());
    expect(input.value).toBe("");
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(input);
    expect(clear().hidden).toBe(true);
  });

  it("does not count moving to its own buttons as leaving, and keeps focus on mouse down", () => {
    const { input, reveal } = mount(field({ type: "password", revealable: true, required: true }));
    act(() => input.focus());
    type(input, "a");
    type(input, "");
    act(() => reveal().focus());
    expect(input.getAttribute("aria-invalid")).toBe("false");
    act(() => input.focus());
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    act(() => {
      reveal().dispatchEvent(down);
    });
    expect(down.defaultPrevented).toBe(true);
  });

  it("forwards its ref, onFocus and onBlur to the native input", () => {
    let element: HTMLElement | null = null;
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const { input } = mount(
      field({
        onFocus,
        onBlur,
        ref: (node: HTMLInputElement | HTMLTextAreaElement | null) => {
          element = node;
        },
      }),
    );
    expect(element).toBe(input);
    leave(input);
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it("renders a textarea with its value and no React warning", () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => {});
    const html = renderToStaticMarkup(field({ multiline: true, defaultValue: "\nHi", rows: 2 }));
    expect(html).toContain('rows="2"');
    expect(html).toContain(">\n\nHi</textarea>");
    const { input } = mount(field({ multiline: true, defaultValue: "Hi" }));
    expect(input.tagName).toBe("TEXTAREA");
    expect(input.value).toBe("Hi");
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
