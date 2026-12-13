import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  model,
  output,
} from "@angular/core";
import {
  createId,
  mountPopover,
  type OpenChangeReason,
  type PopoverAttrs,
  type PopoverOptions,
  renderPopover,
} from "@design-bedrock/core";
import { attributes, hostElement, options } from "./host.ts";
import { useOverlay } from "./overlay.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

/** A trigger button and an anchored panel: `<bd-popover bdPopover label="Share">…</bd-popover>`. */
@Component({
  selector: "bd-popover[bdPopover]",
  exportAs: "bdPopover",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdPopover {
  /** Two-way: `[(open)]`. */
  readonly open = model<boolean>(false);
  readonly openReason = output<OpenChangeReason>();
  readonly placement = input<PopoverOptions["placement"]>();
  readonly label = input<string | null>();
  readonly icon = input<PopoverOptions["icon"]>();
  readonly iconOnly = input(false, { transform: booleanAttribute });
  readonly variant = input<PopoverOptions["variant"]>();
  readonly size = input<PopoverOptions["size"]>();
  readonly id = input<string | null>();

  /** The host `<bd-popover>`. */
  readonly element = hostElement<HTMLElement>([
    "bdPopover",
    "open",
    "placement",
    "label",
    "icon",
    "iconOnly",
    "variant",
    "size",
    "id",
  ]);

  private readonly fallbackId = createId("popover");

  protected readonly tree = useTree((content) => {
    const extra = attributes<keyof PopoverAttrs>({ id: this.id() ?? this.fallbackId });
    return renderPopover(
      options<PopoverOptions>({
        open: this.open(),
        placement: this.placement(),
        label: this.label(),
        icon: this.icon(),
        iconOnly: this.iconOnly(),
        variant: this.variant(),
        size: this.size(),
      }),
      content,
      extra,
    );
  }, this.element);

  constructor() {
    useOverlay(this.open, this.openReason, (onOpenChange) => {
      const placement = this.placement();
      return mountPopover(this.element, {
        onOpenChange,
        ...(placement ? { placement } : {}),
      });
    });
  }
}
