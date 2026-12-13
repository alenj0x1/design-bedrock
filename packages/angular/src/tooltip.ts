import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  input,
  model,
  numberAttribute,
  output,
} from "@angular/core";
import {
  addId,
  createId,
  mountTooltip,
  type OpenChangeReason,
  renderTooltip,
  type TooltipAttrs,
  type TooltipOptions,
} from "@design-bedrock/core";
import { attributes, hostElement, options } from "./host.ts";
import { useOverlay } from "./overlay.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

const number = (value: unknown) => (value === null ? null : numberAttribute(value));

/**
 * A short hint for its trigger control: `<bd-tooltip bdTooltip content="Copy link"><button …>`.
 * Sets `aria-describedby` on the trigger element in the browser.
 */
@Component({
  selector: "bd-tooltip[bdTooltip]",
  exportAs: "bdTooltip",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdTooltip {
  /** Two-way: `[(open)]`. */
  readonly open = model<boolean>(false);
  readonly openReason = output<OpenChangeReason>();
  readonly content = input<string | null>();
  readonly placement = input<TooltipOptions["placement"]>();
  readonly openDelay = input<number | null | undefined, unknown>(undefined, { transform: number });
  readonly id = input<string | null>();

  /** The host `<bd-tooltip>`. */
  readonly element = hostElement<HTMLElement>([
    "bdTooltip",
    "open",
    "content",
    "placement",
    "openDelay",
    "id",
  ]);

  private readonly fallbackId = createId("tooltip");

  protected readonly tree = useTree((content) => {
    const extra = attributes<keyof TooltipAttrs>({ id: this.id() ?? this.fallbackId });
    return renderTooltip(
      options<TooltipOptions>({
        content: this.content(),
        placement: this.placement(),
        openDelay: this.openDelay(),
        open: this.open(),
      }),
      content,
      extra,
    );
  }, this.element);

  constructor() {
    afterRenderEffect(() => {
      const tip = this.tree.parts.get<HTMLElement>("root");
      if (!tip?.id) return;
      const trigger = Array.from(this.element.children).find((child) => child !== tip);
      if (trigger instanceof HTMLElement) {
        trigger.setAttribute(
          "aria-describedby",
          addId(trigger.getAttribute("aria-describedby") ?? undefined, tip.id),
        );
      }
    });
    useOverlay(this.open, this.openReason, (onOpenChange) => {
      const placement = this.placement();
      const openDelay = this.openDelay();
      return mountTooltip(this.element, {
        onOpenChange,
        ...(placement ? { placement } : {}),
        ...(typeof openDelay === "number" ? { openDelay } : {}),
      });
    });
  }
}
