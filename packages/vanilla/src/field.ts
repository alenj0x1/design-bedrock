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

/**
 * Adds the behavior of one field rendered by the core: checks it when its timing says, keeps the
 * counter, aria-describedby and the error up to date, and wires Clear and Show password. Returns a
 * function that removes every listener.
 */
export function enhanceField(root: HTMLElement): () => void {
  const input = root.querySelector<Input>(":scope > .bd-field__control > .bd-field__input");
  if (!input) return () => {};
  const doc = root.ownerDocument;
  const error = root.querySelector<HTMLElement>(":scope > .bd-field__error");
  const messageText = error?.querySelector<HTMLElement>(".bd-field__error-text") ?? null;
  const counter = root.querySelector<HTMLElement>(":scope > .bd-field__counter");
  const timing = toTiming(root.getAttribute("data-bd-validation-timing"));
  const max = Number(root.getAttribute("data-bd-max-length"));
  const maxLength = Number.isInteger(max) && max > 0 ? max : null;
  const labels = {
    counterLabel: root.getAttribute("data-bd-counter-label"),
    counterOverLabel: root.getAttribute("data-bd-counter-over-label"),
  };
  const ids = fieldIds(input.id);
  // aria-describedby as rendered, without the ids this field manages: what the app passed in.
  const own = new Set(Object.values(ids));
  const given = (input.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter((id) => id && !own.has(id))
    .join(" ");
  const parts = {
    prefix: root.querySelector(`:scope > .bd-field__control > .bd-field__prefix`) !== null,
    suffix: root.querySelector(`:scope > .bd-field__control > .bd-field__suffix`) !== null,
    description: root.querySelector(":scope > .bd-field__description") !== null,
  };
  // The app's message, rendered into the error even while hidden.
  const appMessage = messageText?.textContent ?? "";
  const clear = root.querySelector<HTMLButtonElement>('[data-bd-action="clear"]');
  const reveal = root.querySelector<HTMLButtonElement>('[data-bd-action="reveal"]');

  let shown = input.getAttribute("aria-invalid") === "true";
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const controller = new AbortController();
  const { signal } = controller;

  const counterNow = () =>
    maxLength === null ? null : counterState(input.value, maxLength, labels);

  const render = () => {
    const state = counterNow();
    if (counter && state) {
      counter.textContent = state.text;
      counter.toggleAttribute("hidden", !showsCounter(state, shown));
      counter.toggleAttribute("data-bd-over-limit", state.over);
    }
    input.setCustomValidity(state?.over ? state.text : "");
    if (clear) clear.hidden = input.value === "";
    input.setAttribute("aria-invalid", String(shown));
    error?.toggleAttribute("hidden", !shown);
    const list = describedBy(input.id, {
      given,
      ...parts,
      error: shown && error !== null,
      counter: state !== null && showsCounter(state, shown),
    });
    if (list) input.setAttribute("aria-describedby", list);
    else input.removeAttribute("aria-describedby");
  };

  const validate = (event: ValidationEvent) => {
    render();
    if (!shouldValidate(timing, event, { dirty, shown })) return;
    const state = counterNow();
    shown = !input.validity.valid;
    if (shown && messageText) {
      messageText.textContent = errorText({
        over: state?.over === true,
        overText: state?.text ?? "",
        errorMessage: appMessage,
        validationMessage: input.validationMessage,
      });
    }
    render();
    clearTimeout(timer);
    if (shown && event === "blur") {
      const message = messageText?.textContent ?? "";
      timer = setTimeout(() => announce(message, doc), ANNOUNCE_DELAY);
    }
  };

  input.addEventListener(
    "input",
    () => {
      dirty = true;
      validate("input");
    },
    { signal },
  );
  // Leaving the field: focus going to its own buttons does not count.
  root.addEventListener(
    "focusout",
    (event) => {
      const next = event.relatedTarget;
      if (next instanceof Node && root.contains(next)) return;
      validate("blur");
    },
    { signal },
  );
  input.addEventListener(
    "invalid",
    (event) => {
      // The field shows the message itself, instead of the browser's bubble.
      event.preventDefault();
      validate("submit");
      const form = input.form;
      if (form && firstInvalid(form) === input && doc.activeElement !== input) input.focus();
    },
    { signal },
  );
  // Pressing a button with the mouse keeps the focus in the input.
  root.addEventListener(
    "mousedown",
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(".bd-field__action") && doc.activeElement === input) {
        event.preventDefault();
      }
    },
    { signal },
  );
  clear?.addEventListener(
    "click",
    () => {
      setNativeValue(input, "");
      input.focus();
    },
    { signal },
  );
  reveal?.addEventListener(
    "click",
    () => {
      const revealed = reveal.getAttribute("aria-pressed") !== "true";
      reveal.setAttribute("aria-pressed", String(revealed));
      input.setAttribute("type", revealed ? "text" : "password");
    },
    { signal },
  );

  if (shown && messageText && messageText.textContent === "") {
    messageText.textContent = input.validationMessage;
  }
  render();
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}

function firstInvalid(form: HTMLFormElement): Element | undefined {
  return [...form.elements].find(
    (element) => "validity" in element && !(element as HTMLInputElement).validity.valid,
  );
}

/**
 * The <bd-field> element: put the HTML of a field inside it and it adds the behavior, in light
 * DOM. Made on demand so importing this package never touches HTMLElement (servers render HTML).
 */
export function fieldElement(base: typeof HTMLElement): CustomElementConstructor {
  return class BdField extends base {
    #cleanup: (() => void) | undefined;

    connectedCallback(): void {
      if (this.#cleanup) return;
      const root = this.querySelector<HTMLElement>(":scope > .bd-field");
      if (root) {
        this.#cleanup = enhanceField(root);
      } else if (this.ownerDocument.readyState === "loading") {
        // Defined before the parser reached the children: try again once they are there.
        this.ownerDocument.addEventListener("DOMContentLoaded", () => this.connectedCallback(), {
          once: true,
        });
      }
    }

    disconnectedCallback(): void {
      this.#cleanup?.();
      this.#cleanup = undefined;
    }
  };
}
