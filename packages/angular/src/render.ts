import {
  afterNextRender,
  afterRenderEffect,
  Directive,
  ElementRef,
  inject,
  input,
  output,
} from "@angular/core";
import { DocumentError } from "@design-bedrock/specs";
import { mountDocument, start } from "@design-bedrock/vanilla";

/**
 * Renders a screen document inside its host element, which must be empty in the template:
 * `<div [bdRender]="doc" (documentError)="show($event)"></div>`. The document is validated with
 * `parseDocument` and built as DOM nodes by `@design-bedrock/vanilla`, whose `start()`, on the host
 * alone, gives the components their behavior. It runs in the browser only: on the server the host stays empty.
 */
@Directive({ selector: "[bdRender]", exportAs: "bdRender" })
export class BdRender {
  /** The screen document, untrusted: anything that fails validation renders nothing, as does null. */
  readonly bdRender = input<unknown>();
  /** The document did not validate; the host was emptied. */
  readonly documentError = output<DocumentError>();

  constructor() {
    const element = inject<ElementRef<Element>>(ElementRef).nativeElement;
    // Only the document's own elements: the Angular components around it have their adapters.
    afterNextRender(() => start(element));
    afterRenderEffect(() => {
      const input = this.bdRender();
      if (input === undefined || input === null) {
        element.replaceChildren();
        return;
      }
      try {
        mountDocument(element, input);
      } catch (error) {
        element.replaceChildren();
        if (!(error instanceof DocumentError)) throw error;
        this.documentError.emit(error);
      }
    });
  }
}
