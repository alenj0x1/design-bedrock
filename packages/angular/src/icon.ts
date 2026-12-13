import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { type IconName, type IconOptions, isVNode, renderIcon } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";

/**
 * A line icon drawn inside the `<svg>` it is placed on: `<svg bdIcon name="x"></svg>`. Decorative
 * unless it has a label.
 */
@Component({
  selector: "svg[bdIcon]",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: "bd-icon",
    "[attr.viewBox]": "attrs().viewBox",
    "[attr.role]": "attrs().role ?? null",
    "[attr.aria-label]": 'attrs()["aria-label"] ?? null',
    "[attr.aria-hidden]": 'attrs()["aria-hidden"] ?? null',
    "[attr.focusable]": "attrs().focusable",
    "[attr.data-bd-flip]": 'attrs()["data-bd-flip"] ?? null',
  },
  template: `@for (shape of shapes(); track $index) {
    @switch (shape.tag) {
      @case ("path") {
        <svg:path [attr.d]="shape.attrs['d']" />
      }
      @case ("circle") {
        <svg:circle [attr.cx]="shape.attrs['cx']" [attr.cy]="shape.attrs['cy']" [attr.r]="shape.attrs['r']" />
      }
      @case ("rect") {
        <svg:rect
          [attr.x]="shape.attrs['x']"
          [attr.y]="shape.attrs['y']"
          [attr.width]="shape.attrs['width']"
          [attr.height]="shape.attrs['height']"
          [attr.rx]="shape.attrs['rx']"
        />
      }
    }
  }`,
})
export class BdIcon {
  /** Which drawing. */
  readonly name = input.required<IconName>();
  /** Makes the icon an image with this name; leave it out when text next to it says the same. */
  readonly label = input<string | null>();

  /** The native `<svg>`. */
  readonly element = hostElement<SVGSVGElement>(["bdIcon", "name", "label"]);

  protected readonly node = computed(() =>
    renderIcon(options<Omit<IconOptions, "id">>({ name: this.name(), label: this.label() })),
  );
  protected readonly attrs = computed(() => this.node().attrs);
  protected readonly shapes = computed(() => this.node().children.filter(isVNode));
}
