import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  numberAttribute,
} from "@angular/core";
import { createId, type ProgressOptions, renderProgress } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

const number = (value: unknown) => (value === null ? null : numberAttribute(value));

/**
 * A labelled native progress bar inside a `<div>`, indeterminate while value is unset:
 * `<div bdProgress label="Uploading" [value]="40"></div>`.
 */
@Component({
  selector: "div[bdProgress]",
  exportAs: "bdProgress",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdProgress {
  readonly label = input<string | null>();
  readonly value = input<number | null | undefined, unknown>(undefined, { transform: number });
  readonly max = input<number | null | undefined, unknown>(undefined, { transform: number });
  readonly valueText = input<string | null>();
  readonly showValue = input(true, { transform: booleanAttribute });
  readonly locale = input<string | null>();
  readonly tone = input<ProgressOptions["tone"]>();
  /** The root's id; the bar's is this id plus "-bar". */
  readonly id = input<string | null>();

  /** The native `<div>`. */
  readonly element = hostElement<HTMLDivElement>([
    "bdProgress",
    "label",
    "value",
    "max",
    "valueText",
    "showValue",
    "locale",
    "tone",
  ]);

  private readonly barId = createId("bd-progress");

  protected readonly tree = useTree(() => {
    const id = this.id();
    return renderProgress(
      options<ProgressOptions>({
        label: this.label(),
        value: this.value(),
        max: this.max(),
        valueText: this.valueText(),
        showValue: this.showValue(),
        locale: this.locale(),
        tone: this.tone(),
      }),
      id ? { id } : {},
      this.barId,
    );
  }, this.element);
}
