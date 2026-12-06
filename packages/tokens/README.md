# @design-bedrock/tokens

Design tokens and themes for [design-bedrock](https://github.com/alenj0x1/design-bedrock), a sober, neutral design system: DTCG source tokens, palettes generated from a few seed colors, CSS variables for light and dark mode, and contrast checks.

```css
@import "@design-bedrock/tokens/tokens.css";
```

```js
import { buildTheme } from "@design-bedrock/tokens";

const { css, json, contrast, warnings } = buildTheme({
  name: "Acme",
  colors: { accent: "#7c3aed" },
});
```

```sh
bedrock-tokens --theme acme.theme.json --out dist --strict
bedrock-tokens --list color.text
```

The theme format, the token list, the contrast rules and the preferences for more contrast, reduced motion and forced colors are documented in the [repository README](https://github.com/alenj0x1/design-bedrock#readme) ([en español](https://github.com/alenj0x1/design-bedrock/blob/main/README.es.md)).

Licensed under the [Apache License 2.0](https://github.com/alenj0x1/design-bedrock/blob/main/LICENSE). Keep the NOTICE file when you redistribute it.
