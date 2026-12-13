import { field } from "@design-bedrock/specs";
import { describe, expect, it } from "vitest";
import {
  type Child,
  COUNTER_THRESHOLD,
  counterState,
  countGraphemes,
  describedBy,
  errorText,
  FIELD_PASSTHROUGH,
  FIELD_TEXT,
  fieldIds,
  isVNode,
  necessity,
  renderField,
  shouldValidate,
  showsCounter,
  toTiming,
  type VNode,
} from "../src/index.ts";

/** Every element of a tree, depth first. */
function all(node: Child): VNode[] {
  if (!isVNode(node)) return [];
  return [node, ...node.children.flatMap(all)];
}
const byClass = (node: VNode, name: string) =>
  all(node).find((element) => element.attrs.class?.split(" ").includes(name));
const text = (node: Child | undefined): string =>
  node === undefined ? "" : isVNode(node) ? node.children.map(text).join("") : String(node);
const render = (options: Parameters<typeof renderField>[0], extra = {}) =>
  renderField(options, { id: "f", ...extra });
const inputOf = (node: VNode) => byClass(node, "bd-field__input") as VNode;

describe("field spec and core agree", () => {
  it("keeps the passthrough list and default texts equal to the spec", () => {
    expect([...FIELD_PASSTHROUGH]).toEqual([...field.passthrough]);
    for (const [key, value] of Object.entries(FIELD_TEXT)) {
      expect(field.options[key as keyof typeof field.options].default, key).toBe(value);
    }
  });
});

describe("renderField", () => {
  it("writes one root with the label tied to the input and nothing for defaults", () => {
    const node = render({ label: "Name", required: true });
    expect(node.tag).toBe("div");
    expect(node.attrs).toEqual({ class: "bd-field" });
    const label = byClass(node, "bd-field__label") as VNode;
    expect(label.tag).toBe("label");
    expect(label.attrs.for).toBe("f");
    expect(text(label)).toBe("Name");
    expect(inputOf(node).attrs).toEqual({
      class: "bd-field__input",
      id: "f",
      type: "text",
      required: "",
      "aria-invalid": "false",
    });
  });

  it("marks optional fields by default, and each indicator as asked", () => {
    expect(text(byClass(render({ label: "Company" }), "bd-field__necessity"))).toBe("(optional)");
    expect(byClass(render({ label: "A", required: true }), "bd-field__necessity")).toBeUndefined();
    const required = byClass(
      render({ label: "A", required: true, necessityIndicator: "required", requiredLabel: "*" }),
      "bd-field__necessity",
    ) as VNode;
    expect(text(required)).toBe("*");
    expect(required.attrs["aria-hidden"]).toBe("true");
    const both = render({ label: "A", necessityIndicator: "both", optionalLabel: "(opcional)" });
    expect(text(byClass(both, "bd-field__necessity"))).toBe("(opcional)");
    expect(byClass(render({ label: "A", necessityIndicator: "none" }), "bd-field__necessity")).toBe(
      undefined,
    );
    expect(necessity("required", false)).toBeNull();
    expect(necessity("both", true)).toBe("required");
  });

  it("reflects the input options, with name and value last as React writes them", () => {
    const input = inputOf(
      render(
        {
          label: "Email",
          type: "email",
          placeholder: "name@example.com",
          autocomplete: "email",
          inputMode: "email",
          name: "email",
          value: "a@b.co",
          readOnly: true,
          disabled: true,
        },
        { form: "signup", pattern: ".+", minlength: "3", spellcheck: "false" },
      ),
    );
    expect(Object.keys(input.attrs)).toEqual([
      "class",
      "id",
      "type",
      "form",
      "pattern",
      "minlength",
      "spellcheck",
      "placeholder",
      "autocomplete",
      "inputmode",
      "disabled",
      "readonly",
      "aria-invalid",
      "name",
      "value",
    ]);
    expect(input.attrs.value).toBe("a@b.co");
  });

  it("passes only the attributes the spec allows", () => {
    const input = inputOf(render({ label: "A" }, { onfocus: "x", style: "x" } as never));
    expect(input.attrs.onfocus).toBeUndefined();
    expect(input.attrs.style).toBeUndefined();
  });

  it("renders a textarea with its rows and the value as text", () => {
    const input = inputOf(
      render({ label: "Message", multiline: true, value: "Hi", type: "email" }),
    );
    expect(input.tag).toBe("textarea");
    expect(input.attrs.rows).toBe("3");
    expect(input.attrs.type).toBeUndefined();
    expect(input.attrs.value).toBeUndefined();
    expect(input.children).toEqual(["Hi"]);
    expect(inputOf(render({ label: "M", multiline: true, rows: 6 })).attrs.rows).toBe("6");
  });

  it("scopes the size and writes the behavior attributes the vanilla element reads", () => {
    const node = render({
      label: "A",
      size: "lg",
      validationTiming: "input",
      maxLength: 10,
      counterLabel: "Quedan {count}",
    });
    expect(node.attrs).toEqual({
      class: "bd-field",
      "data-bd-size": "lg",
      "data-bd-validation-timing": "input",
      "data-bd-max-length": "10",
      "data-bd-counter-label": "Quedan {count}",
    });
    expect(render({ label: "A", validationTiming: "blur" }).attrs).toEqual({ class: "bd-field" });
  });

  it("lists in aria-describedby what applies, the error only while shown", () => {
    const options = {
      label: "Price",
      prefix: "$",
      suffix: "USD",
      description: "Before taxes",
      errorMessage: "Enter a price",
    };
    expect(inputOf(render(options, { "aria-describedby": "help" })).attrs["aria-describedby"]).toBe(
      "help f-prefix f-suffix f-description",
    );
    const invalid = render({ ...options, invalid: true });
    expect(inputOf(invalid).attrs["aria-describedby"]).toBe(
      "f-prefix f-suffix f-description f-error",
    );
    expect(inputOf(invalid).attrs["aria-invalid"]).toBe("true");
    const error = byClass(invalid, "bd-field__error") as VNode;
    expect(error.attrs.hidden).toBeUndefined();
    expect(error.attrs.id).toBe("f-error");
    expect(text(error)).toBe("Enter a price");
    expect(all(error).some((element) => element.tag === "svg")).toBe(true);
    // The message is in the DOM while hidden too, so the vanilla element can show it.
    const hidden = byClass(render(options), "bd-field__error") as VNode;
    expect(hidden.attrs.hidden).toBe("");
    expect(text(hidden)).toBe("Enter a price");
    expect(inputOf(render({ label: "A" })).attrs["aria-describedby"]).toBeUndefined();
  });

  it("keeps the app's message apart from the one shown", () => {
    const options = {
      label: "Code",
      maxLength: 3,
      value: "abcd",
      invalid: true,
      errorMessage: "Enter your code",
    };
    const node = render(options);
    expect(node.attrs["data-bd-error-message"]).toBe("Enter your code");
    expect(text(byClass(node, "bd-field__error"))).toBe("Characters over the limit: 1");
    const native = renderField(options, { id: "f" }, { error: "Please fill out this field." });
    expect(text(byClass(native, "bd-field__error"))).toBe("Please fill out this field.");
    expect(native.attrs["data-bd-error-message"]).toBe("Enter your code");
  });

  it("shows the counter from 80% of the limit and reserves it below", () => {
    const below = render({ label: "A", maxLength: 10, value: "1234567" });
    expect((byClass(below, "bd-field__counter") as VNode).attrs.hidden).toBe("");
    expect(inputOf(below).attrs["aria-describedby"]).toBeUndefined();
    const near = render({ label: "A", maxLength: 10, value: "12345678" });
    const counter = byClass(near, "bd-field__counter") as VNode;
    expect(counter.attrs.hidden).toBeUndefined();
    expect(text(counter)).toBe("Characters left: 2");
    expect(inputOf(near).attrs["aria-describedby"]).toBe("f-counter");
    const over = byClass(render({ label: "A", maxLength: 3, value: "abcde" }), "bd-field__counter");
    expect(over?.attrs["data-bd-over-limit"]).toBe("");
    expect(text(over)).toBe("Characters over the limit: 2");
    expect(byClass(render({ label: "A" }), "bd-field__counter")).toBeUndefined();
  });

  it("adds prefix, suffix and a decorative start icon", () => {
    const node = render({ label: "Search", prefix: "$", suffix: "kg", startIcon: "search" });
    const control = byClass(node, "bd-field__control") as VNode;
    const classes = control.children.map((child) => (isVNode(child) ? child.attrs.class : ""));
    expect(classes).toEqual(["bd-field__prefix", "bd-icon", "bd-field__input", "bd-field__suffix"]);
    expect(text(byClass(node, "bd-field__prefix"))).toBe("$");
    expect((byClass(node, "bd-icon") as VNode).attrs["aria-hidden"]).toBe("true");
  });

  it("adds a Clear button, hidden while empty and absent when it cannot change", () => {
    const empty = byClass(render({ label: "A", clearable: true }), "bd-field__action") as VNode;
    expect(empty.tag).toBe("button");
    expect(empty.attrs).toMatchObject({
      type: "button",
      "aria-label": "Clear",
      "aria-controls": "f",
      "data-bd-action": "clear",
      hidden: "",
    });
    expect(empty.part).toBe("clear");
    const full = render({ label: "A", clearable: true, value: "x", clearLabel: "Borrar" });
    expect((byClass(full, "bd-field__action") as VNode).attrs.hidden).toBeUndefined();
    expect((byClass(full, "bd-field__action") as VNode).attrs["aria-label"]).toBe("Borrar");
    expect(
      byClass(render({ label: "A", clearable: true, readOnly: true }), "bd-field__action"),
    ).toBe(undefined);
    expect(
      byClass(render({ label: "A", clearable: true, disabled: true }), "bd-field__action"),
    ).toBe(undefined);
  });

  it("adds a Show password toggle only to passwords, with a label that never changes", () => {
    expect(byClass(render({ label: "A", revealable: true }), "bd-field__action")).toBeUndefined();
    const options = { label: "Password", type: "password", revealable: true } as const;
    const hidden = render(options);
    const button = byClass(hidden, "bd-field__action") as VNode;
    expect(button.attrs["aria-pressed"]).toBe("false");
    expect(button.attrs["aria-label"]).toBe("Show password");
    expect(inputOf(hidden).attrs.type).toBe("password");
    const shown = renderField(options, { id: "f" }, { revealed: true });
    expect((byClass(shown, "bd-field__action") as VNode).attrs["aria-pressed"]).toBe("true");
    expect((byClass(shown, "bd-field__action") as VNode).attrs["aria-label"]).toBe("Show password");
    expect(inputOf(shown).attrs.type).toBe("text");
    const disabled = render({ ...options, disabled: true, revealLabel: "Mostrar" });
    expect((byClass(disabled, "bd-field__action") as VNode).attrs).toMatchObject({
      disabled: "",
      "aria-label": "Mostrar",
    });
  });

  it("writes every text as text", () => {
    const html = JSON.stringify(render({ label: "<b>", description: "<script>" }));
    expect(html).toContain('"<b>"');
    expect(all(render({ label: "<b>" })).every((element) => element.tag !== "b")).toBe(true);
  });
});

describe("field helpers", () => {
  it("counts graphemes, not code units", () => {
    expect(countGraphemes("abc")).toBe(3);
    expect(countGraphemes("👍🏽")).toBe(1);
    expect(countGraphemes("🇪🇨")).toBe(1);
    expect(countGraphemes("é")).toBe(1);
    expect(countGraphemes("")).toBe(0);
  });

  it("builds the counter text and when it shows", () => {
    expect(COUNTER_THRESHOLD).toBe(0.8);
    expect(counterState("👍🏽👍🏽", 10)).toEqual({
      count: 8,
      over: false,
      shown: false,
      text: "Characters left: 8",
    });
    expect(counterState("12345678", 10).shown).toBe(true);
    expect(counterState("1234567890", 10).text).toBe("Characters left: 0");
    expect(counterState("12345", 3, { counterOverLabel: "{count} de más" })).toMatchObject({
      over: true,
      count: 2,
      text: "2 de más",
    });
  });

  it("hides the counter while the error says the text is too long", () => {
    const over = counterState("abcd", 3);
    expect(showsCounter(over, false)).toBe(true);
    expect(showsCounter(over, true)).toBe(false);
    expect(showsCounter(counterState("abc", 3), true)).toBe(true);
    expect(showsCounter(counterState("a", 3), false)).toBe(false);
    const node = render({ label: "A", maxLength: 3, value: "abcd", invalid: true });
    expect((byClass(node, "bd-field__counter") as VNode).attrs.hidden).toBe("");
    expect(text(byClass(node, "bd-field__error"))).toBe("Characters over the limit: 1");
    expect(inputOf(node).attrs["aria-describedby"]).toBe("f-error");
  });

  it("orders aria-describedby ids", () => {
    expect(fieldIds("x").error).toBe("x-error");
    expect(describedBy("x", { counter: true, error: true, description: true, given: "a" })).toBe(
      "a x-description x-error x-counter",
    );
    expect(describedBy("x", {})).toBe("");
  });

  it("blames late and forgives early", () => {
    const fresh = { dirty: false, shown: false };
    const edited = { dirty: true, shown: false };
    const shown = { dirty: true, shown: true };
    // blur: not while typing, not when leaving an untouched field, yes when leaving an edited one.
    expect(shouldValidate("blur", "input", edited)).toBe(false);
    expect(shouldValidate("blur", "blur", fresh)).toBe(false);
    expect(shouldValidate("blur", "blur", edited)).toBe(true);
    // Once shown, every change checks again so the error leaves as soon as it is fixed.
    expect(shouldValidate("blur", "input", shown)).toBe(true);
    expect(shouldValidate("input", "input", edited)).toBe(true);
    expect(shouldValidate("submit", "blur", edited)).toBe(false);
    expect(shouldValidate("submit", "input", shown)).toBe(true);
    for (const timing of ["blur", "input", "submit"] as const) {
      expect(shouldValidate(timing, "submit", fresh)).toBe(true);
    }
  });

  it("reads a timing from untrusted text", () => {
    expect(toTiming("input")).toBe("input");
    expect(toTiming("submit")).toBe("submit");
    expect(toTiming("now")).toBe("blur");
    expect(toTiming(null)).toBe("blur");
  });

  it("prefers the limit, then the app's message, then the browser's", () => {
    expect(errorText({ over: true, overText: "Too long", errorMessage: "App" })).toBe("Too long");
    expect(errorText({ errorMessage: "App", validationMessage: "Native" })).toBe("App");
    expect(errorText({ errorMessage: null, validationMessage: "Native" })).toBe("Native");
    expect(errorText({})).toBe("");
  });
});
