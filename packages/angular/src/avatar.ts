import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from "@angular/core";
import { type AvatarOptions, renderAvatar } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";
import { ADAPTER_IMPORTS, ADAPTER_TEMPLATE, useTree } from "./tree.ts";

/** A photo, or initials when there is none or it fails to load: `<span bdAvatar name="Ada"></span>`. */
@Component({
  selector: "span[bdAvatar]",
  exportAs: "bdAvatar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: ADAPTER_TEMPLATE,
})
export class BdAvatar {
  readonly name = input<string | null>();
  /** An http, https or relative URL; anything else is left out. */
  readonly src = input<string | null>();
  readonly size = input<AvatarOptions["size"]>();
  readonly shape = input<AvatarOptions["shape"]>();
  readonly decorative = input(false, { transform: booleanAttribute });
  readonly locale = input<string | null>();

  /** The native `<span>`. */
  readonly element = hostElement<HTMLSpanElement>([
    "bdAvatar",
    "name",
    "src",
    "size",
    "shape",
    "decorative",
    "locale",
  ]);

  // Keyed by the URL, so a new photo gets its own chance to load.
  private readonly failedSrc = signal<string | null>(null);

  protected readonly tree = useTree(
    () =>
      renderAvatar(
        options<AvatarOptions>({
          name: this.name(),
          src: this.src(),
          size: this.size(),
          shape: this.shape(),
          decorative: this.decorative(),
          locale: this.locale(),
          imageFailed: this.failedSrc() !== null && this.failedSrc() === this.src(),
        }),
      ),
    this.element,
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // Load errors do not bubble: a capturing listener on the host hears its image's.
      const onError = (event: Event) => {
        if (event.target !== this.element) this.failedSrc.set(this.src() ?? null);
      };
      this.element.addEventListener("error", onError, true);
      destroyRef.onDestroy(() => this.element.removeEventListener("error", onError, true));
    });
  }
}
