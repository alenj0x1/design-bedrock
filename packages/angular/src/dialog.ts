import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  contentChild,
  Directive,
  forwardRef,
  input,
  model,
  output,
} from "@angular/core";
import {
  createId,
  type DialogAttrs,
  type DialogOptions,
  mountDialog,
  type OpenChangeReason,
  renderDialog,
  renderDialogFooter,
} from "@design-bedrock/core";
import { attributes, hostElement, options } from "./host.ts";
import { useOverlay } from "./overlay.ts";
import { ADAPTER_IMPORTS, namedSlot, useRoot, useTree } from "./tree.ts";

/** The row of actions at the bottom of `bdDialog`: `<footer bdDialogFooter>…</footer>`. */
@Directive({ selector: "footer[bdDialogFooter]", exportAs: "bdDialogFooter" })
export class BdDialogFooter {
  /** The native `<footer>`. */
  readonly element = hostElement<HTMLElement>(["bdDialogFooter"]);

  constructor() {
    useRoot(() => renderDialogFooter([]).attrs, this.element);
  }
}

/**
 * A native `<dialog>` inside `<bd-dialog bdDialog title="…">`, modal by default. Two-way
 * `[(open)]` opens or closes it; put actions in a `footer[bdDialogFooter]` child.
 */
@Component({
  selector: "bd-dialog[bdDialog]",
  exportAs: "bdDialog",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ADAPTER_IMPORTS],
  template: `<ng-template #slot><ng-content /></ng-template><ng-template #footer><ng-content select="footer[bdDialogFooter]" /></ng-template>@for (child of tree.children(); track $index) {<ng-container [bdOutlet]="tree.template" [bdOutletContext]="{ $implicit: child, ctx: tree.ctx, slot: slot, slots: { footer: footer } }" />}`,
})
export class BdDialog {
  /** Two-way: `[(open)]`. */
  readonly open = model<boolean>(false);
  readonly openReason = output<OpenChangeReason>();
  readonly modal = input(true, { transform: booleanAttribute });
  readonly closeOnEscape = input(true, { transform: booleanAttribute });
  readonly closeOnOutsideClick = input(false, { transform: booleanAttribute });
  readonly width = input<DialogOptions["width"]>();
  readonly title = input<string | null>();
  readonly description = input<string | null>();
  readonly role = input<DialogOptions["role"]>();
  readonly closeButton = input(true, { transform: booleanAttribute });
  readonly closeLabel = input<string | null>();
  readonly id = input<string | null>();

  /** The host `<bd-dialog>`. */
  readonly element = hostElement<HTMLElement>([
    "bdDialog",
    "open",
    "modal",
    "closeOnEscape",
    "closeOnOutsideClick",
    "width",
    "title",
    "description",
    "role",
    "closeButton",
    "closeLabel",
    "id",
  ]);

  private readonly fallbackId = createId("dialog");
  private readonly footerChild = contentChild(forwardRef(() => BdDialogFooter));

  protected readonly tree = useTree((content) => {
    const extra = attributes<keyof DialogAttrs>({ id: this.id() ?? this.fallbackId });
    return renderDialog(
      options<DialogOptions>({
        open: this.open(),
        modal: this.modal(),
        closeOnEscape: this.closeOnEscape(),
        closeOnOutsideClick: this.closeOnOutsideClick(),
        width: this.width(),
        title: this.title(),
        description: this.description(),
        role: this.role(),
        closeButton: this.closeButton(),
        closeLabel: this.closeLabel(),
      }),
      content,
      extra,
      this.footerChild() ? namedSlot("footer") : undefined,
    );
  }, this.element);

  constructor() {
    useOverlay(this.open, this.openReason, (onOpenChange) =>
      mountDialog(this.element, {
        onOpenChange,
        modal: this.modal(),
        closeOnEscape: this.closeOnEscape(),
        closeOnOutsideClick: this.closeOnOutsideClick(),
      }),
    );
  }
}
