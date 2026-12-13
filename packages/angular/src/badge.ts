import { Directive, input } from "@angular/core";
import { type BadgeOptions, badgeAttrs } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { useRoot } from "./tree.ts";

/** A short status or count on a native `<span>`: `<span bdBadge tone="success">Paid</span>`. */
@Directive({ selector: "span[bdBadge]", exportAs: "bdBadge" })
export class BdBadge {
  readonly tone = input<BadgeOptions["tone"]>();
  readonly variant = input<BadgeOptions["variant"]>();
  readonly size = input<BadgeOptions["size"]>();

  /** The native `<span>`. */
  readonly element = hostElement<HTMLSpanElement>(["bdBadge", "tone", "variant", "size"]);

  constructor() {
    useRoot(
      () =>
        badgeAttrs(
          options<BadgeOptions>({ tone: this.tone(), variant: this.variant(), size: this.size() }),
        ),
      this.element,
    );
  }
}
