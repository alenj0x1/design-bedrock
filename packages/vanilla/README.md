# @design-bedrock/vanilla

[design-bedrock](https://github.com/alenj0x1/design-bedrock) components without a framework. Write the HTML (see each component in the Studio), load the CSS, and start the behavior HTML cannot give:

```js
import { start, toHtml, renderTree, mountDocument } from "@design-bedrock/vanilla";

start(); // listeners on the document: inert buttons, toggles, fields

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

Apache-2.0.
