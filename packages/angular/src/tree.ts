import {
  Component,
  computed,
  createComponent,
  Directive,
  ElementRef,
  type EmbeddedViewRef,
  EnvironmentInjector,
  effect,
  Injectable,
  Input,
  inject,
  type OnChanges,
  type OnDestroy,
  type OnInit,
  output,
  Renderer2,
  type Signal,
  signal,
  type TemplateRef,
  untracked,
  ViewContainerRef,
  viewChild,
} from "@angular/core";
import { type Attrs, type Child, isVNode, type VNode } from "@design-bedrock/core";

/** Where an adapter's projected content goes in the core's tree. */
export interface Slot {
  readonly slot: true;
  readonly name?: string;
}
export const SLOT: Slot = Object.freeze({ slot: true as const });
export const namedSlot = (name: string): Slot => Object.freeze({ slot: true as const, name });

export type Node = VNode<Slot>;
type Item = Child<Slot>;

/** The elements of a component's tree with a part name, such as its input. */
export class Parts {
  private readonly elements = new Map<string, Element>();
  private readonly version = signal(0);

  /** The element of a part, read in a signal context so effects run again when it changes. */
  get<T extends Element = HTMLElement>(part: string): T | undefined {
    this.version();
    return this.elements.get(part) as T | undefined;
  }

  set(part: string, element: Element | undefined): void {
    if (element) this.elements.set(part, element);
    else this.elements.delete(part);
    this.version.update((n) => n + 1);
  }
}

interface TreeContext {
  tree: TemplateRef<NodeContext>;
  parts: Parts;
}

interface NodeContext {
  $implicit: Item;
  ctx: TreeContext;
  slot: TemplateRef<object> | undefined;
  slots?: Readonly<Record<string, TemplateRef<object>>>;
}

/** Renders a template with a context it updates in place, so the elements and their state stay. */
@Directive({ selector: "[bdOutlet]" })
export class BdOutlet implements OnChanges {
  @Input() bdOutlet: TemplateRef<object> | undefined;
  @Input() bdOutletContext: object | undefined;

  private readonly container = inject(ViewContainerRef);
  private view: EmbeddedViewRef<object> | undefined;
  private template: TemplateRef<object> | undefined;

  ngOnChanges(): void {
    if (this.bdOutlet !== this.template) {
      this.container.clear();
      this.template = this.bdOutlet;
      this.view = this.bdOutlet
        ? this.container.createEmbeddedView(this.bdOutlet, { ...this.bdOutletContext })
        : undefined;
    } else if (this.view && this.bdOutletContext) {
      Object.assign(this.view.context, this.bdOutletContext);
    }
  }
}

const UNSAFE_ATTRIBUTE = /^(on|style$|srcdoc$)/i;
const SAFE_URL = /^(https?:|mailto:|\/|\.\/|\.\.\/|#|\?)/i;

function writable(name: string, value: string): boolean {
  if (UNSAFE_ATTRIBUTE.test(name)) return false;
  return !(name === "href" || name === "src") || SAFE_URL.test(value);
}

/**
 * Brings an element's attributes from `previous` to `next`. With `classes`, the class attribute
 * is handled token by token, so the classes an app adds to a host stay.
 */
export function applyAttributes(
  renderer: Renderer2,
  element: Element,
  previous: Attrs,
  next: Attrs,
  classes = false,
): void {
  for (const name of Object.keys(previous)) {
    if (name in next) continue;
    if (classes && name === "class") {
      for (const token of tokens(previous.class)) renderer.removeClass(element, token);
    } else {
      renderer.removeAttribute(element, name);
    }
  }
  for (const [name, value] of Object.entries(next)) {
    if (previous[name] === value) continue;
    if (classes && name === "class") {
      const keep = new Set(tokens(value));
      for (const token of tokens(previous.class)) {
        if (!keep.has(token)) renderer.removeClass(element, token);
      }
      for (const token of keep) renderer.addClass(element, token);
    } else if (writable(name, value)) {
      renderer.setAttribute(element, name, value);
    } else {
      renderer.removeAttribute(element, name);
    }
  }
}

const tokens = (value: string | undefined) => (value ? value.split(/\s+/).filter(Boolean) : []);

/** One element of a core tree: its attributes, and its place among the parts. */
@Directive({ selector: "[bdNode]" })
export class BdNode implements OnChanges, OnDestroy {
  private readonly element = inject<ElementRef<Element>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private attrs: Attrs = {};
  private part: string | undefined;

  @Input() bdNodeParts: Parts | undefined;

  @Input() set bdNode(node: Node) {
    applyAttributes(this.renderer, this.element, this.attrs, node.attrs);
    this.attrs = node.attrs;
    if (node.part !== this.part) {
      if (this.part) this.bdNodeParts?.set(this.part, undefined);
      this.part = node.part;
    }
  }

  ngOnChanges(): void {
    if (this.part) this.bdNodeParts?.set(this.part, this.element);
  }

  ngOnDestroy(): void {
    if (this.part) this.bdNodeParts?.set(this.part, undefined);
  }
}

/** Holds the one recursive template that renders the elements of every core tree. */
@Component({
  selector: "bd-tree-templates",
  imports: [BdOutlet, BdNode],
  template: `<ng-template #node let-n let-ctx="ctx" let-slot="slot" let-slots="slots">
    @switch (kind(n)) {
      @case ("#text") {<ng-container>{{ n }}</ng-container>}
      @case ("#slot") {<ng-container [bdOutlet]="slotOf(n, slot, slots)" />}
      @case ("a") {<a [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</a>}
      @case ("article") {<article [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</article>}
      @case ("aside") {<aside [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</aside>}
      @case ("button") {<button [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</button>}
      @case ("dialog") {<dialog [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</dialog>}
      @case ("div") {<div [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</div>}
      @case ("fieldset") {<fieldset [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</fieldset>}
      @case ("footer") {<footer [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</footer>}
      @case ("form") {<form [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</form>}
      @case ("h1") {<h1 [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</h1>}
      @case ("h2") {<h2 [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</h2>}
      @case ("h3") {<h3 [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</h3>}
      @case ("h4") {<h4 [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</h4>}
      @case ("h5") {<h5 [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</h5>}
      @case ("h6") {<h6 [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</h6>}
      @case ("header") {<header [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</header>}
      @case ("kbd") {<kbd [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</kbd>}
      @case ("label") {<label [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</label>}
      @case ("legend") {<legend [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</legend>}
      @case ("li") {<li [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</li>}
      @case ("main") {<main [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</main>}
      @case ("nav") {<nav [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</nav>}
      @case ("ol") {<ol [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</ol>}
      @case ("output") {<output [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</output>}
      @case ("p") {<p [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</p>}
      @case ("progress") {<progress [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</progress>}
      @case ("section") {<section [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</section>}
      @case ("select") {<select [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</select>}
      @case ("small") {<small [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</small>}
      @case ("span") {<span [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</span>}
      @case ("strong") {<strong [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</strong>}
      @case ("ul") {<ul [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</ul>}
      @case ("hr") {<hr [bdNode]="n" [bdNodeParts]="ctx.parts" />}
      @case ("img") {<img [bdNode]="n" [bdNodeParts]="ctx.parts" />}
      @case ("input") {<input [bdNode]="n" [bdNodeParts]="ctx.parts" />}
      @case ("option") {<option [bdNode]="n" [bdNodeParts]="ctx.parts">{{ text(n) }}</option>}
      @case ("textarea") {<textarea [bdNode]="n" [bdNodeParts]="ctx.parts">{{ text(n) }}</textarea>}
      @case ("svg") {<svg:svg [bdNode]="n" [bdNodeParts]="ctx.parts">@for (c of n.children; track $index) {<ng-container [bdOutlet]="ctx.tree" [bdOutletContext]="{ $implicit: c, ctx: ctx, slot: slot, slots: slots }" />}</svg:svg>}
      @case ("circle") {<svg:circle [bdNode]="n" [bdNodeParts]="ctx.parts"></svg:circle>}
      @case ("path") {<svg:path [bdNode]="n" [bdNodeParts]="ctx.parts"></svg:path>}
      @case ("rect") {<svg:rect [bdNode]="n" [bdNodeParts]="ctx.parts"></svg:rect>}
    }
  </ng-template>`,
})
export class BdTreeTemplates {
  readonly node = viewChild.required<TemplateRef<NodeContext>>("node");

  protected kind(item: Item): string {
    if (typeof item === "string") return "#text";
    return isVNode(item) ? item.tag : "#slot";
  }

  protected slotOf(
    item: Slot,
    fallback: TemplateRef<object> | undefined,
    slots: Readonly<Record<string, TemplateRef<object>>> | undefined,
  ): TemplateRef<object> | undefined {
    return item.name ? slots?.[item.name] : fallback;
  }

  protected text(node: Node): string {
    return node.children.filter((child) => typeof child === "string").join("");
  }
}

@Injectable({ providedIn: "root" })
class TreeTemplates {
  readonly template: TemplateRef<NodeContext>;

  constructor() {
    const ref = createComponent(BdTreeTemplates, {
      environmentInjector: inject(EnvironmentInjector),
    });
    ref.changeDetectorRef.detectChanges();
    this.template = ref.instance.node();
  }
}

/** What an adapter's template reads: see ADAPTER_TEMPLATE. */
export interface Tree {
  readonly template: TemplateRef<NodeContext>;
  readonly ctx: TreeContext;
  readonly children: Signal<Item[]>;
  readonly parts: Parts;
  /** True once the adapter is known to have nothing to project. */
  readonly empty: Signal<boolean>;
  markEmpty(): void;
}

/**
 * Renders a core tree in an adapter component: the root's attributes on the host (its classes
 * next to the app's), its children through the shared template. `render` gets the children to
 * give the core: `[SLOT]` for the projected content, or none once nothing turns out to be
 * projected. Call it in a field initializer.
 */
export function useTree(render: (content: Slot[]) => Node, host: Element): Tree {
  const template = inject(TreeTemplates).template;
  const parts = new Parts();
  const empty = signal(false);
  const node = computed(() => render(empty() ? [] : [SLOT]));
  useRoot(() => node().attrs, host);
  return {
    template,
    ctx: { tree: template, parts },
    children: computed(() => node().children),
    parts,
    empty,
    markEmpty: () => empty.set(true),
  };
}

/**
 * Keeps a host's attributes equal to the core's root attributes, on the server too; its classes
 * sit next to the app's. Call it in a field initializer.
 */
export function useRoot(attrs: () => Attrs, host: Element): void {
  const renderer = inject(Renderer2);
  let previous: Attrs = {};
  effect(() => {
    const next = attrs();
    untracked(() => applyAttributes(renderer, host, previous, next, true));
    previous = next;
  });
}

/** Emits once when the slot it sits in, as ng-content fallback, has nothing projected. */
@Directive({ selector: "[bdEmptySlot]" })
export class BdEmptySlot implements OnInit {
  readonly bdEmptySlot = output<void>();
  ngOnInit(): void {
    this.bdEmptySlot.emit();
  }
}

/** The template of every adapter component that renders a core tree in `tree`. */
export const ADAPTER_TEMPLATE = `<ng-template #slot><ng-content><ng-container (bdEmptySlot)="tree.markEmpty()" /></ng-content></ng-template>@for (child of tree.children(); track $index) {<ng-container [bdOutlet]="tree.template" [bdOutletContext]="{ $implicit: child, ctx: tree.ctx, slot: slot }" />}`;

/** What an adapter component imports for ADAPTER_TEMPLATE. */
export const ADAPTER_IMPORTS = [BdOutlet, BdEmptySlot] as const;
