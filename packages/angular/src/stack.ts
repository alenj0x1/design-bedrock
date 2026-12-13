import { booleanAttribute, Directive, input } from "@angular/core";
import { type StackOptions, stackAttrs } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { useRoot } from "./tree.ts";

/**
 * A flex column or row on `<div>`, `<section>`, `<header>`, `<footer>`, `<main>`, `<nav>` or
 * `<form>`: `<div bdStack direction="row" gap="2">…</div>`.
 */
@Directive({
  selector:
    "div[bdStack], section[bdStack], header[bdStack], footer[bdStack], main[bdStack], nav[bdStack], form[bdStack]",
  exportAs: "bdStack",
})
export class BdStack {
  readonly direction = input<StackOptions["direction"]>();
  readonly gap = input<StackOptions["gap"]>();
  readonly align = input<StackOptions["align"]>();
  readonly justify = input<StackOptions["justify"]>();
  readonly wrap = input(false, { transform: booleanAttribute });
  readonly action = input<string | null>();
  readonly method = input<StackOptions["method"]>();

  /** The native layout or form element. */
  readonly element = hostElement<HTMLElement>([
    "bdStack",
    "direction",
    "gap",
    "align",
    "justify",
    "wrap",
    "action",
    "method",
  ]);

  constructor() {
    useRoot(
      () =>
        stackAttrs(
          options<StackOptions>({
            as: this.element.localName as StackOptions["as"],
            direction: this.direction(),
            gap: this.gap(),
            align: this.align(),
            justify: this.justify(),
            wrap: this.wrap(),
            action: this.action(),
            method: this.method(),
          }),
        ),
      this.element,
    );
  }
}
