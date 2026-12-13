import { booleanAttribute, ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import { type AlertOptions, renderAlert } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

/**
 * An inline message on a native `<div>`, its content inside: `<div bdAlert tone="warning"
 * title="Unsaved changes">…</div>`. role=status or role=alert only when live is set.
 */
@Component({
  selector: "div[bdAlert]",
  exportAs: "bdAlert",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
  host: { "(click)": "onClick($event)" },
})
export class BdAlert {
  readonly tone = input<AlertOptions["tone"]>();
  /** Shown above the content; the host's own title attribute is not written. */
  readonly title = input<string | null>();
  readonly icon = input(true, { transform: booleanAttribute });
  readonly live = input<AlertOptions["live"]>();
  readonly dismissible = input(false, { transform: booleanAttribute });
  readonly dismissLabel = input<string | null>();
  /** The close button was pressed: remove the alert, and move focus somewhere sensible. */
  readonly dismiss = output<MouseEvent>();

  /** The native `<div>`. */
  readonly element = hostElement<HTMLDivElement>([
    "bdAlert",
    "tone",
    "title",
    "icon",
    "live",
    "dismissible",
    "dismissLabel",
  ]);

  protected readonly tree = useTree(
    (content) =>
      renderAlert(
        options<AlertOptions>({
          tone: this.tone(),
          title: this.title(),
          icon: this.icon(),
          live: this.live(),
          dismissible: this.dismissible(),
          dismissLabel: this.dismissLabel(),
        }),
        content,
      ),
    this.element,
  );

  protected onClick(event: MouseEvent): void {
    const dismiss = this.tree.parts.get("dismiss");
    if (dismiss && event.target instanceof Node && dismiss.contains(event.target)) {
      this.dismiss.emit(event);
    }
  }
}
