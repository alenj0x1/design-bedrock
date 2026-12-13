# @design-bedrock/react

[design-bedrock](https://github.com/alenj0x1/design-bedrock) components for React 19. They render the same DOM as every other adapter, so the CSS of `@design-bedrock/css` styles them.

```jsx
import { Button, Icon } from "@design-bedrock/react";

<Button variant="solid" tone="accent" loading={saving} onClick={save}>Save changes</Button>
<Button pressed={bold} onPressedChange={setBold}>Bold</Button>
<Button variant="ghost" aria-label="Close"><Icon name="x" /></Button>
```

`<Render node={doc.root} />` renders a screen document; validate untrusted ones with `parseDocument` from `@design-bedrock/specs` first.

Apache-2.0.
