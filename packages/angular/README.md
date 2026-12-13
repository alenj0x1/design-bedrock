# @design-bedrock/angular

[design-bedrock](https://github.com/alenj0x1/design-bedrock) components for Angular 22 and later: standalone directives and components with signal inputs. They render the same DOM as every other adapter, so the CSS of `@design-bedrock/css` styles them.

```ts
import { Component, signal } from "@angular/core";
import { BdButton, BdIcon } from "@design-bedrock/angular";

@Component({
  selector: "app-editor",
  imports: [BdButton, BdIcon],
  template: `
    <button bdButton variant="solid" tone="accent" [loading]="saving()" (click)="save()">Save changes</button>
    <button bdButton [(pressed)]="bold">Bold</button>
    <button bdButton variant="ghost" aria-label="Close"><svg bdIcon name="x"></svg></button>
    <a bdButton href="/projects/new">New project</a>
  `,
})
export class Editor {
  saving = signal(false);
  bold = signal(false);
  save() {}
}
```

`bdButton` goes on a native `<button>` or `<a>`, and `bdIcon` on an `<svg>`; other attributes (`id`, `aria-label`, `name`, `popovertarget`…) are written on the element as usual. The selector attribute and option attributes such as `variant` are removed from the element, so the DOM is exactly the design-bedrock one.

- Options are signal inputs; two-way models exist for `pressed` (`bdButton`), `value` (`bdField`, `bdRadioGroup`, `bdSelect`, `bdTabs`), `checked` (`bdCheckbox`, `bdSwitch`, `bdMenuItem`), and `open` (`bdDialog`, `bdPopover`, `bdMenu`, `bdTooltip`).
- All 33 design-bedrock components are exported: `BdButton`, `BdIcon`, `BdField`, `BdCheckbox`, `BdRadioGroup`, `BdRadio`, `BdSwitch`, `BdSelect`, `BdOption`, `BdAlert`, `BdAvatar`, `BdBadge`, `BdKbd`, `BdProgress`, `BdSkeleton`, `BdSpinner`, `BdBreadcrumbs`, `BdLink`, `BdTabs`, `BdTabPanel`, `BdCard`, `BdDivider`, `BdStack`, `BdGrid`, `BdHeading`, `BdText`, `BdDialog`, `BdDialogFooter`, `BdPopover`, `BdMenu`, `BdMenuItem`, `BdMenuSeparator`, and `BdTooltip`, plus `BdRender` for screen documents.
- While `loading`, or disabled with `focusableWhenDisabled`, clicks never reach your `(click)`. When loading starts, `loadingLabel` ("Loading") is announced politely.
- `#save="bdButton"` or `viewChild(BdButton)` gives the directive; its `element` is the native element.

## Screen documents

```html
<div [bdRender]="doc" (documentError)="error = $event.message"></div>
```

`bdRender` validates the document with `parseDocument` (it is untrusted: it may come from a link or an agent), builds it as DOM nodes inside its host, which must be empty in the template, and starts the behavior of `@design-bedrock/vanilla` once. An invalid document empties the host and emits `documentError`. It runs in the browser only: on the server the host stays empty, and the document appears once the page is running.

Behavior that needs the DOM runs after rendering, never on the server, so the components work with server rendering.

Apache-2.0.
