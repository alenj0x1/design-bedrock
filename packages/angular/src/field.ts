import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  model,
  numberAttribute,
  signal,
} from "@angular/core";
import {
  announce,
  counterState,
  createId,
  errorText,
  type FieldAttrs,
  type FieldOptions,
  renderField,
  setNativeValue,
  shouldValidate,
  toTiming,
  type ValidationEvent,
} from "@design-bedrock/core";
import { attributes, hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

type Input = HTMLInputElement | HTMLTextAreaElement;

/** How long after leaving a field its error is said, as in the vanilla behavior. */
const ANNOUNCE_DELAY = 500;

const number = (value: unknown) => (value === null ? null : numberAttribute(value));

/**
 * A labelled text field or text area on a native `<div>`: `<div bdField label="Email"
 * type="email" required [(value)]="email"></div>`. It checks itself as validationTiming says;
 * invalid and errorMessage add an error the app found, which stays until the app clears it.
 */
@Component({
  selector: "div[bdField]",
  exportAs: "bdField",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
  host: {
    "(input)": "onInput($event)",
    "(focusout)": "onFocusOut($event)",
    "(mousedown)": "onMouseDown($event)",
    "(click)": "onClick($event)",
  },
})
export class BdField {
  readonly label = input<string | null>();
  readonly description = input<string | null>();
  readonly placeholder = input<string | null>();
  /** Two-way: `[(value)]`. */
  readonly value = model<string>("");
  readonly name = input<string | null>();
  readonly type = input<FieldOptions["type"]>();
  readonly multiline = input(false, { transform: booleanAttribute });
  readonly rows = input<number | null | undefined, unknown>(undefined, { transform: number });
  readonly size = input<FieldOptions["size"]>();
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readOnly = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly errorMessage = input<string | null>();
  readonly necessityIndicator = input<FieldOptions["necessityIndicator"]>();
  readonly optionalLabel = input<string | null>();
  readonly requiredLabel = input<string | null>();
  readonly maxLength = input<number | null | undefined, unknown>(undefined, {
    transform: number,
  });
  readonly counterLabel = input<string | null>();
  readonly counterOverLabel = input<string | null>();
  readonly prefix = input<string | null>();
  readonly suffix = input<string | null>();
  readonly startIcon = input<FieldOptions["startIcon"]>();
  readonly clearable = input(false, { transform: booleanAttribute });
  readonly clearLabel = input<string | null>();
  readonly revealable = input(false, { transform: booleanAttribute });
  readonly revealLabel = input<string | null>();
  readonly autocomplete = input<string | null>();
  readonly inputMode = input<FieldOptions["inputMode"]>();
  readonly validationTiming = input<FieldOptions["validationTiming"]>();
  // Passthrough attributes go on the input, not on the field.
  readonly id = input<string | null>();
  readonly form = input<string | null>();
  readonly pattern = input<string | null>();
  readonly minlength = input<string | null>();
  readonly spellcheck = input<string | null>();
  readonly autocapitalize = input<string | null>();
  readonly enterkeyhint = input<string | null>();
  readonly ariaDescribedby = input<string | null>(undefined, { alias: "aria-describedby" });

  /** The native `<div>`. */
  readonly element = hostElement<HTMLDivElement>([
    "bdField",
    "label",
    "description",
    "placeholder",
    "value",
    "name",
    "type",
    "multiline",
    "rows",
    "size",
    "required",
    "disabled",
    "readOnly",
    "invalid",
    "errorMessage",
    "necessityIndicator",
    "optionalLabel",
    "requiredLabel",
    "maxLength",
    "counterLabel",
    "counterOverLabel",
    "prefix",
    "suffix",
    "startIcon",
    "clearable",
    "clearLabel",
    "revealable",
    "revealLabel",
    "autocomplete",
    "inputMode",
    "validationTiming",
    "id",
    "form",
    "pattern",
    "minlength",
    "spellcheck",
    "autocapitalize",
    "enterkeyhint",
    "aria-describedby",
  ]);

  private readonly fallbackId = createId("bd-field");
  private readonly nativeError = signal<string | null>(null);
  private readonly revealed = signal(false);
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  private readonly options = (): FieldOptions =>
    options<FieldOptions>({
      label: this.label(),
      description: this.description(),
      placeholder: this.placeholder(),
      value: this.value(),
      name: this.name(),
      type: this.type(),
      multiline: this.multiline(),
      rows: this.rows(),
      size: this.size(),
      required: this.required(),
      disabled: this.disabled(),
      readOnly: this.readOnly(),
      invalid: this.invalid(),
      errorMessage: this.errorMessage(),
      necessityIndicator: this.necessityIndicator(),
      optionalLabel: this.optionalLabel(),
      requiredLabel: this.requiredLabel(),
      maxLength: this.maxLength(),
      counterLabel: this.counterLabel(),
      counterOverLabel: this.counterOverLabel(),
      prefix: this.prefix(),
      suffix: this.suffix(),
      startIcon: this.startIcon(),
      clearable: this.clearable(),
      clearLabel: this.clearLabel(),
      revealable: this.revealable(),
      revealLabel: this.revealLabel(),
      autocomplete: this.autocomplete(),
      inputMode: this.inputMode(),
      validationTiming: this.validationTiming(),
    });

  protected readonly tree = useTree(() => {
    const field = this.options();
    const extra = attributes<keyof FieldAttrs>({
      form: this.form(),
      pattern: this.pattern(),
      minlength: this.minlength(),
      spellcheck: this.spellcheck(),
      autocapitalize: this.autocapitalize(),
      enterkeyhint: this.enterkeyhint(),
      "aria-describedby": this.ariaDescribedby(),
    });
    return renderField(
      { ...field, invalid: field.invalid === true || this.nativeError() !== null },
      { ...extra, id: this.id() ?? this.fallbackId },
      { revealed: this.revealed(), error: this.nativeError() },
    );
  }, this.element);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterRenderEffect(() => {
      const input = this.input();
      if (!input) return;
      const value = this.value();
      // The value attribute, and a textarea's text, only set where the field starts.
      if (input.value !== value) input.value = value;
      // Over the limit the field is invalid for the form too, so it cannot be sent.
      const max = this.maxLength();
      const counter = typeof max === "number" ? counterState(value, max, this.options()) : null;
      input.setCustomValidity(counter?.over ? counter.text : "");
    });
    afterNextRender(() => {
      // invalid does not bubble: a capturing listener on the host hears its input's.
      const onInvalid = (event: Event) => this.onInvalid(event);
      this.element.addEventListener("invalid", onInvalid, true);
      destroyRef.onDestroy(() => {
        this.element.removeEventListener("invalid", onInvalid, true);
        clearTimeout(this.timer);
      });
    });
  }

  private input(): Input | undefined {
    return this.tree.parts.get<Input>("input");
  }

  private validate(input: Input, event: ValidationEvent): void {
    const field = this.options();
    const max = this.maxLength();
    const state = typeof max === "number" ? counterState(input.value, max, field) : null;
    input.setCustomValidity(state?.over ? state.text : "");
    const timing = toTiming(field.validationTiming);
    if (!shouldValidate(timing, event, { dirty: this.dirty, shown: this.nativeError() !== null })) {
      return;
    }
    const message = input.validity.valid
      ? null
      : errorText({
          over: state?.over === true,
          overText: state?.text ?? "",
          errorMessage: field.errorMessage,
          validationMessage: input.validationMessage,
        });
    this.nativeError.set(message);
    clearTimeout(this.timer);
    if (message && event === "blur") {
      const doc = input.ownerDocument;
      this.timer = setTimeout(() => announce(message, doc), ANNOUNCE_DELAY);
    }
  }

  protected onInput(event: Event): void {
    const input = this.input();
    if (!input || event.target !== input) return;
    this.dirty = true;
    this.value.set(input.value);
    this.validate(input, "input");
  }

  /** Leaving the field: focus going to its own buttons does not count. */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (next instanceof Node && this.element.contains(next)) return;
    const input = this.input();
    if (input) this.validate(input, "blur");
  }

  private onInvalid(event: Event): void {
    const input = this.input();
    if (!input || event.target !== input) return;
    event.preventDefault();
    this.validate(input, "submit");
    const form = input.form;
    if (form && firstInvalid(form) === input && input.ownerDocument.activeElement !== input) {
      input.focus();
    }
  }

  /** Pressing a button with the mouse keeps the focus in the input. */
  protected onMouseDown(event: MouseEvent): void {
    const input = this.input();
    if (input && this.isAction(event.target) && input.ownerDocument.activeElement === input) {
      event.preventDefault();
    }
  }

  protected onClick(event: MouseEvent): void {
    const input = this.input();
    if (!input) return;
    const clear = this.tree.parts.get("clear");
    const reveal = this.tree.parts.get("reveal");
    const target = event.target instanceof Node ? event.target : null;
    if (clear && target && clear.contains(target)) {
      setNativeValue(input, "");
      input.focus();
    } else if (reveal && target && reveal.contains(target)) {
      this.revealed.update((on) => !on);
    }
  }

  private isAction(target: EventTarget | null): boolean {
    if (!(target instanceof Node)) return false;
    return ["clear", "reveal"].some((part) => this.tree.parts.get(part)?.contains(target));
  }
}

function firstInvalid(form: HTMLFormElement): Element | undefined {
  return [...form.elements].find(
    (element) => "validity" in element && !(element as HTMLInputElement).validity.valid,
  );
}
