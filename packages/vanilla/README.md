# @design-bedrock/vanilla

[design-bedrock](https://github.com/alenj0x1/design-bedrock) components without a framework. Write the HTML (see each component in the Studio), load the CSS, and start the behavior HTML cannot give:

```js
import { start, toHtml, renderTree, mountDocument } from "@design-bedrock/vanilla";

start(); // listeners on the document (inert buttons, toggles) and the custom elements

toHtml(
  renderTree({
    component: "button",
    props: { variant: "solid", tone: "accent" },
    children: ["Save"],
  }),
);
mountDocument(container, untrustedScreenDocument); // validates, then builds DOM nodes
```

Components whose behavior belongs to one element come as custom elements in light DOM: wrap their HTML in the element and `start()` defines it (it leaves a name the page already defined alone). Importing the package never touches `HTMLElement`, so servers can write HTML with it.

```html
<bd-field>
  <!-- toHtml(renderTree({ component: "field", props: { label: "Email", type: "email", required: true } })) -->
</bd-field>
```

`<bd-field>` checks the value when its timing says (after leaving a changed field by default), keeps the error, the counter and `aria-describedby` up to date, says the error politely, and wires Clear and Show password. For fields built without the element, such as those of `mountDocument`, `enhanceField(root)` adds the same behavior to one `.bd-field` and returns a function that removes it.

Apache-2.0.
