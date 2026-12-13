import { Directive, input } from "@angular/core";
import { type DividerOptions, renderDivider } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { useRoot } from "./tree.ts";

/** A thin line on a native `<hr>`: `<hr bdDivider orientation="vertical" />`. */
@Directive({ selector: "hr[bdDivider]", exportAs: "bdDivider" })
export class BdDivider {
  readonly orientation = input<DividerOptions["orientation"]>();

  /** The native `<hr>`. */
  readonly element = hostElement<HTMLHRElement>(["bdDivider", "orientation"]);

  constructor() {
    useRoot(
      () => renderDivider(options<DividerOptions>({ orientation: this.orientation() })).attrs,
      this.element,
    );
  }
}
