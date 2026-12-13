# @design-bedrock/react

[design-bedrock](https://github.com/alenj0x1/design-bedrock) components for React 19. They render the same DOM as every other adapter, so the CSS of `@design-bedrock/css` styles them.

```jsx
import { Button, Field, Icon } from "@design-bedrock/react";

<Button variant="solid" tone="accent" loading={saving} onClick={save}>Save changes</Button>
<Button pressed={bold} onPressedChange={setBold}>Bold</Button>
<Button variant="ghost" aria-label="Close"><Icon name="x" /></Button>
<Field label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
<Field label="Password" type="password" revealable autocomplete="current-password" />
<Field label="Message" multiline maxLength={500} defaultValue="" invalid={!!serverError} errorMessage={serverError} />
```

`Field` is controlled with `value` and `onChange`, or uncontrolled with `defaultValue`; `ref` reaches the native input. It makes its ids with `useId` unless you pass `id`.

`<Render node={doc.root} />` renders a screen document; validate untrusted ones with `parseDocument` from `@design-bedrock/specs` first.

Apache-2.0.
