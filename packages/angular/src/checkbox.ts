import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  model,
} from "@angular/core";
import {
  type CheckboxAttrs,
  type CheckboxOptions,
  createId,
  needsId,
  renderCheckbox,
} from "@design-bedrock/core";
import { attributes, hostElement, isOn, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

/**
 * A native checkbox in its `<label>`, the text inside: `<label bdCheckbox [(checked)]="terms">I
 * accept the terms</label>`. `indeterminate` is the app's: clear it in (checkedChange).
 */
@Component({
  selector: "label[bdCheckbox]",
  exportAs: "bdCheckbox",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
  host: { "(change)": "onChange($event)" },
})
export class BdCheckbox {
  /** Two-way: `[(checked)]`. */
  readonly checked = model<boolean>(false);
  readonly indeterminate = input(false, { transform: booleanAttribute });
  readonly description = input<string | null>();
  readonly error = input<string | null>();
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly size = input<CheckboxOptions["size"]>();
  // Passthrough attributes go on the input, not on the label.
  readonly id = input<string | null>();
  readonly name = input<string | null>();
  readonly value = input<string | null>();
  readonly form = input<string | null>();
  readonly ariaLabel = input<string | null>(undefined, { alias: "aria-label" });
  readonly ariaDescribedby = input<string | null>(undefined, { alias: "aria-describedby" });
  readonly ariaControls = input<string | null>(undefined, { alias: "aria-controls" });

  /** The native `<label>`. */
  readonly element = hostElement<HTMLLabelElement>([
    "bdCheckbox",
    "checked",
    "indeterminate",
    "description",
    "error",
    "invalid",
    "required",
    "disabled",
    "size",
    "id",
    "name",
    "value",
    "form",
    "aria-label",
    "aria-describedby",
    "aria-controls",
  ]);

  private readonly fallbackId = createId("bd-checkbox");

  protected readonly tree = useTree((content) => {
    const choice = options<CheckboxOptions>({
      checked: isOn(this.checked()),
      indeterminate: this.indeterminate(),
      description: this.description(),
      error: this.error(),
      invalid: this.invalid(),
      required: this.required(),
      disabled: this.disabled(),
      size: this.size(),
    });
    const id = this.id() ?? (needsId(choice) ? this.fallbackId : undefined);
    const extra = attributes<keyof CheckboxAttrs>({
      id,
      name: this.name(),
      value: this.value(),
      form: this.form(),
      "aria-label": this.ariaLabel(),
      "aria-describedby": this.ariaDescribedby(),
      "aria-controls": this.ariaControls(),
    });
    return renderCheckbox(choice, content, extra);
  }, this.element);

  constructor() {
    // HTML has no attribute for the mixed state, and checked only sets where the box starts.
    afterRenderEffect(() => {
      const input = this.tree.parts.get<HTMLInputElement>("input");
      if (!input) return;
      input.checked = isOn(this.checked());
      input.indeterminate = this.indeterminate();
    });
  }

  protected onChange(event: Event): void {
    const input = this.tree.parts.get<HTMLInputElement>("input");
    if (!input || event.target !== input) return;
    this.checked.set(input.checked);
    // The click cleared the mixed state; it stays as the app says.
    input.indeterminate = this.indeterminate();
  }
}
