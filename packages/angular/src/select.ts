import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  model,
} from "@angular/core";
import {
  createId,
  type OptionOptions,
  renderOption,
  renderSelect,
  type SelectAttrs,
  type SelectOptions,
} from "@design-bedrock/core";
import { attributes, hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useRoot, useTree } from "./tree.ts";

/**
 * A native select in the box of a field, with its label, description and error, the options
 * inside: `<div bdSelect label="Country" [(value)]="country"><option bdOption value="MX">Mexico
 * </option></div>`.
 */
@Component({
  selector: "div[bdSelect]",
  exportAs: "bdSelect",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
  host: { "(change)": "onChange($event)" },
})
export class BdSelect {
  readonly label = input<string | null>();
  readonly description = input<string | null>();
  readonly error = input<string | null>();
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly size = input<SelectOptions["size"]>();
  readonly fullWidth = input(false, { transform: booleanAttribute });
  /**
   * The chosen option's value. Two-way: `[(value)]`. Left unset, the option marked selected, or
   * else the first, starts chosen.
   */
  readonly value = model<string | null>();
  // Passthrough attributes go on the native select, not on the box.
  readonly id = input<string | null>();
  readonly name = input<string | null>();
  readonly form = input<string | null>();
  readonly autocomplete = input<string | null>();
  readonly ariaDescribedby = input<string | null>(undefined, { alias: "aria-describedby" });

  /** The native `<div>`. */
  readonly element = hostElement<HTMLDivElement>([
    "bdSelect",
    "label",
    "description",
    "error",
    "invalid",
    "required",
    "disabled",
    "size",
    "fullWidth",
    "value",
    "id",
    "name",
    "form",
    "autocomplete",
    "aria-describedby",
  ]);

  private readonly fallbackId = createId("bd-select");

  protected readonly tree = useTree((content) => {
    const extra = attributes<keyof SelectAttrs>({
      id: this.id() ?? this.fallbackId,
      name: this.name(),
      form: this.form(),
      autocomplete: this.autocomplete(),
      "aria-describedby": this.ariaDescribedby(),
    });
    return renderSelect(
      options<SelectOptions>({
        label: this.label(),
        description: this.description(),
        error: this.error(),
        invalid: this.invalid(),
        required: this.required(),
        disabled: this.disabled(),
        size: this.size(),
        fullWidth: this.fullWidth(),
      }),
      content,
      extra,
    );
  }, this.element);

  constructor() {
    afterRenderEffect(() => {
      const select = this.tree.parts.get<HTMLSelectElement>("input");
      const value = this.value();
      if (select && typeof value === "string" && select.value !== value) select.value = value;
    });
  }

  protected onChange(event: Event): void {
    const select = this.tree.parts.get<HTMLSelectElement>("input");
    if (select && event.target === select) this.value.set(select.value);
  }
}

/**
 * A native option of a bdSelect, its text inside or from `label`:
 * `<option bdOption value="MX">Mexico</option>`.
 */
@Component({
  selector: "option[bdOption]",
  exportAs: "bdOption",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: "<ng-content>{{ label() }}</ng-content>",
})
export class BdOption {
  readonly label = input<string | null>();
  readonly value = input<string | null>();
  readonly placeholder = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Starts chosen when its select has no value. */
  readonly selected = input(false, { transform: booleanAttribute });

  /** The native `<option>`. */
  readonly element = hostElement<HTMLOptionElement>([
    "bdOption",
    "label",
    "value",
    "placeholder",
    "disabled",
    "selected",
  ]);

  constructor() {
    useRoot(
      () =>
        renderOption(
          options<OptionOptions>({
            label: this.label(),
            value: this.value(),
            placeholder: this.placeholder(),
            disabled: this.disabled(),
            selected: this.selected(),
          }),
        ).attrs,
      this.element,
    );
  }
}
