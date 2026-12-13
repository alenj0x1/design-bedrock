import { booleanAttribute, ChangeDetectionStrategy, Component, input } from "@angular/core";
import { type LinkAttrs, type LinkOptions, renderLink } from "@design-bedrock/core";
import { attributes, hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

/**
 * A styled anchor on a native `<a>`: `<a bdLink href="/billing" underline="hover">Billing</a>`.
 * External links set `target="_blank"`, `rel="noopener noreferrer"` and add the external-link icon
 * with a hidden note for screen readers.
 */
@Component({
  selector: "a[bdLink]",
  exportAs: "bdLink",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdLink {
  readonly href = input<string | null>();
  readonly underline = input<LinkOptions["underline"]>();
  readonly external = input(false, { transform: booleanAttribute });
  readonly externalLabel = input<string | null>();
  readonly title = input<string | null>();
  readonly hreflang = input<string | null>();
  readonly ariaLabel = input<string | null>(undefined, { alias: "aria-label" });
  readonly ariaDescribedby = input<string | null>(undefined, { alias: "aria-describedby" });
  readonly ariaCurrent = input<string | null>(undefined, { alias: "aria-current" });

  /** The native `<a>`. */
  readonly element = hostElement<HTMLAnchorElement>([
    "bdLink",
    "underline",
    "external",
    "externalLabel",
  ]);

  protected readonly tree = useTree((content) => {
    const extra = attributes<keyof LinkAttrs>({
      title: this.title(),
      hreflang: this.hreflang(),
      "aria-label": this.ariaLabel(),
      "aria-describedby": this.ariaDescribedby(),
      "aria-current": this.ariaCurrent(),
    });
    return renderLink(
      options<LinkOptions>({
        href: this.href(),
        underline: this.underline(),
        external: this.external(),
        externalLabel: this.externalLabel(),
      }),
      content,
      extra,
    );
  }, this.element);
}
