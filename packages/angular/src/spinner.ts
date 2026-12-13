import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { renderSpinner, type SpinnerOptions } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

/** A spinner on a native `<span>` that says what is loading: `<span bdSpinner></span>`. */
@Component({
  selector: "span[bdSpinner]",
  exportAs: "bdSpinner",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdSpinner {
  /** Said to screen readers; "Loading" when unset. */
  readonly label = input<string | null>();
  readonly size = input<SpinnerOptions["size"]>();

  /** The native `<span>`. */
  readonly element = hostElement<HTMLSpanElement>(["bdSpinner", "label", "size"]);

  protected readonly tree = useTree(
    () => renderSpinner(options<SpinnerOptions>({ label: this.label(), size: this.size() })),
    this.element,
  );
}
