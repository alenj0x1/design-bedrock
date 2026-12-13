import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  DestroyRef,
  Directive,
  DOCUMENT,
  inject,
  input,
  model,
  untracked,
} from "@angular/core";
import { announce, type ButtonOptions, buttonAttrs, isInert } from "@design-bedrock/core";
import { hostElement, options } from "./host.ts";

/**
 * A native `<button>`, or `<a>` for a link, with the design-bedrock look and behavior. Its
 * attributes come from the core's `buttonAttrs`; write passthrough attributes (`aria-label`,
 * `name`, `popovertarget`...) on the element as usual.
 */
@Directive({
  selector: "button[bdButton], a[bdButton]",
  exportAs: "bdButton",
  host: {
    class: "bd-button",
    "[attr.type]": "attrs().type ?? null",
    "[attr.href]": "attrs().href ?? null",
    "[attr.data-bd-variant]": 'attrs()["data-bd-variant"] ?? null',
    "[attr.data-bd-tone]": 'attrs()["data-bd-tone"] ?? null',
    "[attr.data-bd-size]": 'attrs()["data-bd-size"] ?? null',
    "[attr.data-bd-full-width]": 'attrs()["data-bd-full-width"] ?? null',
    "[attr.data-bd-loading]": 'attrs()["data-bd-loading"] ?? null',
    "[attr.disabled]": "attrs().disabled ?? null",
    "[attr.aria-disabled]": 'attrs()["aria-disabled"] ?? null',
    "[attr.aria-pressed]": 'attrs()["aria-pressed"] ?? null',
  },
})
export class BdButton {
  readonly variant = input<ButtonOptions["variant"]>();
  readonly tone = input<ButtonOptions["tone"]>();
  readonly size = input<ButtonOptions["size"]>();
  /** Destination of a link button: http, https, mailto or a relative URL. */
  readonly href = input<string | null>();
  /** Defaults to button, so a button inside a form never submits by accident. */
  readonly type = input<ButtonOptions["type"]>();
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Keeps a disabled button in the tab order (aria-disabled instead of disabled). */
  readonly focusableWhenDisabled = input(false, { transform: booleanAttribute });
  /** The action is running: a spinner covers the text and clicks are ignored. */
  readonly loading = input(false, { transform: booleanAttribute });
  /** Announced politely when loading starts. */
  readonly loadingLabel = input("Loading");
  /** Makes it a toggle; null or unset: not a toggle. Two-way: `[(pressed)]`. */
  readonly pressed = model<boolean | null>();
  readonly fullWidth = input(false, { transform: booleanAttribute });

  /** The native `<button>` or `<a>`. */
  readonly element = hostElement<HTMLButtonElement | HTMLAnchorElement>([
    "bdButton",
    "variant",
    "tone",
    "size",
    "focusableWhenDisabled",
    "loading",
    "loadingLabel",
    "pressed",
    "fullWidth",
  ]);

  protected readonly attrs = computed(() =>
    buttonAttrs(
      options<ButtonOptions>({
        variant: this.variant(),
        tone: this.tone(),
        size: this.size(),
        as: this.element.localName === "a" ? "a" : "button",
        href: this.href(),
        type: this.type(),
        disabled: this.disabled(),
        focusableWhenDisabled: this.focusableWhenDisabled(),
        loading: this.loading(),
        loadingLabel: this.loadingLabel(),
        pressed: this.pressed(),
        fullWidth: this.fullWidth(),
      }),
    ),
  );

  constructor() {
    const element = this.element;
    const document = inject(DOCUMENT);
    const destroyRef = inject(DestroyRef);

    // Native listeners: a capture one runs before every (click) on the element, so an inert button
    // never reaches the app; the toggle runs after them, so preventDefault() there keeps the value.
    afterNextRender(() => {
      const guard = (event: Event) => {
        if (!isInert(element)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      const toggle = (event: Event) => {
        const pressed = this.pressed();
        if (typeof pressed === "boolean" && !event.defaultPrevented) this.pressed.set(!pressed);
      };
      element.addEventListener("click", guard, true);
      element.addEventListener("click", toggle);
      destroyRef.onDestroy(() => {
        element.removeEventListener("click", guard, true);
        element.removeEventListener("click", toggle);
      });
    });

    let wasLoading: boolean | undefined;
    afterRenderEffect(() => {
      const loading = this.loading();
      if (loading && wasLoading === false) announce(untracked(this.loadingLabel), document);
      wasLoading = loading;
    });
  }
}
