# @design-bedrock/link

Share [design-bedrock](https://github.com/alenj0x1/design-bedrock) themes in a URL. A link carries the whole theme in its fragment (`#t=…`), which browsers never send to the server, so no account or backend is involved. People and agents use it to pass a theme back and forth.

```sh
bedrock-link encode acme.theme.json --base https://example.com/studio/
bedrock-link decode "https://example.com/studio/#t=1.z.eJyr…" --out acme.theme.json
```

```js
import { decodeLink, encodeLink, linkUrl } from "@design-bedrock/link";

const param = await encodeLink({ theme: { name: "Acme", colors: { accent: "#7c3aed" } } });
const url = linkUrl("https://example.com/studio/", param);
const { theme } = await decodeLink(url); // untrusted: validate it with parseTheme
```

`decodeLink` checks the link's structure, not the theme: pass `theme` to `parseTheme` or `buildTheme` from `@design-bedrock/tokens`, or to `bedrock-tokens --theme <file> --strict`.

The link format, its limits and its error codes are documented in the [repository README](https://github.com/alenj0x1/design-bedrock#links) ([en español](https://github.com/alenj0x1/design-bedrock/blob/main/README.es.md#enlaces)).

Licensed under the [Apache License 2.0](https://github.com/alenj0x1/design-bedrock/blob/main/LICENSE). Keep the NOTICE file when you redistribute it.
