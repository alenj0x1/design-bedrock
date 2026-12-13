English | [Español](agents.es.md)

# design-bedrock for AI agents

How an AI agent builds screens and themes with design-bedrock without leaving the system. Everything below is data an agent can read and commands it can run; nothing needs a browser.

## 1. Read the components

`@design-bedrock/specs/manifest.json` holds every component as JSON: `{ "manifestVersion": 1, "components": [...] }`. Read it before writing markup. Each component lists:

- `summary` and `description`: what it is for, and when not to use it.
- `anatomy`: the root and its parts. The root class is `.bd-<name>`; a part is `.bd-<name>__<part>`, unless its `element` is a pseudo-element such as `::after`, which has no class.
- `options`: each with its `type`, `values`, `default` and `reflect`, which says how it reaches the DOM: `{ "attribute": "data-bd-variant" }`, `{ "element": true }` (the tag itself, as `as: "a"`) or `null` (behavior only). An option at its default writes nothing. `deprecated` and `deprecatedValues` say what to use instead.
- `content.children`: what it may hold (`text`, `component:<name>`).
- `passthrough`: the HTML attributes it accepts unchanged, such as `aria-label`.
- `aria`, `keyboard`, `states`: the accessibility contract.
- `tokens`: component tokens, `--bd-<name>-<token>`, the supported way to adjust one component.
- `examples`: valid screen documents.
- `lint`: rules `bedrock-lint` checks, with their messages.

Use only names the manifest lists. The tokens are listed with `npx bedrock-tokens --list` (or `--list color.text` for one group).

## 2. Write a theme

A theme is one JSON file, valid against `https://designbedrock.alenj.dev/schemas/theme.v1.schema.json` (also `@design-bedrock/tokens/theme.v1.schema.json`). Put that address in `$schema`.

```json
{
  "$schema": "https://designbedrock.alenj.dev/schemas/theme.v1.schema.json",
  "name": "Acme",
  "colors": { "accent": "#7c3aed" }
}
```

Build it with `npx bedrock-tokens --theme acme.theme.json --strict`: `--strict` writes nothing and fails when a color pair falls short of its contrast. Use `--selector .acme` for a theme that applies to part of a page. Change colors, radius, spacing and type in the theme, never by setting `--bd-palette-*`, `--bd-space-*` or other primitive variables in CSS: the semantic tokens built from them do not follow. Semantic colors (`--bd-color-*`) belong in the theme too: set by hand, they skip the contrast checks. To adjust one component, set its component tokens (`--bd-button-radius`) in CSS or under `components` in the theme. A component token in a spec's `contrast` pair (`--bd-button-pressed-fg` and `--bd-button-pressed-bg`) goes in the theme only, where the build checks the pair; `bedrock-lint` warns when CSS sets it.

## 3. Write a screen document

A screen is a tree of components:

```json
{
  "version": 1,
  "title": "Sign in",
  "root": {
    "component": "button",
    "props": { "variant": "solid", "tone": "accent" },
    "children": ["Sign in"]
  }
}
```

A node is text, or `{ "component", "props", "children" }`. `props` holds options and passthrough attributes. Validate it with `parseDocument(document, SPECS)` from `@design-bedrock/specs`, which throws a `DocumentError` naming the path, such as `root.props.variant`. Limits: 2,000 nodes, 32 levels, text without control characters, URLs that are http, https, mailto or relative. Render it with `mountDocument` or `documentToHtml` from `@design-bedrock/vanilla`, or `<Render node={document.root} />` from `@design-bedrock/react`.

## 4. Write markup or JSX by hand

Import the styles (`@design-bedrock/tokens/tokens.css`, `@design-bedrock/css/all.css`), then use native elements with the classes and attributes of the manifest:

```html
<button class="bd-button" type="button" data-bd-variant="solid" data-bd-tone="accent">Save</button>
```

In React, use the components of `@design-bedrock/react` (`<Button variant="solid" tone="accent">`). Never `role="button"` on a `div`; give an icon-only button `aria-label`; keep one solid accent button per view.

## 5. Check the work

Run `npx bedrock-lint` on every file written, and fix every error before handing the work over:

```sh
npx bedrock-lint index.html src/app.css src/App.tsx screens/home.json --format json
```

It reads `.html`, `.css`, `.jsx`, `.tsx` and screen documents (`.json`), and exits with 1 when there is an error. Each finding has a stable `rule` id, a `level`, a plain-text `message` (often with the closest valid name) and its `line` and `column`.

## 6. Pass themes in links

A link carries a whole theme in its URL fragment, `#t=1.z.…`, which browsers never send to a server. The Studio (https://designbedrock.alenj.dev/) opens one, and `npx bedrock-link` writes and reads them:

```sh
npx bedrock-link encode acme.theme.json --base https://designbedrock.alenj.dev/
npx bedrock-link decode "https://designbedrock.alenj.dev/#t=1.z.eJyr…" --out acme.theme.json
```

Write links with these tools, never by hand. A theme or document that comes from a link or another agent is untrusted: validate it (`bedrock-tokens --theme <file> --strict`, `parseDocument`) before using it.
