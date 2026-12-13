// @vitest-environment jsdom
// The compiler must load first: the adapter is compiled in partial mode, which JIT links.
import "@angular/compiler";
import { Component, signal, type Type } from "@angular/core";
import { type ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { BrowserTestingModule, platformBrowserTesting } from "@angular/platform-browser/testing";
import {
  type ComponentNode,
  DocumentError,
  type DocumentNode,
  getSpec,
  SPECS,
} from "@design-bedrock/specs";
import { documentToHtml, renderTree, toHtml } from "@design-bedrock/vanilla";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  BdAlert,
  BdAvatar,
  BdBadge,
  BdBreadcrumbs,
  BdButton,
  BdCard,
  BdCheckbox,
  BdDialog,
  BdDialogFooter,
  BdDivider,
  BdField,
  BdGrid,
  BdHeading,
  BdIcon,
  BdKbd,
  BdLink,
  BdMenu,
  BdMenuItem,
  BdMenuSeparator,
  BdOption,
  BdPopover,
  BdProgress,
  BdRadio,
  BdRadioGroup,
  BdRender,
  BdSelect,
  BdSkeleton,
  BdSpinner,
  BdStack,
  BdSwitch,
  BdTabPanel,
  BdTabs,
  BdText,
  BdTooltip,
} from "../src/index.ts";

TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
afterEach(() => TestBed.resetTestingModule());

beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>;
  if (typeof proto.show !== "function") {
    proto.show = function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (typeof proto.showModal !== "function") {
    proto.showModal = function (this: HTMLDialogElement) {
      if (this.open) throw new DOMException("Already open", "InvalidStateError");
      this.setAttribute("open", "");
      this.querySelector<HTMLElement>("button, [tabindex]")?.focus();
    };
  }
  if (typeof proto.close !== "function") {
    proto.close = function (this: HTMLDialogElement) {
      if (!this.open) return;
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  }
});

/** The Angular adapter of each component, by spec name. */
const ADAPTERS: Record<string, Type<unknown>> = {
  alert: BdAlert,
  avatar: BdAvatar,
  badge: BdBadge,
  breadcrumbs: BdBreadcrumbs,
  button: BdButton,
  card: BdCard,
  checkbox: BdCheckbox,
  dialog: BdDialog,
  "dialog-footer": BdDialogFooter,
  divider: BdDivider,
  field: BdField,
  grid: BdGrid,
  heading: BdHeading,
  icon: BdIcon,
  kbd: BdKbd,
  link: BdLink,
  menu: BdMenu,
  "menu-item": BdMenuItem,
  "menu-separator": BdMenuSeparator,
  option: BdOption,
  popover: BdPopover,
  progress: BdProgress,
  radio: BdRadio,
  "radio-group": BdRadioGroup,
  select: BdSelect,
  skeleton: BdSkeleton,
  spinner: BdSpinner,
  stack: BdStack,
  switch: BdSwitch,
  "tab-panel": BdTabPanel,
  tabs: BdTabs,
  text: BdText,
  tooltip: BdTooltip,
};

/** A standalone test component, compiled just in time (no decorator syntax needed). */
function host<T>(template: string, body: new () => T): Type<T> {
  const imports = [...Object.values(ADAPTERS), BdRender];
  return Component({ selector: "bd-test", template, imports })(body) as Type<T>;
}

function render<T>(component: Type<T>): ComponentFixture<T> {
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  return fixture;
}

// A document node written as a person writes it in a template: the element the spec names, the
// `bd<Name>` attribute, text options as attributes (`variant="solid"`), other values bound
// (`[loading]="true"`) and passthrough attributes as they are.
const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "{": "&#123;",
  "}": "&#125;",
  "@": "&#64;",
};
const escapeText = (text: string) => text.replace(/[&<>"{}@]/g, (char) => ESCAPES[char] as string);
const pascal = (name: string) => name.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase());

function toTemplate(node: DocumentNode): string {
  if (typeof node === "string") return escapeText(node);
  const spec = getSpec(node.component);
  if (!spec) throw new Error(`No spec for ${node.component}`);
  const hostPart = spec.anatomy.find((part) => part.part === "host")?.element;
  const rootPart = spec.anatomy.find((part) => part.part === "root")?.element;
  const baseElement = hostPart ?? rootPart;
  const props = node.props ?? {};
  const tag =
    spec.name === "heading"
      ? `h${typeof props.level === "number" ? props.level : 2}`
      : typeof props.as === "string"
        ? props.as
        : Array.isArray(baseElement)
          ? baseElement[0]
          : baseElement;
  const attrs = [`bd${pascal(spec.name)}`];
  for (const [name, value] of Object.entries(props)) {
    if (name === "as" || (spec.name === "heading" && name === "level")) continue;
    if (value === null) continue;
    if (typeof value === "string") attrs.push(`${name}="${escapeText(value)}"`);
    else attrs.push(`[${name}]="${JSON.stringify(value)}"`);
  }
  const children = (node.children ?? []).map(toTemplate).join("");
  return tag === "hr"
    ? `<${tag} ${attrs.join(" ")} />`
    : `<${tag} ${attrs.join(" ")}>${children}</${tag}>`;
}

/**
 * The DOM as text with attributes sorted, without comments, Angular's own attributes, or
 * runtime positioning/fallback attributes that mounted overlays add (unmounted `toHtml` does not).
 */
function canonical(node: Node): string {
  if (node.nodeType === node.TEXT_NODE) return escapeText(node.textContent ?? "");
  if (node.nodeType !== node.ELEMENT_NODE) return "";
  const element = node as Element;
  const attrs = [...element.attributes]
    .filter(
      (attr) =>
        !/^(_ngcontent-|_nghost-|ng-)/.test(attr.name) &&
        attr.name !== "data-bd-popover-open" &&
        !(attr.name === "style" && /^(anchor-name|position-anchor):\s*--bd-/.test(attr.value)),
    )
    .map((attr) => ` ${attr.name}="${escapeText(attr.value)}"`)
    .sort()
    .join("");
  const children = [...element.childNodes].map(canonical).join("");
  return `<${element.localName}${attrs}>${children}</${element.localName}>`;
}

function vanilla(tree: ComponentNode): string {
  const template = document.createElement("template");
  template.innerHTML = toHtml(renderTree(tree));
  return [...template.content.childNodes].map(canonical).join("");
}

function angular(tree: ComponentNode): string {
  const fixture = render(host(toTemplate(tree), class {}));
  return [...(fixture.nativeElement as Element).childNodes].map(canonical).join("");
}

const examples = SPECS.filter((spec) => spec.name in ADAPTERS).flatMap((spec) =>
  spec.examples.map((example) => [`${spec.name}/${example.id}`, example.tree] as const),
);

describe("DOM parity", () => {
  it.each(examples)("%s renders the same DOM in Angular as in vanilla", (_, tree) => {
    expect(angular(tree)).toBe(vanilla(tree));
  });

  it("writes static true booleans as the core does", () => {
    const tree = {
      component: "button",
      props: { disabled: true, focusableWhenDisabled: true },
      children: ["Publish"],
    };
    const fixture = render(
      host(`<button bdButton disabled focusableWhenDisabled>Publish</button>`, class {}),
    );
    expect(canonical((fixture.nativeElement as Element).firstChild as Node)).toBe(vanilla(tree));
  });
});

describe("BdButton", () => {
  it("calls (click), and not while loading or disabled but focusable", () => {
    const Host = host(
      `<button bdButton [loading]="loading()" [disabled]="disabled()" focusableWhenDisabled (click)="clicks = clicks + 1">Save</button>`,
      class {
        clicks = 0;
        loading = signal(false);
        disabled = signal(false);
      },
    );
    const fixture = render(Host);
    const button = fixture.nativeElement.querySelector("button") as HTMLButtonElement;
    button.click();
    expect(fixture.componentInstance.clicks).toBe(1);

    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    button.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    fixture.componentInstance.loading.set(false);
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    expect(button.hasAttribute("disabled")).toBe(false);
    button.click();
    expect(fixture.componentInstance.clicks).toBe(1);

    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();
    button.click();
    expect(fixture.componentInstance.clicks).toBe(2);
  });

  it("binds pressed both ways, and keeps it when (click) prevents the default", () => {
    const Host = host(
      `<button bdButton [(pressed)]="bold" (click)="click($event)">Bold</button>`,
      class {
        bold = signal<boolean | null>(false);
        locked = false;
        click(event: Event) {
          if (this.locked) event.preventDefault();
        }
      },
    );
    const fixture = render(Host);
    const button = fixture.nativeElement.querySelector("button") as HTMLButtonElement;
    expect(button.getAttribute("aria-pressed")).toBe("false");

    button.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.bold()).toBe(true);
    expect(button.getAttribute("aria-pressed")).toBe("true");

    fixture.componentInstance.locked = true;
    button.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.bold()).toBe(true);

    fixture.componentInstance.bold.set(null);
    fixture.detectChanges();
    expect(button.hasAttribute("aria-pressed")).toBe(false);
  });

  it("does not toggle while loading", () => {
    const Host = host(
      `<button bdButton [(pressed)]="bold" loading>Bold</button>`,
      class {
        bold = signal<boolean | null>(false);
      },
    );
    const fixture = render(Host);
    (fixture.nativeElement.querySelector("button") as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.bold()).toBe(false);
  });

  it("gives access to the native element", () => {
    const Host = host(
      `<a bdButton href="/projects" #link="bdButton" [attr.data-tag]="link.element.tagName">Projects</a>`,
      class {},
    );
    const fixture = render(Host);
    const element = fixture.debugElement
      .query(By.directive(BdButton))
      .injector.get(BdButton).element;
    expect(element.tagName).toBe("A");
    expect(element.getAttribute("data-tag")).toBe("A");
    expect(element.getAttribute("href")).toBe("/projects");
  });

  it("announces the loading label when loading starts, not when created loading", () => {
    vi.useFakeTimers();
    try {
      const Host = host(
        `<button bdButton [loading]="loading()" loadingLabel="Saving">Save</button>`,
        class {
          loading = signal(false);
        },
      );
      const fixture = render(Host);
      vi.advanceTimersByTime(100);
      const region = () => document.querySelector("[data-bd-announcer]");
      expect(region()?.textContent ?? "").toBe("");

      fixture.componentInstance.loading.set(true);
      fixture.detectChanges();
      vi.advanceTimersByTime(100);
      expect(region()?.textContent).toBe("Saving");
    } finally {
      vi.useRealTimers();
    }
  });

  it("never writes a javascript: URL", () => {
    const fixture = render(
      host(
        `<a bdButton [href]="url">Open</a>`,
        class {
          url = "javascript:alert(1)";
        },
      ),
    );
    const href = fixture.nativeElement.querySelector("a")?.getAttribute("href") ?? "";
    expect(href.startsWith("javascript:")).toBe(false);
  });
});

describe("BdIcon", () => {
  it("draws the shapes in the SVG namespace", () => {
    const fixture = render(host(`<svg bdIcon name="copy" class="extra"></svg>`, class {}));
    const svg = fixture.nativeElement.querySelector("svg") as SVGSVGElement;
    expect(svg.classList.contains("bd-icon") && svg.classList.contains("extra")).toBe(true);
    expect(svg.querySelector("rect")?.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(svg.hasAttribute("name")).toBe(false);
  });
});

describe("BdRender", () => {
  const documents = SPECS.flatMap((spec) =>
    spec.examples.map((example) => [`${spec.name}/${example.id}`, example.tree] as const),
  );

  it.each(documents)("%s renders the same DOM as vanilla's documentToHtml", (_, root) => {
    const doc = { version: 1, root };
    const fixture = render(
      host(
        `<div [bdRender]="doc"></div>`,
        class {
          doc = doc;
        },
      ),
    );
    const div = fixture.nativeElement.querySelector("div") as HTMLDivElement;
    const template = document.createElement("template");
    template.innerHTML = documentToHtml(doc);
    expect([...div.childNodes].map(canonical).join("")).toBe(
      [...template.content.childNodes].map(canonical).join(""),
    );
  });

  it("renders nothing for an invalid document and reports why", () => {
    const valid = { version: 1, root: { component: "button", children: ["Save"] } };
    const Host = host(
      `<div [bdRender]="doc()" (documentError)="errors.push($event)"></div>`,
      class {
        doc = signal<unknown>(valid);
        errors: unknown[] = [];
      },
    );
    const fixture = render(Host);
    const div = fixture.nativeElement.querySelector("div") as HTMLDivElement;
    expect(div.querySelector("button.bd-button")).not.toBeNull();

    fixture.componentInstance.doc.set({
      version: 1,
      root: { component: "button", props: { onclick: "alert(1)" }, children: ["Save"] },
    });
    fixture.detectChanges();
    expect(div.childNodes.length).toBe(0);
    expect(fixture.componentInstance.errors).toHaveLength(1);
    expect(fixture.componentInstance.errors[0]).toBeInstanceOf(DocumentError);

    fixture.componentInstance.doc.set(null);
    fixture.detectChanges();
    expect(div.childNodes.length).toBe(0);
    expect(fixture.componentInstance.errors).toHaveLength(1);
  });

  it("gives the document's components their behavior, without fighting a bdButton", () => {
    const doc = {
      version: 1,
      root: { component: "button", props: { pressed: false }, children: ["Bold"] },
    };
    const Host = host(
      `<div [bdRender]="doc"></div><button bdButton [(pressed)]="bold" (click)="$event.preventDefault()">Italic</button>`,
      class {
        doc = doc;
        bold = signal<boolean | null>(false);
      },
    );
    const fixture = render(Host);
    const [fromDocument, fromTemplate] = fixture.nativeElement.querySelectorAll("button");
    fromDocument.click();
    expect(fromDocument.getAttribute("aria-pressed")).toBe("true");
    fromTemplate.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.bold()).toBe(false);
    expect(fromTemplate.getAttribute("aria-pressed")).toBe("false");
  });
});

describe("BdField, selection controls and BdAlert", () => {
  it("validates a required field on blur and binds value both ways", () => {
    const Host = host(
      `<div bdField label="Name" required [(value)]="name"></div>`,
      class {
        name = signal("");
      },
    );
    const fixture = render(Host);
    const input = fixture.nativeElement.querySelector("input") as HTMLInputElement;
    input.value = "Ada";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(fixture.componentInstance.name()).toBe("Ada");

    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    fixture.detectChanges();
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("binds Checkbox, Switch, RadioGroup and Select both ways", () => {
    const Host = host(
      `<label bdCheckbox [(checked)]="agree" indeterminate>Agree</label>
       <label bdSwitch [(checked)]="alerts">Alerts</label>
       <fieldset bdRadioGroup legend="Plan" [(value)]="plan">
         <label bdRadio value="free">Free</label>
         <label bdRadio value="pro">Pro</label>
       </fieldset>
       <div bdSelect label="Country" [(value)]="country">
         <option bdOption value="ec">Ecuador</option>
         <option bdOption value="mx">Mexico</option>
       </div>`,
      class {
        agree = signal(false);
        alerts = signal(false);
        plan = signal<string | null>("free");
        country = signal<string | null>("ec");
      },
    );
    const fixture = render(Host);
    const [checkbox, switchInput, , proRadio] = fixture.nativeElement.querySelectorAll(
      "input",
    ) as NodeListOf<HTMLInputElement>;
    const select = fixture.nativeElement.querySelector("select") as HTMLSelectElement;

    expect(checkbox?.indeterminate).toBe(true);
    checkbox?.click();
    switchInput?.click();
    proRadio?.click();
    select.value = "mx";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.agree()).toBe(true);
    expect(fixture.componentInstance.alerts()).toBe(true);
    expect(fixture.componentInstance.plan()).toBe("pro");
    expect(fixture.componentInstance.country()).toBe("mx");
  });

  it("emits dismiss from BdAlert", () => {
    const Host = host(
      `<div bdAlert title="Notice" dismissible (dismiss)="dismissed = true">Saved.</div>`,
      class {
        dismissed = false;
      },
    );
    const fixture = render(Host);
    (fixture.nativeElement.querySelector(".bd-alert__dismiss") as HTMLButtonElement).click();
    expect(fixture.componentInstance.dismissed).toBe(true);
  });
});

describe("BdTabs and overlays", () => {
  it("switches tabs on click and arrow keys and binds value", () => {
    const Host = host(
      `<bd-tabs bdTabs label="Account" [(value)]="tab">
        <div bdTabPanel label="Profile" value="profile">Profile pane</div>
        <div bdTabPanel label="Security" value="security">Security pane</div>
        <div bdTabPanel label="Billing" value="billing">Billing pane</div>
      </bd-tabs>`,
      class {
        tab = signal<string | null>("profile");
      },
    );
    const fixture = render(Host);
    const tabs = fixture.nativeElement.querySelectorAll(
      "[role=tab]",
    ) as NodeListOf<HTMLButtonElement>;
    const panels = fixture.nativeElement.querySelectorAll(
      "[role=tabpanel]",
    ) as NodeListOf<HTMLElement>;

    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    expect(panels[0]?.hidden).toBe(false);
    expect(panels[1]?.hidden).toBe(true);

    tabs[1]?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.tab()).toBe("security");
    expect(panels[1]?.hidden).toBe(false);

    tabs[1]?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.tab()).toBe("billing");
    expect(panels[2]?.hidden).toBe(false);
  });

  it("binds Dialog, Popover, Menu and Tooltip open state and MenuItem select", async () => {
    const Host = host(
      `<bd-dialog bdDialog title="Confirm" [(open)]="dialogOpen" (openReason)="lastReason = $event">
        Are you sure?
        <footer bdDialogFooter><button bdButton>Cancel</button></footer>
      </bd-dialog>
      <bd-popover bdPopover label="Info" [(open)]="popoverOpen">Details</bd-popover>
      <bd-menu bdMenu label="Actions" [(open)]="menuOpen">
        <button bdMenuItem (select)="selected = true">Edit</button>
        <div bdMenuSeparator></div>
        <button bdMenuItem kind="checkbox" [(checked)]="grid">Grid</button>
      </bd-menu>
      <bd-tooltip bdTooltip content="Copy" [(open)]="tooltipOpen">
        <button bdButton aria-label="Copy">C</button>
      </bd-tooltip>`,
      class {
        dialogOpen = signal(true);
        popoverOpen = signal(false);
        menuOpen = signal(false);
        tooltipOpen = signal(false);
        lastReason = "";
        selected = false;
        grid = signal(false);
      },
    );
    const fixture = render(Host);
    const dialog = fixture.nativeElement.querySelector("dialog") as HTMLDialogElement;
    expect(dialog.open).toBe(true);

    (fixture.nativeElement.querySelector(".bd-dialog__close") as HTMLButtonElement).click();
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.componentInstance.dialogOpen()).toBe(false);
    expect(fixture.componentInstance.lastReason).toBe("close-button");

    (fixture.nativeElement.querySelector("bd-popover > button") as HTMLButtonElement).click();
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.componentInstance.popoverOpen()).toBe(true);

    (fixture.nativeElement.querySelector("bd-menu > button") as HTMLButtonElement).click();
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.componentInstance.menuOpen()).toBe(true);

    const items = fixture.nativeElement.querySelectorAll(
      ".bd-menu__item",
    ) as NodeListOf<HTMLButtonElement>;
    items[1]?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.grid()).toBe(true);
  });
});
