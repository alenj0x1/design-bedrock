import {
  announce,
  counterState,
  describedBy,
  errorText,
  fieldIds,
  setNativeValue,
  shouldValidate,
  showsCounter,
  toTiming,
  type ValidationEvent,
} from "@design-bedrock/core";

type Input = HTMLInputElement | HTMLTextAreaElement;

/** How long after leaving a field its error is said, so it does not cut the next label off. */
export const ANNOUNCE_DELAY = 500;

/** Inputs the person has changed, and the pending announcement of each. */
const dirty = new WeakSet<Input>();
const timers = new WeakMap<Input, ReturnType<typeof setTimeout>>();

/**
 * Field behavior as listeners on a root (the document, or an element), so it reaches every field
 * inside it rendered by the core, including those of screen documents and those added later.
 * Everything is read from the DOM.
 */
export function startFields(doc: Document | Element): void {
  doc.addEventListener("input", onInput);
  doc.addEventListener("focusout", onFocusOut);
  // invalid does not bubble: capture still sees it.
  doc.addEventListener("invalid", onInvalid, true);
  doc.addEventListener("submit", onSubmit, true);
  doc.addEventListener("mousedown", keepFocus);
  doc.addEventListener("click", onAction);
}

interface Field {
  root: HTMLElement;
  input: Input;
}

function fieldOf(target: EventTarget | null): Field | null {
  const root = target instanceof Element ? target.closest<HTMLElement>(".bd-field") : null;
  const input = root?.querySelector<Input>(":scope > .bd-field__control > .bd-field__input");
  return root && input ? { root, input } : null;
}

function isInput(target: EventTarget | null, field: Field): boolean {
  return target === field.input;
}

function onInput(event: Event): void {
  const field = fieldOf(event.target);
  if (!field || !isInput(event.target, field)) return;
  dirty.add(field.input);
  validate(field, "input");
}

/** Leaving the field: focus going to its own buttons does not count. */
function onFocusOut(event: Event): void {
  const field = fieldOf(event.target);
  if (!field) return;
  const next = (event as FocusEvent).relatedTarget;
  if (next instanceof Node && field.root.contains(next)) return;
  validate(field, "blur");
}

/** The field shows the message itself, instead of the browser's bubble. */
function onInvalid(event: Event): void {
  const field = fieldOf(event.target);
  if (!field || !isInput(event.target, field)) return;
  event.preventDefault();
  validate(field, "submit");
  const { input } = field;
  const form = input.form;
  if (form && firstInvalid(form) === input && input.ownerDocument.activeElement !== input) {
    input.focus();
  }
}

/**
 * A value over the limit that nobody edited yet has no custom validity, so the form passed its
 * checks: set it now and check again, which shows the errors and stops this submit.
 */
function onSubmit(event: Event): void {
  const form = event.target;
  if (!(form instanceof Element) || form.localName !== "form") return;
  let over = false;
  for (const root of form.querySelectorAll<HTMLElement>(".bd-field[data-bd-max-length]")) {
    const field = fieldOf(root);
    if (field && field.input.form === form) {
      render(field);
      if (!field.input.validity.valid) over = true;
    }
  }
  if (over) {
    event.preventDefault();
    event.stopImmediatePropagation();
    (form as HTMLFormElement).reportValidity();
  }
}

/** Pressing a button with the mouse keeps the focus in the input. */
function keepFocus(event: Event): void {
  const target = event.target instanceof Element ? event.target : null;
  const field = fieldOf(target);
  if (
    field &&
    target?.closest(".bd-field__action") &&
    field.input.ownerDocument.activeElement === field.input
  ) {
    event.preventDefault();
  }
}

function onAction(event: Event): void {
  const button =
    event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>(".bd-field__action")
      : null;
  const field = fieldOf(button);
  if (!button || !field || button.disabled) return;
  const action = button.getAttribute("data-bd-action");
  if (action === "clear") {
    setNativeValue(field.input, "");
    field.input.focus();
  } else if (action === "reveal") {
    const revealed = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(revealed));
    field.input.setAttribute("type", revealed ? "text" : "password");
  }
}

/** What the field's HTML says about it. */
function read({ root, input }: Field) {
  const max = Number(root.getAttribute("data-bd-max-length"));
  const maxLength = Number.isInteger(max) && max > 0 ? max : null;
  const counter =
    maxLength === null
      ? null
      : counterState(input.value, maxLength, {
          counterLabel: root.getAttribute("data-bd-counter-label"),
          counterOverLabel: root.getAttribute("data-bd-counter-over-label"),
        });
  return {
    timing: toTiming(root.getAttribute("data-bd-validation-timing")),
    counter,
    shown: input.getAttribute("aria-invalid") === "true",
  };
}

/** Brings the counter, Clear, the error and aria-describedby in line with the value. */
function render(field: Field, message?: string): void {
  const { root, input } = field;
  const { counter, shown } = read(field);
  input.setCustomValidity(counter?.over ? counter.text : "");
  const counterElement = root.querySelector<HTMLElement>(":scope > .bd-field__counter");
  if (counterElement && counter) {
    counterElement.textContent = counter.text;
    counterElement.toggleAttribute("hidden", !showsCounter(counter, shown));
    counterElement.toggleAttribute("data-bd-over-limit", counter.over);
  }
  const clear = root.querySelector<HTMLElement>('[data-bd-action="clear"]');
  if (clear) clear.hidden = input.value === "";
  const error = root.querySelector<HTMLElement>(":scope > .bd-field__error");
  error?.toggleAttribute("hidden", !shown);
  const text = error?.querySelector(".bd-field__error-text");
  if (text && message !== undefined) text.textContent = message;

  // The ids the app passed in stay first; the field manages its own.
  const own = new Set(Object.values(fieldIds(input.id)));
  const given = (input.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter((id) => id && !own.has(id))
    .join(" ");
  const list = describedBy(input.id, {
    given,
    prefix: root.querySelector(":scope > .bd-field__control > .bd-field__prefix") !== null,
    suffix: root.querySelector(":scope > .bd-field__control > .bd-field__suffix") !== null,
    description: root.querySelector(":scope > .bd-field__description") !== null,
    error: shown && error !== null,
    counter: counter !== null && showsCounter(counter, shown),
  });
  if (list) input.setAttribute("aria-describedby", list);
  else input.removeAttribute("aria-describedby");
}

function validate(field: Field, event: ValidationEvent): void {
  const { root, input } = field;
  render(field);
  const { timing, counter, shown } = read(field);
  if (!shouldValidate(timing, event, { dirty: dirty.has(input), shown })) return;
  const invalid = !input.validity.valid;
  input.setAttribute("aria-invalid", String(invalid));
  const message = invalid
    ? errorText({
        over: counter?.over === true,
        overText: counter?.text,
        errorMessage: root.getAttribute("data-bd-error-message"),
        validationMessage: input.validationMessage,
      })
    : undefined;
  render(field, message);
  clearTimeout(timers.get(input));
  if (message && event === "blur") {
    const doc = input.ownerDocument;
    timers.set(
      input,
      setTimeout(() => announce(message, doc), ANNOUNCE_DELAY),
    );
  }
}

function firstInvalid(form: HTMLFormElement): Element | undefined {
  return [...form.elements].find(
    (element) => "validity" in element && !(element as HTMLInputElement).validity.valid,
  );
}
