import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChildren,
  forwardRef,
  inject,
  input,
  model,
} from "@angular/core";
import {
  createId,
  directionOf,
  markOverflow,
  nextIndex,
  type Orientation,
  panelValue,
  renderTabPanel,
  renderTabs,
  revealInList,
  scrollByWheel,
  selectedIndex,
  type TabPanelOptions,
  type TabsOptions,
  type TabsPanel,
} from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, type Node, useRoot, useTree } from "./tree.ts";

/** One panel of `bdTabs`, with the label of its tab: `<div bdTabPanel label="Profile">…</div>`. */
@Component({
  selector: "div[bdTabPanel]",
  exportAs: "bdTabPanel",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-content />`,
})
export class BdTabPanel {
  readonly label = input<string | null>();
  readonly value = input<string | null>();
  readonly disabled = input(false, { transform: booleanAttribute });

  /** The native `<div>`. */
  readonly element = hostElement<HTMLDivElement>(["bdTabPanel", "label", "value", "disabled"]);

  private readonly tabs = inject(
    forwardRef(() => BdTabs),
    { optional: true },
  );

  constructor() {
    useRoot(() => {
      const attrs = this.tabs?.panelAttrs(this);
      return attrs ?? renderTabPanel(this.panelOptions(), []).attrs;
    }, this.element);
  }

  panelOptions(): TabPanelOptions {
    return options<TabPanelOptions>({
      label: this.label(),
      value: this.value(),
      disabled: this.disabled(),
    });
  }
}

/**
 * WAI-ARIA tabs on `<bd-tabs bdTabs label="Account" [(value)]="tab">`, with `div[bdTabPanel]`
 * children. Two-way `[(value)]` follows the selected panel's value or index.
 */
@Component({
  selector: "bd-tabs[bdTabs]",
  exportAs: "bdTabs",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
  host: {
    "(click)": "onClick($event)",
    "(keydown)": "onKeyDown($event)",
    "(focusin)": "onFocusIn($event)",
  },
})
export class BdTabs {
  /** Two-way: `[(value)]`. */
  readonly value = model<string | null>();
  readonly orientation = input<TabsOptions["orientation"]>();
  readonly activation = input<TabsOptions["activation"]>();
  readonly size = input<TabsOptions["size"]>();
  readonly label = input<string | null>();
  readonly id = input<string | null>();

  /** The host `<bd-tabs>`. */
  readonly element = hostElement<HTMLElement>([
    "bdTabs",
    "value",
    "orientation",
    "activation",
    "size",
    "label",
  ]);

  private readonly fallbackId = createId("bd-tabs");
  private readonly panelComponents = contentChildren(BdTabPanel);

  private readonly panelList = computed<TabsPanel<never>[]>(() =>
    this.panelComponents().map((panel) => ({ ...panel.panelOptions(), children: [] })),
  );

  private readonly selected = computed(() => selectedIndex(this.panelList(), this.value()));

  private readonly baseId = computed(() => this.id() ?? this.fallbackId);

  protected readonly tree = useTree((content) => {
    const opts = options<TabsOptions>({
      value: this.value(),
      orientation: this.orientation(),
      activation: this.activation(),
      size: this.size(),
      label: this.label(),
    });
    const full = renderTabs(opts, this.panelList(), this.baseId());
    const list = full.children[0] as Node;
    return { ...full, children: [list, ...content] } as Node;
  }, this.element);

  constructor() {
    afterRenderEffect((onCleanup) => {
      const list = this.tree.parts.get<HTMLElement>("list");
      if (!list) return;
      const orientation = this.dirOrientation();
      const update = () => markOverflow(list, orientation);
      const onWheel = (event: WheelEvent) => {
        if (orientation === "horizontal" && scrollByWheel(list, event, directionOf(list))) {
          event.preventDefault();
        }
      };
      list.addEventListener("scroll", update, { passive: true });
      list.addEventListener("wheel", onWheel, { passive: false });
      const view = list.ownerDocument.defaultView;
      const resize = view && "ResizeObserver" in view ? new view.ResizeObserver(update) : null;
      resize?.observe(list);
      update();
      onCleanup(() => {
        list.removeEventListener("scroll", update);
        list.removeEventListener("wheel", onWheel);
        resize?.disconnect();
      });
    });
    afterRenderEffect(() => {
      const list = this.tree.parts.get<HTMLElement>("list");
      const index = this.selected();
      const tab = list?.querySelectorAll(":scope > [role=tab]")[index];
      const orientation = this.dirOrientation();
      if (list && tab) revealInList(list, tab, orientation);
      if (list) markOverflow(list, orientation);
    });
  }

  panelAttrs(panel: BdTabPanel): Record<string, string> {
    const panels = this.panelComponents();
    const index = panels.indexOf(panel);
    const id = this.baseId();
    const selected = index >= 0 && index === this.selected();
    const attrs: Record<string, string> = {
      class: "bd-tab-panel",
      role: "tabpanel",
      id: `${id}-panel-${index}`,
      "aria-labelledby": `${id}-tab-${index}`,
      tabindex: "0",
    };
    if (!selected) attrs.hidden = "";
    return attrs;
  }

  private dirOrientation(): Orientation {
    return this.orientation() === "vertical" ? "vertical" : "horizontal";
  }

  private ownTabs(): HTMLButtonElement[] {
    const list = this.tree.parts.get<HTMLElement>("list");
    return list ? [...list.querySelectorAll<HTMLButtonElement>(":scope > [role=tab]")] : [];
  }

  private tabOf(event: Event): HTMLButtonElement | null {
    const list = this.tree.parts.get<HTMLElement>("list");
    const target = event.target instanceof Element ? event.target : null;
    const tab = target?.closest<HTMLButtonElement>("[role=tab]");
    return list && tab && tab.parentElement === list ? tab : null;
  }

  private select(index: number): void {
    const list = this.panelList();
    const panel = list[index];
    if (!panel || panel.disabled || index === this.selected()) return;
    this.value.set(panelValue(panel, index));
  }

  protected onClick(event: Event): void {
    const tab = this.tabOf(event);
    if (!tab || tab.disabled) return;
    this.select(this.ownTabs().indexOf(tab));
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const tab = this.tabOf(event);
    if (!tab || event.altKey || event.ctrlKey || event.metaKey) return;
    const tabs = this.ownTabs();
    const next = nextIndex(tabs.indexOf(tab), event.key, {
      count: tabs.length,
      orientation: this.dirOrientation(),
      dir: directionOf(this.element),
      disabled: (i) => tabs[i]?.disabled === true,
    });
    if (next === null) return;
    event.preventDefault();
    tabs[next]?.focus();
    if (this.activation() !== "manual") this.select(next);
  }

  protected onFocusIn(event: FocusEvent): void {
    const tab = this.tabOf(event);
    const list = this.tree.parts.get<HTMLElement>("list");
    if (tab && list) revealInList(list, tab, this.dirOrientation());
  }
}
