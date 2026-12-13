# @design-bedrock/vanilla

[design-bedrock](https://github.com/alenj0x1/design-bedrock) components without a framework. Write the HTML (see each component in the Studio), load the CSS, and start the behavior HTML cannot give:

```js
import { start, toHtml, renderTree, mountDocument } from "@design-bedrock/vanilla";

start(); // one set of listeners on the document: inert buttons, toggles, and more

toHtml(
  renderTree({
    component: "button",
    props: { variant: "solid", tone: "accent" },
    children: ["Save"],
  }),
);
mountDocument(container, untrustedScreenDocument); // validates, then builds DOM nodes
```

Apache-2.0.
