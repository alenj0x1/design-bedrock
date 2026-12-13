import { ChangeDetectionStrategy, Component, input, numberAttribute } from "@angular/core";
import { type CardOptions, renderCard } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

const number = (value: unknown) => (value === null ? null : numberAttribute(value));

/** A flat bordered surface on `<div>`, `<section>` or `<article>`. */
@Component({
  selector: "div[bdCard], section[bdCard], article[bdCard]",
  exportAs: "bdCard",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdCard {
  /** Shown in the card header; leave out to avoid setting a browser tooltip on the host. */
  readonly title = input<string | null>();
  readonly titleLevel = input<number | null | undefined, unknown>(undefined, { transform: number });

  /** The native `<div>`, `<section>` or `<article>`. */
  readonly element = hostElement<HTMLElement>(["bdCard", "title", "titleLevel"]);

  protected readonly tree = useTree(
    (content) =>
      renderCard(
        options<CardOptions>({
          as: this.element.localName as CardOptions["as"],
          title: this.title(),
          titleLevel: this.titleLevel(),
        }),
        content,
      ),
    this.element,
  );
}
