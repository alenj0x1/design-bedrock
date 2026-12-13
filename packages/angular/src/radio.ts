import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  model,
} from "@angular/core";
import {
  createId,
  needsId,
  type RadioAttrs,
  type RadioGroupAttrs,
  type RadioGroupOptions,
  type RadioGroupState,
  type RadioOptions,
  renderRadio,
  renderRadioGroup,
} from "@design-bedrock/core";
import { attributes, hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

/**
 * A native `<fieldset>` whose radios share a name, so the browser handles the arrow keys:
 * `<fieldset bdRadioGroup legend="Plan" [(value)]="plan"><label bdRadio value="pro">Pro</label>
 * </fieldset>`.
 */
@Component({
  selector: "fieldset[bdRadioGroup]",
  exportAs: "bdRadioGroup",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdRadioGroup {
  readonly legend = input<string | null>();
  /** The name of every radio inside; one is made when it is left out. */
  readonly name = input<string | null>();
  /** The value of the checked radio. Two-way: `[(value)]`. */
  readonly value = model<string | null>();
  readonly orientation = input<RadioGroupOptions["orientation"]>();
  readonly description = input<string | null>();
  readonly error = input<string | null>();
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly size = input<RadioGroupOptions["size"]>();
  /** The fieldset's id; its description and error ids are made from it. */
  readonly id = input<string | null>();
  readonly ariaDescribedby = input<string | null>(undefined, { alias: "aria-describedby" });

  /** The native `<fieldset>`. */
  readonly element = hostElement<HTMLFieldSetElement>([
    "bdRadioGroup",
    "legend",
    "name",
    "value",
    "orientation",
    "description",
    "error",
    "invalid",
    "required",
    "disabled",
    "size",
    "aria-describedby",
  ]);

  private readonly fallbackId = createId("bd-radio-group");
  private readonly fallbackName = createId("bd-radio");

  /** What each radio inside gets from the group. */
  readonly state = (): RadioGroupState => ({
    name: this.name() ?? this.fallbackName,
    value: this.value(),
    required: this.required(),
    invalid: Boolean(this.invalid() || this.error()),
  });

  protected readonly tree = useTree((content) => {
    const group = options<RadioGroupOptions>({
      legend: this.legend(),
      name: this.name() ?? this.fallbackName,
      value: this.value(),
      orientation: this.orientation(),
      description: this.description(),
      error: this.error(),
      invalid: this.invalid(),
      required: this.required(),
      disabled: this.disabled(),
      size: this.size(),
    });
    const id = this.id() ?? (needsId(group) ? this.fallbackId : undefined);
    const extra = attributes<keyof RadioGroupAttrs>({
      id,
      "aria-describedby": this.ariaDescribedby(),
    });
    return renderRadioGroup(group, content, extra);
  }, this.element);
}

/** One choice of a bdRadioGroup, its text inside; the group gives it its name and state. */
@Component({
  selector: "label[bdRadio]",
  exportAs: "bdRadio",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
  host: { "(change)": "onChange($event)" },
})
export class BdRadio {
  readonly value = input<string | null>();
  readonly description = input<string | null>();
  readonly disabled = input(false, { transform: booleanAttribute });
  // Passthrough attributes go on the input, not on the label.
  readonly id = input<string | null>();
  readonly ariaLabel = input<string | null>(undefined, { alias: "aria-label" });
  readonly ariaDescribedby = input<string | null>(undefined, { alias: "aria-describedby" });

  /** The native `<label>`. */
  readonly element = hostElement<HTMLLabelElement>([
    "bdRadio",
    "value",
    "description",
    "disabled",
    "id",
    "aria-label",
    "aria-describedby",
  ]);

  private readonly group = inject(BdRadioGroup, { optional: true });
  private readonly fallbackId = createId("bd-radio");

  protected readonly tree = useTree((content) => {
    const radio = options<RadioOptions>({
      value: this.value(),
      description: this.description(),
      disabled: this.disabled(),
    });
    const id = this.id() ?? (needsId(radio) ? this.fallbackId : undefined);
    const extra = attributes<keyof RadioAttrs>({
      id,
      "aria-label": this.ariaLabel(),
      "aria-describedby": this.ariaDescribedby(),
    });
    return renderRadio(radio, content, extra, this.group?.state());
  }, this.element);

  constructor() {
    // The checked attribute only sets where the radio starts.
    afterRenderEffect(() => {
      const input = this.tree.parts.get<HTMLInputElement>("input");
      const value = this.group?.value();
      if (input && this.group) input.checked = value != null && value === this.value();
    });
  }

  protected onChange(event: Event): void {
    const input = this.tree.parts.get<HTMLInputElement>("input");
    const value = this.value();
    if (input && event.target === input && input.checked && value != null) {
      this.group?.value.set(value);
    }
  }
}
