# @design-bedrock/specs

Component specs for [design-bedrock](https://github.com/alenj0x1/design-bedrock), as data: anatomy, options and their defaults, states and how they show in the DOM, events, keyboard, accessibility notes, component tokens and examples. The same data drives the documentation, the Studio, the lint rules and the agents that write screens.

```js
import { SPECS, getSpec, parseDocument } from "@design-bedrock/specs";

getSpec("button").options.variant.values; // ["solid", "soft", "outline", "ghost"]

// A screen document from a link or an agent is untrusted: validate it first.
const doc = parseDocument(JSON.parse(text), SPECS); // throws DocumentError with the path
```

`@design-bedrock/specs/manifest.json` holds every spec as JSON.

Apache-2.0. See the [repository](https://github.com/alenj0x1/design-bedrock) for the full documentation.
