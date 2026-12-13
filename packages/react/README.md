# @design-bedrock/react

[design-bedrock](https://github.com/alenj0x1/design-bedrock) components for React 19. They render the same DOM as every other adapter, so the CSS of `@design-bedrock/css` styles them.

```jsx
import { Button, Checkbox, Field, Icon, Option, Radio, RadioGroup, Select, Switch, TabPanel, Tabs } from "@design-bedrock/react";

<Button variant="solid" tone="accent" loading={saving} onClick={save}>Save changes</Button>
<Button pressed={bold} onPressedChange={setBold}>Bold</Button>
<Button variant="ghost" aria-label="Close"><Icon name="x" /></Button>
<Field label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
<Field label="Password" type="password" revealable autocomplete="current-password" />
<Field label="Message" multiline maxLength={500} defaultValue="" invalid={!!serverError} errorMessage={serverError} />
<Checkbox name="terms" required checked={accepted} onCheckedChange={setAccepted}>I accept the terms</Checkbox>
<Checkbox indeterminate={some && !all} checked={all} onCheckedChange={selectAll}>Select all</Checkbox>
<Switch checked={wifi} onCheckedChange={setWifi}>Wi-Fi</Switch>
<RadioGroup legend="Plan" name="plan" value={plan} onValueChange={setPlan}>
  <Radio value="basic">Basic</Radio>
  <Radio value="pro" description="Unlimited projects.">Pro</Radio>
</RadioGroup>
<Select label="Country" name="country" defaultValue="MX">
  <Option value="AR" label="Argentina" />
  <Option value="MX" label="Mexico" />
</Select>
<Tabs label="Account" value={tab} onValueChange={setTab}>
  <TabPanel label="Profile" value="profile">…</TabPanel>
  <TabPanel label="Security" value="security">…</TabPanel>
</Tabs>
```

`Field` is controlled with `value` and `onChange`, or uncontrolled with `defaultValue`; `ref` reaches the native input. It makes its ids with `useId` unless you pass `id`.

`Checkbox` and `Switch` take `checked` and `onCheckedChange`, or `defaultChecked`; `RadioGroup` and `Select` take `value` and `onValueChange`, or `defaultValue`. They are native inputs, so forms and `FormData` work either way, and `ref` reaches the native input or select. `indeterminate` is controlled: it stays mixed until you change the prop, usually in `onCheckedChange`.

```jsx
import { Dialog, DialogFooter, Menu, MenuItem, MenuSeparator, Tooltip } from "@design-bedrock/react";

<Dialog title="Rename" open={open} onOpenChange={setOpen}>
  …
  <DialogFooter><Button onClick={() => setOpen(false)}>Cancel</Button></DialogFooter>
</Dialog>
<Menu label="Actions">
  <MenuItem onSelect={rename}>Rename</MenuItem>
  <MenuSeparator />
  <MenuItem tone="danger" onSelect={remove}>Delete</MenuItem>
</Menu>
<Tooltip content="Ctrl+C">
  <Button variant="ghost" aria-label="Copy link"><Icon name="copy" /></Button>
</Tooltip>
```

Overlays are controlled with `open` and `onOpenChange(open, reason)`, or uncontrolled with `defaultOpen`. They render a `bd-*` host element, which is inert in React: do not call `start()` from `@design-bedrock/vanilla` on the same page.

`<Render node={doc.root} />` renders a screen document; validate untrusted ones with `parseDocument` from `@design-bedrock/specs` first.

Apache-2.0.
