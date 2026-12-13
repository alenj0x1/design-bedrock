// @vitest-environment jsdom
import { type FieldOptions, renderField } from "@design-bedrock/core";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ANNOUNCE_DELAY, mountDocument, start, toHtml } from "../src/index.ts";

beforeAll(() => start());
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** A field inside a form, as a page would write it. */
function mount(options: Partial<FieldOptions> & { label?: string }, extra = {}) {
  const form = document.createElement("form");
  form.innerHTML = `${toHtml(renderField({ label: "Email", ...options }, { id: "f", ...extra }))}<button>Send</button>`;
  document.body.append(form);
  const input = form.querySelector(".bd-field__input") as HTMLInputElement;
  const q = (selector: string) => form.querySelector(selector) as HTMLElement;
  return {
    form,
    input,
    error: q(".bd-field__error"),
    errorText: () => q(".bd-field__error-text").textContent,
    counter: q(".bd-field__counter"),
    clear: q('[data-bd-action="clear"]') as HTMLButtonElement,
    reveal: q('[data-bd-action="reveal"]') as HTMLButtonElement,
    other: form.querySelector("button:not(.bd-field__action)") as HTMLButtonElement,
  };
}

function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Leaves the field for another element, as Tab would. */
function leave(input: HTMLElement, next: HTMLElement) {
  input.focus();
  next.focus();
}

const describedBy = (input: HTMLElement) => input.getAttribute("aria-describedby");

describe("field behavior from start()", () => {
  it("installs its listeners once, however often start() runs", () => {
    start();
    start();
    const { input, reveal } = mount({ type: "password", revealable: true });
    reveal.click();
    expect(reveal.getAttribute("aria-pressed")).toBe("true");
    expect(input.type).toBe("text");
  });

  it("works in a mounted screen document, with Clear and Show password", () => {
    const form = document.createElement("form");
    document.body.append(form);
    mountDocument(form, {
      version: 1,
      root: {
        component: "field",
        props: { id: "q", label: "Search", type: "search", value: "design", clearable: true },
      },
    });
    const search = form.querySelector("#q") as HTMLInputElement;
    const clear = form.querySelector('[data-bd-action="clear"]') as HTMLButtonElement;
    clear.click();
    expect(search.value).toBe("");
    expect(document.activeElement).toBe(search);
    expect(clear.hidden).toBe(true);

    const container = document.createElement("div");
    form.append(container);
    mountDocument(container, {
      version: 1,
      root: {
        component: "field",
        props: { id: "pw", label: "Password", type: "password", revealable: true },
      },
    });
    const password = form.querySelector("#pw") as HTMLInputElement;
    const reveal = form.querySelector('[data-bd-action="reveal"]') as HTMLButtonElement;
    reveal.click();
    expect(password.type).toBe("text");
    expect(reveal.getAttribute("aria-pressed")).toBe("true");
  });

  it("ties the label to the input, so a click on it focuses the input", () => {
    const { form, input } = mount({});
    expect((form.querySelector("label") as HTMLLabelElement).control).toBe(input);
  });

  it("shows nothing when leaving an untouched field, and the error when leaving an edited one", () => {
    const { input, error, errorText, other } = mount({ required: true });
    leave(input, other);
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(error.hidden).toBe(true);

    input.focus();
    type(input, "a");
    type(input, "");
    // Not while typing: only once the person leaves.
    expect(input.getAttribute("aria-invalid")).toBe("false");
    other.focus();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(error.hidden).toBe(false);
    expect(errorText()).toBe(input.validationMessage);
    expect(describedBy(input)).toBe("f-error");

    // Forgiven on the first change that fixes it.
    type(input, "ana");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(error.hidden).toBe(true);
    expect(describedBy(input)).toBeNull();
  });

  it("uses the app's message instead of the browser's", () => {
    const { input, errorText, other } = mount({
      type: "email",
      errorMessage: "Enter an email like name@example.com",
    });
    input.focus();
    type(input, "ana@");
    other.focus();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(errorText()).toBe("Enter an email like name@example.com");
  });

  it("checks while typing with the input timing", () => {
    const { input } = mount({ type: "email", validationTiming: "input" });
    type(input, "ana");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    type(input, "ana@example.com");
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  it("waits for the form with the submit timing, then focuses the first wrong field", () => {
    const { form, input, other } = mount({ required: true, validationTiming: "submit" });
    input.focus();
    type(input, "a");
    type(input, "");
    other.focus();
    expect(input.getAttribute("aria-invalid")).toBe("false");
    const bubble = vi.fn();
    input.addEventListener("invalid", (event) => bubble(event.defaultPrevented));
    expect(form.checkValidity()).toBe(false);
    expect(bubble).toHaveBeenCalledWith(true);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(input);
  });

  it("keeps a description, and adds the error after it only while shown", () => {
    const { input, other } = mount(
      { required: true, description: "Your work address", prefix: "@" },
      { "aria-describedby": "help" },
    );
    expect(describedBy(input)).toBe("help f-prefix f-description");
    input.focus();
    type(input, "a");
    type(input, "");
    other.focus();
    expect(describedBy(input)).toBe("help f-prefix f-description f-error");
  });

  it("checks an error rendered by the app again once the value changes", () => {
    const { input, error, errorText } = mount({
      value: "ana",
      invalid: true,
      errorMessage: "That name is taken",
    });
    expect(error.hidden).toBe(false);
    expect(errorText()).toBe("That name is taken");
    type(input, "ana2");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(error.hidden).toBe(true);
  });

  it("says the error politely half a second after leaving", () => {
    vi.useFakeTimers();
    const { input, other } = mount({ required: true, errorMessage: "Enter your email" });
    input.focus();
    type(input, "a");
    type(input, "");
    other.focus();
    const region = () => document.querySelector("[data-bd-announcer]")?.textContent ?? "";
    vi.advanceTimersByTime(ANNOUNCE_DELAY - 10);
    expect(region()).toBe("");
    vi.advanceTimersByTime(100);
    expect(region()).toBe("Enter your email");
  });

  it("does not count moving to its own buttons as leaving", () => {
    const { input, reveal } = mount({ type: "password", revealable: true, required: true });
    input.focus();
    type(input, "a");
    type(input, "");
    reveal.focus();
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  it("updates the counter by graphemes, from 80% of the limit, and blocks over it", () => {
    const { input, counter, errorText, other } = mount({ maxLength: 5 });
    input.focus();
    type(input, "abc");
    expect(counter.hidden).toBe(true);
    expect(describedBy(input)).toBeNull();
    type(input, "abc👍🏽");
    expect(counter.hidden).toBe(false);
    expect(counter.textContent).toBe("Characters left: 1");
    expect(describedBy(input)).toBe("f-counter");
    type(input, "abcdefg");
    expect(counter.hasAttribute("data-bd-over-limit")).toBe(true);
    expect(counter.textContent).toBe("Characters over the limit: 2");
    expect(input.validity.valid).toBe(false);
    other.focus();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(errorText()).toBe("Characters over the limit: 2");
    // The error says it now, so the counter steps aside instead of repeating it.
    expect(counter.hidden).toBe(true);
    expect(describedBy(input)).toBe("f-error");
    type(input, "abcd");
    expect(input.validity.valid).toBe(true);
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(counter.hidden).toBe(false);
    expect(describedBy(input)).toBe("f-counter");
  });

  it("uses the counter texts given in the HTML", () => {
    const { input, counter } = mount({ maxLength: 2, counterLabel: "Quedan {count}" });
    type(input, "ab");
    expect(counter.textContent).toBe("Quedan 0");
  });

  it("shows the password while Show password is pressed", () => {
    const { input, reveal } = mount({ type: "password", revealable: true });
    reveal.click();
    expect(reveal.getAttribute("aria-pressed")).toBe("true");
    expect(input.type).toBe("text");
    expect(reveal.getAttribute("aria-label")).toBe("Show password");
    reveal.click();
    expect(reveal.getAttribute("aria-pressed")).toBe("false");
    expect(input.type).toBe("password");
  });

  it("clears with input and change events and keeps the focus in the input", () => {
    const { input, clear } = mount({ type: "search", clearable: true });
    expect(clear.hidden).toBe(true);
    type(input, "design");
    expect(clear.hidden).toBe(false);
    const heard = vi.fn();
    input.addEventListener("input", () => heard("input"));
    input.addEventListener("change", () => heard("change"));
    clear.focus();
    clear.click();
    expect(input.value).toBe("");
    expect(heard.mock.calls).toEqual([["input"], ["change"]]);
    expect(document.activeElement).toBe(input);
    expect(clear.hidden).toBe(true);
  });

  it("keeps the focus in the input when a button is pressed with the mouse", () => {
    const { input, reveal } = mount({ type: "password", revealable: true });
    input.focus();
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    reveal.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
  });

  it("writes a textarea whose value starts with a new line so the parser keeps it", () => {
    const html = toHtml(
      renderField({ label: "Note", multiline: true, value: "\nHi" }, { id: "n" }),
    );
    expect(html).toContain(">\n\nHi</textarea>");
    const template = document.createElement("template");
    template.innerHTML = html;
    expect((template.content.querySelector("textarea") as HTMLTextAreaElement).value).toBe("\nHi");
  });

  it("keeps the app's message when the field starts invalid and over the limit", () => {
    const { input, errorText } = mount({
      value: "abcdef",
      maxLength: 3,
      required: true,
      invalid: true,
      errorMessage: "Enter your code",
    });
    expect(errorText()).toBe("Characters over the limit: 3");
    type(input, "");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(errorText()).toBe("Enter your code");
  });

  it("stops a submit with a value over the limit that nobody edited", () => {
    const { form, input, errorText } = mount({ value: "abcdef", maxLength: 3 });
    const sent = vi.fn((event: Event) => event.preventDefault());
    form.addEventListener("submit", sent);
    form.requestSubmit();
    expect(sent).not.toHaveBeenCalled();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(errorText()).toBe("Characters over the limit: 3");
    expect(document.activeElement).toBe(input);
  });
});
