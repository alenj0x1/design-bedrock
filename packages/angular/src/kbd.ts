import { Directive } from "@angular/core";
import { renderKbd } from "@design-bedrock/core";
import { hostElement } from "./host.ts";
import { useRoot } from "./tree.ts";

/** A key on a native `<kbd>`, or a shortcut when it holds keys: `<kbd bdKbd>Esc</kbd>`. */
@Directive({ selector: "kbd[bdKbd]", exportAs: "bdKbd" })
export class BdKbd {
  /** The native `<kbd>`. */
  readonly element = hostElement<HTMLElement>(["bdKbd"]);

  constructor() {
    useRoot(() => renderKbd([]).attrs, this.element);
  }
}
