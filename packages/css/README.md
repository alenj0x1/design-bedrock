# @design-bedrock/css

Stylesheets for [design-bedrock](https://github.com/alenj0x1/design-bedrock) components, with every state, in the `bedrock.components` cascade layer, built on the tokens of `@design-bedrock/tokens`.

```css
@layer reset, bedrock, app;
@import "@design-bedrock/tokens/tokens.css";
@import "@design-bedrock/css/all.css"; /* or base.css and one file per component */
```

```html
<button type="button" class="bd-button" data-bd-variant="solid" data-bd-tone="accent">Save changes</button>
```

- `data-bd-size="sm|md|lg"` on a component or any container sizes every control inside.
- `data-bd-motion="none"` on any element stops transitions and animations inside it.
- `--bd-<component>-<token>` changes one component, such as `--bd-button-radius`. Variables that start with `--_bd-` are private.

Apache-2.0.
