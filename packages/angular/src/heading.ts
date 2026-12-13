import { Directive, input } from "@angular/core";
import { type HeadingOptions, renderHeading } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { useRoot } from "./tree.ts";

/** A heading on `<h1>` to `<h6>` with a separate visual size: `<h2 bdHeading size="xl">…</h2>`. */
@Directive({
  selector:
    "h1[bdHeading], h2[bdHeading], h3[bdHeading], h4[bdHeading], h5[bdHeading], h6[bdHeading]",
  exportAs: "bdHeading",
})
export class BdHeading {
  readonly size = input<HeadingOptions["size"]>();

  /** The native `<h1>`..`<h6>`. */
  readonly element = hostElement<HTMLHeadingElement>(["bdHeading", "size"]);

  constructor() {
    const level = Number(this.element.localName.slice(1)) as HeadingOptions["level"];
    useRoot(
      () => renderHeading(options<HeadingOptions>({ level, size: this.size() }), []).attrs,
      this.element,
    );
  }
}
