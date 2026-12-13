import { Directive, input, numberAttribute } from "@angular/core";
import { type GridOptions, gridAttrs } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { useRoot } from "./tree.ts";

const number = (value: unknown) => (value === null ? null : numberAttribute(value));

/** Equal columns on `<div>` or `<section>`: `<div bdGrid [columns]="3" gap="4">…</div>`. */
@Directive({
  selector: "div[bdGrid], section[bdGrid]",
  exportAs: "bdGrid",
})
export class BdGrid {
  readonly columns = input<number | null | undefined, unknown>(undefined, { transform: number });
  readonly minColumnWidth = input<GridOptions["minColumnWidth"]>();
  readonly gap = input<GridOptions["gap"]>();
  readonly align = input<GridOptions["align"]>();

  /** The native `<div>` or `<section>`. */
  readonly element = hostElement<HTMLElement>([
    "bdGrid",
    "columns",
    "minColumnWidth",
    "gap",
    "align",
  ]);

  constructor() {
    useRoot(
      () =>
        gridAttrs(
          options<GridOptions>({
            as: this.element.localName as GridOptions["as"],
            columns: this.columns(),
            minColumnWidth: this.minColumnWidth(),
            gap: this.gap(),
            align: this.align(),
          }),
        ),
      this.element,
    );
  }
}
