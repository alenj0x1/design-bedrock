import { ChangeDetectionStrategy, Component, input, numberAttribute } from "@angular/core";
import { renderSkeleton, type SkeletonOptions } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

/** A placeholder on a native `<div>` while content loads: `<div bdSkeleton lines="3"></div>`. */
@Component({
  selector: "div[bdSkeleton]",
  exportAs: "bdSkeleton",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdSkeleton {
  readonly shape = input<SkeletonOptions["shape"]>();
  readonly lines = input<number | undefined, unknown>(undefined, { transform: numberAttribute });
  readonly size = input<SkeletonOptions["size"]>();

  /** The native `<div>`. */
  readonly element = hostElement<HTMLDivElement>(["bdSkeleton", "shape", "lines", "size"]);

  protected readonly tree = useTree(
    () =>
      renderSkeleton(
        options<SkeletonOptions>({ shape: this.shape(), lines: this.lines(), size: this.size() }),
      ),
    this.element,
  );
}
