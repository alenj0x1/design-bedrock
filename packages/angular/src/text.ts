import { Directive, input } from "@angular/core";
import { renderText, type TextOptions } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { useRoot } from "./tree.ts";

/** Body or secondary copy on `<p>`, `<span>`, `<small>` or `<strong>`. */
@Directive({
  selector: "p[bdText], span[bdText], small[bdText], strong[bdText]",
  exportAs: "bdText",
})
export class BdText {
  readonly size = input<TextOptions["size"]>();
  readonly tone = input<TextOptions["tone"]>();
  readonly weight = input<TextOptions["weight"]>();

  /** The native text element. */
  readonly element = hostElement<HTMLElement>(["bdText", "size", "tone", "weight"]);

  constructor() {
    useRoot(
      () =>
        renderText(
          options<TextOptions>({
            as: this.element.localName as TextOptions["as"],
            size: this.size(),
            tone: this.tone(),
            weight: this.weight(),
          }),
          [],
        ).attrs,
      this.element,
    );
  }
}
