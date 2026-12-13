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
  needsId,
  renderSwitch,
  type SwitchAttrs,
  type SwitchOptions,
} from "@design-bedrock/core";
import { attributes, hostElement, isOn, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

/**
 * A native checkbox with role="switch" in its `<label>`, the text inside:
 * `<label bdSwitch [(checked)]="sync">Sync</label>`.
 */
@Component({
  selector: "label[bdSwitch]",
  exportAs: "bdSwitch",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
  host: { "(change)": "onChange($event)" },
})
export class BdSwitch {
  /** Two-way: `[(checked)]`. */
  readonly checked = model<boolean>(false);
  readonly description = input<string | null>();
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly size = input<SwitchOptions["size"]>();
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
    "bdSwitch",
    "checked",
    "description",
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

  private readonly fallbackId = createId("bd-switch");

  protected readonly tree = useTree((content) => {
    const choice = options<SwitchOptions>({
      checked: isOn(this.checked()),
      description: this.description(),
      required: this.required(),
      disabled: this.disabled(),
      size: this.size(),
    });
    const id = this.id() ?? (needsId(choice) ? this.fallbackId : undefined);
    const extra = attributes<keyof SwitchAttrs>({
      id,
      name: this.name(),
      value: this.value(),
      form: this.form(),
      "aria-label": this.ariaLabel(),
      "aria-describedby": this.ariaDescribedby(),
      "aria-controls": this.ariaControls(),
    });
    return renderSwitch(choice, content, extra);
  }, this.element);

  constructor() {
    // The checked attribute only sets where the switch starts.
    afterRenderEffect(() => {
      const input = this.tree.parts.get<HTMLInputElement>("input");
      if (input) input.checked = isOn(this.checked());
    });
  }

  protected onChange(event: Event): void {
    const input = this.tree.parts.get<HTMLInputElement>("input");
    if (input && event.target === input) this.checked.set(input.checked);
  }
}
