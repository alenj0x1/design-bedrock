import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  input,
  Renderer2,
  viewChild,
} from "@angular/core";
import { type BreadcrumbsOptions, renderBreadcrumbs } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { useRoot } from "./tree.ts";

/**
 * A breadcrumb trail on a native `<nav>`, its links and optional final text inside:
 * `<nav bdBreadcrumbs><a bdLink href="/">Home</a>Current</nav>`.
 */
@Component({
  selector: "nav[bdBreadcrumbs]",
  exportAs: "bdBreadcrumbs",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol class="bd-breadcrumbs__list" #list><ng-content /></ol>`,
})
export class BdBreadcrumbs {
  readonly label = input<string | null>();

  /** The native `<nav>`. */
  readonly element = hostElement<HTMLElement>(["bdBreadcrumbs", "label"]);

  private readonly list = viewChild.required<ElementRef<HTMLOListElement>>("list");
  private readonly renderer = inject(Renderer2);

  constructor() {
    useRoot(
      () => renderBreadcrumbs(options<BreadcrumbsOptions>({ label: this.label() }), []).attrs,
      this.element,
    );
    afterRenderEffect(() => {
      const ol = this.list().nativeElement;
      const items: HTMLElement[] = [];
      for (const node of [...ol.childNodes]) {
        if (node.nodeType === 8) continue;
        if (node.nodeType === 3) {
          const text = node.textContent?.trim();
          if (!text) {
            this.renderer.removeChild(ol, node);
            continue;
          }
          const li = this.renderer.createElement("li") as HTMLLIElement;
          this.renderer.addClass(li, "bd-breadcrumbs__item");
          const span = this.renderer.createElement("span") as HTMLSpanElement;
          this.renderer.addClass(span, "bd-breadcrumbs__current");
          this.renderer.setAttribute(span, "aria-current", "page");
          this.renderer.appendChild(span, this.renderer.createText(text));
          this.renderer.appendChild(li, span);
          this.renderer.insertBefore(ol, li, node);
          this.renderer.removeChild(ol, node);
          items.push(li);
          continue;
        }
        if (node instanceof HTMLElement) {
          if (node.localName === "li" && node.classList.contains("bd-breadcrumbs__item")) {
            items.push(node);
          } else {
            const li = this.renderer.createElement("li") as HTMLLIElement;
            this.renderer.addClass(li, "bd-breadcrumbs__item");
            this.renderer.insertBefore(ol, li, node);
            this.renderer.appendChild(li, node);
            items.push(li);
          }
        }
      }
      const last = items.at(-1)?.firstElementChild;
      if (last?.localName === "a" && !last.hasAttribute("aria-current")) {
        this.renderer.setAttribute(last, "aria-current", "page");
      }
    });
  }
}
