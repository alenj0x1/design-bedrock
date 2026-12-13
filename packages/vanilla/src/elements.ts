import {
  directionOf,
  markOverflow,
  nextIndex,
  type Orientation,
  revealInList,
  scrollByWheel,
} from "@design-bedrock/core";

type View = Window & typeof globalThis;

/**
 * Defines the custom elements that add behavior to server or document HTML (`<bd-tabs>`), in
 * the window of `view`. Each is defined once: calling it again, or after another copy of this
 * package defined them, does nothing. Light DOM only: the HTML stays what the core renders.
 */
export function defineElements(view: View = globalThis as View): void {
  const registry = view.customElements;
  if (!registry) return;
  if (!registry.get("bd-tabs")) registry.define("bd-tabs", createTabsElement(view.HTMLElement));
}

/** The <bd-tabs> class, made per window so this module can load where HTMLElement is absent. */
function createTabsElement(Base: typeof HTMLElement) {
  return class BdTabs extends Base {
    #list: HTMLElement | null = null;
    #resize: ResizeObserver | null = null;

    connectedCallback(): void {
      this.addEventListener("keydown", this.#onKeyDown);
      this.addEventListener("click", this.#onClick);
      const list = this.querySelector<HTMLElement>(":scope > .bd-tabs__list");
      if (!list) return;
      this.#list = list;
      list.addEventListener("scroll", this.#onScroll, { passive: true });
      list.addEventListener("wheel", this.#onWheel, { passive: false });
      list.addEventListener("focusin", this.#onFocusIn);
      const view = this.ownerDocument.defaultView;
      if (view && "ResizeObserver" in view) {
        this.#resize = new view.ResizeObserver(this.#onScroll);
        this.#resize.observe(list);
      }
      const selected = list.querySelector("[aria-selected=true]");
      if (selected) revealInList(list, selected, this.#orientation());
      markOverflow(list, this.#orientation());
    }

    disconnectedCallback(): void {
      this.removeEventListener("keydown", this.#onKeyDown);
      this.removeEventListener("click", this.#onClick);
      this.#list?.removeEventListener("scroll", this.#onScroll);
      this.#list?.removeEventListener("wheel", this.#onWheel);
      this.#list?.removeEventListener("focusin", this.#onFocusIn);
      this.#resize?.disconnect();
      this.#resize = null;
      this.#list = null;
    }

    #orientation(): Orientation {
      return this.getAttribute("data-bd-orientation") === "vertical" ? "vertical" : "horizontal";
    }

    #onScroll = (): void => {
      if (this.#list) markOverflow(this.#list, this.#orientation());
    };

    #onWheel = (event: WheelEvent): void => {
      if (!this.#list || this.#orientation() === "vertical") return;
      if (scrollByWheel(this.#list, event, directionOf(this))) event.preventDefault();
    };

    /** A tab that gets focus (keyboard, click or script) scrolls fully into view. */
    #onFocusIn = (event: FocusEvent): void => {
      const tab = this.#tabOf(event);
      if (tab && this.#list) revealInList(this.#list, tab, this.#orientation());
    };

    /** The value of the selected panel: its tab's value attribute, or its index. */
    get value(): string | null {
      const tabs = this.#tabs();
      const index = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
      return index < 0 ? null : tabValue(tabs, index);
    }

    /** Selects the panel with this value, without a bd-change event. */
    set value(value: string | null) {
      const tabs = this.#tabs();
      const index = tabs.findIndex((tab, i) => tabValue(tabs, i) === value && !tab.disabled);
      if (index >= 0) this.#apply(tabs, index);
    }

    #tabs(): HTMLButtonElement[] {
      return [...this.querySelectorAll<HTMLButtonElement>(":scope > .bd-tabs__list > [role=tab]")];
    }

    /** The tab an event came from, when it is one of this element's own (not nested tabs'). */
    #tabOf(event: Event): HTMLButtonElement | null {
      const target = event.target instanceof Element ? event.target : null;
      const tab = target?.closest<HTMLButtonElement>("[role=tab]");
      return tab && tab.parentElement?.parentElement === this ? tab : null;
    }

    #onClick = (event: Event): void => {
      const tab = this.#tabOf(event);
      if (!tab || tab.disabled) return;
      const tabs = this.#tabs();
      this.#select(tabs, tabs.indexOf(tab));
    };

    #onKeyDown = (event: KeyboardEvent): void => {
      const tab = this.#tabOf(event);
      if (!tab || event.altKey || event.ctrlKey || event.metaKey) return;
      const tabs = this.#tabs();
      const next = nextIndex(tabs.indexOf(tab), event.key, {
        count: tabs.length,
        orientation: this.#orientation(),
        dir: directionOf(this),
        disabled: (i) => tabs[i]?.disabled === true,
      });
      if (next === null) return;
      event.preventDefault();
      tabs[next]?.focus();
      if (this.getAttribute("data-bd-activation") !== "manual") this.#select(tabs, next);
    };

    /** Selects a tab after a cancelable bd-change event; false when it was cancelled. */
    #select(tabs: HTMLButtonElement[], index: number): boolean {
      const tab = tabs[index];
      if (!tab || tab.getAttribute("aria-selected") === "true") return true;
      const change = new CustomEvent("bd-change", {
        bubbles: true,
        cancelable: true,
        detail: { value: tabValue(tabs, index), index },
      });
      if (!this.dispatchEvent(change)) return false;
      this.#apply(tabs, index);
      return true;
    }

    #apply(tabs: HTMLButtonElement[], index: number): void {
      const panels = [...this.querySelectorAll<HTMLElement>(":scope > [role=tabpanel]")];
      tabs.forEach((tab, i) => {
        const selected = i === index;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
        const panel = panels.find((p) => p.id === tab.getAttribute("aria-controls"));
        if (panel) panel.hidden = !selected;
      });
      const tab = tabs[index];
      if (this.#list && tab) revealInList(this.#list, tab, this.#orientation());
    }
  };
}

function tabValue(tabs: HTMLButtonElement[], index: number): string {
  return tabs[index]?.getAttribute("value") ?? String(index);
}
