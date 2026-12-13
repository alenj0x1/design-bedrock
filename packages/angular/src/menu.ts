import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  Directive,
  input,
  model,
  output,
} from "@angular/core";
import {
  createId,
  type MenuAttrs,
  type MenuItemAttrs,
  type MenuItemOptions,
  type MenuOptions,
  mountMenu,
  type OpenChangeReason,
  renderMenu,
  renderMenuItem,
  renderMenuSeparator,
} from "@design-bedrock/core";
import { attributes, hostElement, isOn, options } from "./host.ts";
import { useOverlay } from "./overlay.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useRoot, useTree } from "./tree.ts";

/** A menu button and its list of actions: `<bd-menu bdMenu label="Actions">…</bd-menu>`. */
@Component({
  selector: "bd-menu[bdMenu]",
  exportAs: "bdMenu",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdMenu {
  /** Two-way: `[(open)]`. */
  readonly open = model<boolean>(false);
  readonly openReason = output<OpenChangeReason>();
  readonly placement = input<MenuOptions["placement"]>();
  readonly label = input<string | null>();
  readonly icon = input<MenuOptions["icon"]>();
  readonly iconOnly = input(false, { transform: booleanAttribute });
  readonly variant = input<MenuOptions["variant"]>();
  readonly size = input<MenuOptions["size"]>();
  readonly id = input<string | null>();

  /** The host `<bd-menu>`. */
  readonly element = hostElement<HTMLElement>([
    "bdMenu",
    "open",
    "placement",
    "label",
    "icon",
    "iconOnly",
    "variant",
    "size",
    "id",
  ]);

  private readonly fallbackId = createId("menu");

  protected readonly tree = useTree((content) => {
    const extra = attributes<keyof MenuAttrs>({ id: this.id() ?? this.fallbackId });
    return renderMenu(
      options<MenuOptions>({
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
      return mountMenu(this.element, {
        onOpenChange,
        manageChecked: false,
        ...(placement ? { placement } : {}),
      });
    });
  }
}

/** One item inside `bdMenu`: `<button bdMenuItem>Rename</button>` or `<a bdMenuItem href="…">`. */
@Component({
  selector: "button[bdMenuItem], a[bdMenuItem]",
  exportAs: "bdMenuItem",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
  host: { "(click)": "onClick($event)" },
})
export class BdMenuItem {
  readonly kind = input<MenuItemOptions["kind"]>();
  /** Two-way: `[(checked)]` for checkbox and radio items. */
  readonly checked = model<boolean>(false);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly tone = input<MenuItemOptions["tone"]>();
  readonly icon = input<MenuItemOptions["icon"]>();
  readonly href = input<string | null>();
  readonly value = input<string | null>();
  readonly id = input<string | null>();
  /** Fired when the item is activated; call `preventDefault()` to keep the menu open. */
  readonly select = output<MouseEvent>();

  /** The native `<button>` or `<a>`. */
  readonly element = hostElement<HTMLButtonElement | HTMLAnchorElement>([
    "bdMenuItem",
    "kind",
    "checked",
    "disabled",
    "tone",
    "icon",
    "value",
  ]);

  protected readonly tree = useTree((content) => {
    const extra = attributes<keyof MenuItemAttrs>({ id: this.id() });
    return renderMenuItem(
      options<MenuItemOptions>({
        kind: this.kind(),
        checked: isOn(this.checked()),
        disabled: this.disabled(),
        tone: this.tone(),
        icon: this.icon(),
        as: this.element.localName === "a" ? "a" : "button",
        href: this.href(),
        value: this.value(),
      }),
      content,
      extra,
    );
  }, this.element);

  protected onClick(event: Event): void {
    if (this.disabled()) {
      event.preventDefault();
      return;
    }
    this.select.emit(event as MouseEvent);
    const kind = this.kind();
    if (kind === "checkbox") this.checked.set(!isOn(this.checked()));
    else if (kind === "radio") this.checked.set(true);
  }
}

/** A divider line between groups of `bdMenuItem`s: `<div bdMenuSeparator></div>`. */
@Directive({ selector: "div[bdMenuSeparator]", exportAs: "bdMenuSeparator" })
export class BdMenuSeparator {
  /** The native `<div>`. */
  readonly element = hostElement<HTMLDivElement>(["bdMenuSeparator"]);

  constructor() {
    useRoot(() => renderMenuSeparator().attrs, this.element);
  }
}
