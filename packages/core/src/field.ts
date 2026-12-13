import type { field, OptionsOf } from "@design-bedrock/specs";
import { renderIcon } from "./icon.ts";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type FieldOptions = OptionsOf<typeof field>;
export type ValidationTiming = "blur" | "input" | "submit";

/** Attributes a field passes to its input unchanged; a test keeps it equal to the spec's list. */
export const FIELD_PASSTHROUGH = [
  "id",
  "form",
  "pattern",
  "minlength",
  "spellcheck",
  "autocapitalize",
  "enterkeyhint",
  "aria-describedby",
] as const;

export type FieldAttrs = Partial<Record<(typeof FIELD_PASSTHROUGH)[number], string>>;

/** The default texts of a field, equal to the spec's defaults (a test checks it). */
export const FIELD_TEXT = {
  optionalLabel: "(optional)",
  requiredLabel: "(required)",
  clearLabel: "Clear",
  revealLabel: "Show password",
  counterLabel: "Characters left: {count}",
  counterOverLabel: "Characters over the limit: {count}",
} as const;

/** The counter shows once the text reaches this share of maxLength. */
export const COUNTER_THRESHOLD = 0.8;

/** What only the adapters know: whether the password is shown, and the error they found. */
export interface FieldState {
  revealed?: boolean;
  /** The message to show instead of errorMessage, such as the browser's own. */
  error?: string | null;
}

/** The ids of the parts that refer to each other, made from the input's id. */
export function fieldIds(id: string) {
  return {
    input: id,
    prefix: `${id}-prefix`,
    suffix: `${id}-suffix`,
    description: `${id}-description`,
    error: `${id}-error`,
    counter: `${id}-counter`,
  };
}

let segmenter: Intl.Segmenter | null | undefined;

/** Characters as people see them: an emoji with skin tone or a flag counts as one. */
export function countGraphemes(text: string): number {
  if (segmenter === undefined) {
    segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : null;
  }
  if (!segmenter) return [...text].length;
  let count = 0;
  for (const _ of segmenter.segment(text)) count += 1;
  return count;
}

export interface CounterState {
  /** Characters left, or too many when over is true. */
  count: number;
  over: boolean;
  /** From 80% of the limit. */
  shown: boolean;
  text: string;
}

/** The counter of a field with maxLength: what it says and whether it shows. */
export function counterState(
  value: string,
  maxLength: number,
  labels: {
    counterLabel?: string | null | undefined;
    counterOverLabel?: string | null | undefined;
  } = {},
): CounterState {
  const length = countGraphemes(value);
  const over = length > maxLength;
  const count = Math.abs(maxLength - length);
  const template = over
    ? (labels.counterOverLabel ?? FIELD_TEXT.counterOverLabel)
    : (labels.counterLabel ?? FIELD_TEXT.counterLabel);
  return {
    count,
    over,
    shown: length >= maxLength * COUNTER_THRESHOLD,
    text: template.replaceAll("{count}", String(count)),
  };
}

/**
 * Whether the counter shows: from 80% of the limit, except while the field shows its error for
 * being over it, since the error then says the same.
 */
export function showsCounter(state: CounterState, invalid: boolean): boolean {
  return state.shown && !(invalid && state.over);
}

/** Which ids aria-describedby lists, in reading order. */
export function describedBy(
  id: string,
  parts: {
    given?: string | null | undefined;
    prefix?: boolean | undefined;
    suffix?: boolean | undefined;
    description?: boolean | undefined;
    error?: boolean | undefined;
    counter?: boolean | undefined;
  },
): string {
  const ids = fieldIds(id);
  const list: string[] = parts.given ? [parts.given] : [];
  if (parts.prefix) list.push(ids.prefix);
  if (parts.suffix) list.push(ids.suffix);
  if (parts.description) list.push(ids.description);
  if (parts.error) list.push(ids.error);
  if (parts.counter) list.push(ids.counter);
  return list.join(" ");
}

export type ValidationEvent = "input" | "blur" | "submit";

/**
 * Whether to check the value now. Late to blame, early to forgive: the error first shows at the
 * moment the timing says (after leaving a changed field, by default), and once shown it is checked
 * on every change so it goes away as soon as the value is fixed.
 */
export function shouldValidate(
  timing: ValidationTiming,
  event: ValidationEvent,
  state: { dirty: boolean; shown: boolean },
): boolean {
  if (event === "submit" || state.shown) return true;
  if (event === "input") return timing === "input";
  return timing !== "submit" && state.dirty;
}

/** A validation timing from untrusted text, such as an attribute; blur when unknown. */
export function toTiming(value: unknown): ValidationTiming {
  return value === "input" || value === "submit" ? value : "blur";
}

/**
 * The message of a wrong value: over the limit, the counter's words; else the app's message, or
 * the browser's own.
 */
export function errorText(parts: {
  over?: boolean | undefined;
  overText?: string | undefined;
  errorMessage?: string | null | undefined;
  validationMessage?: string | undefined;
}): string {
  if (parts.over && parts.overText) return parts.overText;
  return parts.errorMessage || parts.validationMessage || "";
}

/** Which necessity text the label shows, if any. */
export function necessity(
  indicator: FieldOptions["necessityIndicator"],
  required: boolean,
): "optional" | "required" | null {
  const shows = indicator ?? "optional";
  if (required) return shows === "required" || shows === "both" ? "required" : null;
  return shows === "optional" || shows === "both" ? "optional" : null;
}

/**
 * Sets the value of an input as if typed, so React's onChange and any input listener hear it:
 * the prototype's setter goes around the copy React keeps of the value.
 */
export function setNativeValue(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const prototype = Object.getPrototypeOf(input) as object;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (setter) setter.call(input, value);
  else input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * A field: label, control and messages. `extra.id` is required: the adapters make one (React
 * useId, vanilla createId) when the app gives none. Every text is written as text.
 */
export function renderField(
  options: FieldOptions,
  extra: FieldAttrs & { id: string },
  state: FieldState = {},
): VNode {
  const id = extra.id;
  const ids = fieldIds(id);
  const value = options.value ?? "";
  const multiline = options.multiline === true;
  const type = multiline ? null : (options.type ?? "text");
  const required = options.required === true;
  const disabled = options.disabled === true;
  const readOnly = options.readOnly === true;
  const invalid = options.invalid === true;
  const maxLength = typeof options.maxLength === "number" ? options.maxLength : null;
  const counter = maxLength === null ? null : counterState(value, maxLength, options);
  const revealable = options.revealable === true && type === "password";
  const revealed = revealable && state.revealed === true;
  const message =
    state.error ??
    errorText({
      over: invalid && counter?.over,
      overText: counter?.text,
      errorMessage: options.errorMessage,
    });

  const root: Attrs = { class: "bd-field" };
  if (options.size) root["data-bd-size"] = options.size;
  // The app's own message, for the vanilla behavior to show when it finds an error.
  if (options.errorMessage) root["data-bd-error-message"] = options.errorMessage;
  if (options.validationTiming && options.validationTiming !== "blur") {
    root["data-bd-validation-timing"] = options.validationTiming;
  }
  if (maxLength !== null) {
    root["data-bd-max-length"] = String(maxLength);
    if (options.counterLabel && options.counterLabel !== FIELD_TEXT.counterLabel) {
      root["data-bd-counter-label"] = options.counterLabel;
    }
    if (options.counterOverLabel && options.counterOverLabel !== FIELD_TEXT.counterOverLabel) {
      root["data-bd-counter-over-label"] = options.counterOverLabel;
    }
  }

  const children: Child[] = [];

  const shown = necessity(options.necessityIndicator, required);
  const label: Child[] = [options.label ?? ""];
  if (shown) {
    const text =
      shown === "optional"
        ? (options.optionalLabel ?? FIELD_TEXT.optionalLabel)
        : (options.requiredLabel ?? FIELD_TEXT.requiredLabel);
    const attrs: Attrs = { class: "bd-field__necessity" };
    // Screen readers already say "required" from the attribute.
    if (shown === "required") attrs["aria-hidden"] = "true";
    label.push(" ", h("span", attrs, [text]));
  }
  children.push(h("label", { class: "bd-field__label", for: ids.input }, label));

  const control: Child[] = [];
  if (options.prefix) {
    control.push(h("span", { class: "bd-field__prefix", id: ids.prefix }, [options.prefix]));
  }
  if (options.startIcon) control.push(renderIcon({ name: options.startIcon }));

  const input: Attrs = { class: "bd-field__input", id: ids.input };
  if (type) input.type = revealed ? "text" : type;
  if (multiline) input.rows = String(options.rows ?? 3);
  Object.assign(
    input,
    passthrough(
      FIELD_PASSTHROUGH.filter((name) => name !== "id" && name !== "aria-describedby"),
      extra,
    ),
  );
  if (options.placeholder) input.placeholder = options.placeholder;
  if (options.autocomplete) input.autocomplete = options.autocomplete;
  if (options.inputMode) input.inputmode = options.inputMode;
  if (required) input.required = "";
  if (disabled) input.disabled = "";
  if (readOnly) input.readonly = "";
  input["aria-invalid"] = String(invalid);
  const described = describedBy(id, {
    given: extra["aria-describedby"],
    prefix: Boolean(options.prefix),
    suffix: Boolean(options.suffix),
    description: Boolean(options.description),
    error: invalid,
    counter: counter !== null && showsCounter(counter, invalid),
  });
  if (described) input["aria-describedby"] = described;
  // Last, in this order, as React writes them.
  if (options.name) input.name = options.name;
  if (multiline) {
    control.push(h("textarea", input, value ? [value] : [], "input"));
  } else {
    if (value) input.value = value;
    control.push(h("input", input, [], "input"));
  }

  if (options.suffix) {
    control.push(h("span", { class: "bd-field__suffix", id: ids.suffix }, [options.suffix]));
  }
  if (options.clearable === true && !disabled && !readOnly) {
    const attrs: Attrs = {
      class: "bd-field__action",
      type: "button",
      "aria-label": options.clearLabel ?? FIELD_TEXT.clearLabel,
      "aria-controls": ids.input,
      "data-bd-action": "clear",
    };
    if (!value) attrs.hidden = "";
    control.push(h("button", attrs, [renderIcon({ name: "x" })], "clear"));
  }
  if (revealable) {
    const attrs: Attrs = {
      class: "bd-field__action",
      type: "button",
      "aria-label": options.revealLabel ?? FIELD_TEXT.revealLabel,
      "aria-controls": ids.input,
      "aria-pressed": String(revealed),
      "data-bd-action": "reveal",
    };
    if (disabled) attrs.disabled = "";
    control.push(
      h("button", attrs, [renderIcon({ name: "eye" }), renderIcon({ name: "eye-off" })], "reveal"),
    );
  }
  children.push(h("div", { class: "bd-field__control" }, control));

  if (options.description) {
    children.push(
      h("p", { class: "bd-field__description", id: ids.description }, [options.description]),
    );
  }
  const error: Attrs = { class: "bd-field__error", id: ids.error };
  if (!invalid) error.hidden = "";
  children.push(
    h("p", error, [
      renderIcon({ name: "alert-circle" }),
      h("span", { class: "bd-field__error-text" }, message ? [message] : []),
    ]),
  );
  if (counter) {
    const attrs: Attrs = { class: "bd-field__counter", id: ids.counter };
    if (counter.over) attrs["data-bd-over-limit"] = "";
    if (!showsCounter(counter, invalid)) attrs.hidden = "";
    children.push(h("p", attrs, [counter.text]));
  }

  return h("div", root, children, "root");
}
