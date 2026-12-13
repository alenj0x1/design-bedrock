# @design-bedrock/vanilla

[design-bedrock](https://github.com/alenj0x1/design-bedrock) components without a framework. Write the HTML (see each component in the Studio), load the CSS, and start the behavior HTML cannot give:

```js
import { start, toHtml, renderTree, mountDocument } from "@design-bedrock/vanilla";

start(); // listeners on the document (inert buttons, toggles, fields, mixed checkboxes) and custom elements

toHtml(
  renderTree({
    component: "button",
    props: { variant: "solid", tone: "accent" },
    children: ["Save"],
  }),
);
mountDocument(container, untrustedScreenDocument); // validates, then builds DOM nodes
```

`start()` installs one set of listeners on the document, once per document, and nothing touches the DOM before it runs, so servers can import the package to write HTML. Every component's behavior reads its state from the HTML the core renders, so it works for markup added later too, such as a mounted screen document. Fields check their value when their timing says (after leaving a changed field by default), keep the error, the counter and `aria-describedby` up to date, say the error politely, and wire Clear and Show password.

Checkboxes, radio groups, switches and selects are native inputs, so they need no JavaScript: Space, the arrow keys, `required` and `FormData` work as soon as the HTML is on the page. The one thing HTML cannot say is a mixed checkbox: `renderTree` writes `indeterminate` as `data-bd-indeterminate`, and `start()` sets the DOM property from it (for checkboxes added later too) and removes the attribute when a click clears the mixed state.

```js
toHtml(
  renderTree({
    component: "radio-group",
    props: { legend: "Plan", name: "plan", value: "pro" },
    children: [
      { component: "radio", props: { value: "basic" }, children: ["Basic"] },
      { component: "radio", props: { value: "pro" }, children: ["Pro"] },
    ],
  }),
);
```

Dialog, Popover, Menu and Tooltip render inside a `<bd-dialog>`, `<bd-popover>`, `<bd-menu>` or `<bd-tooltip>` element (light DOM, `display: contents`). Each one reports `bd-open-change` with `{ open, reason }`, a menu reports `bd-select` with `{ value, checked }` (cancel it to keep the menu open), and their `open` property opens or closes them. `start()` defines these elements (or call `defineElements()` alone) and, where the browser lacks them, adds fallbacks for invoker commands (`commandfor`), the Popover API, CSS anchor positioning and `closedby`.

Apache-2.0.
