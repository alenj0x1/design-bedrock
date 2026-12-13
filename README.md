English | [Español](README.es.md)

<h1 align="center">design-bedrock</h1>

<p align="center">A sober, neutral design system that adapts to any project: design tokens and themes you adjust with a few colors.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@design-bedrock/tokens"><img alt="npm" src="https://img.shields.io/npm/v/@design-bedrock/tokens"></a>
  <a href="https://github.com/alenj0x1/design-bedrock/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/alenj0x1/design-bedrock/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: Apache 2.0" src="https://img.shields.io/badge/license-Apache%202.0-blue"></a>
</p>

## What it does

- **Design tokens in the W3C format.** Palettes, spacing, radius, control sizes, layers, typography, motion and semantic tokens for backgrounds, borders, text, controls, overlays and focus, written in the [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/). Every semantic token says where it is used and the contrast it guarantees.
- **A theme is one small JSON file.** Four seed colors (accent, danger, warning, success) generate full palettes in OKLCH. Any token can be overridden, and colors can differ between light and dark mode.
- **Your brand color, exactly.** When a seed color has enough contrast to fill a button, it is used as it is, with hover and pressed states built from it. When it does not, the palette step with the right contrast takes its place in that mode.
- **Light and dark from one stylesheet.** Colors follow the system with `light-dark()`, and `data-bd-mode="light"` or `"dark"` forces a mode on any element.
- **Follows each person's settings.** More contrast (`prefers-contrast: more`), reduced motion (`prefers-reduced-motion`) and forced colors such as Windows high contrast (`forced-colors`) are part of the tokens.
- **A Studio to adjust it.** Try themes in the browser at [designbedrock.alenj.dev](https://designbedrock.alenj.dev/), check every contrast pair and export the theme file, the CSS or a link.
- **Plain CSS variables.** Every token is a `--bd-*` variable inside the `bedrock.tokens` cascade layer, so your own styles win without `!important`.
- **Accessible by default.** Every build checks 161 color pairs against WCAG 2.2 contrast in both modes. Body text reaches 7:1, and palette steps keep the same contrast whatever the seed's hue.
- **Runs anywhere.** The builder is plain TypeScript with no file system access, so it works in Node and in the browser. A CLI writes `tokens.css` and `tokens.json`.
- **Themes travel in a link.** `@design-bedrock/link` carries a theme in a URL fragment, with a checksum and limits, so a person and an agent can hand it back and forth.
- **Made for editors and agents.** The JSON Schema is generated from the tokens, so editors complete every token path, its type and the aliases it accepts. Invalid values fail with a message that names the token and says what to write instead, and seed colors that look alike or read as gray produce warnings.

## Requirements

- Node.js 24 or later, for the CLI
- pnpm 12, to build from source

## Install

```sh
npm install @design-bedrock/tokens
```

The built-in theme is ready to import:

```css
@import "@design-bedrock/tokens/tokens.css";
```

## Quick start

**1. Describe your theme** in a file such as `acme.theme.json`:

```json
{
  "name": "Acme",
  "colors": { "accent": "#7c3aed" },
  "tokens": {
    "radius": { "md": { "$value": { "value": 6, "unit": "px" } } }
  },
  "modes": {
    "light": { "color": { "bg": { "canvas": { "$value": "{palette.gray.0}" } } } }
  }
}
```

Add `"$schema": "https://designbedrock.alenj.dev/schemas/theme.v1.schema.json"` and your editor completes and checks the file as you type.

**2. Build it:**

```sh
npx bedrock-tokens --theme acme.theme.json --out acme --strict
```

```
Built "Acme" in 18.9 ms: 246 tokens, 298/298 contrast checks pass → /path/to/acme
```

**3. Use the variables:**

```css
@import "./acme/tokens.css";

.button {
  height: var(--bd-control-height);
  padding-inline: var(--bd-control-padding-x);
  font-size: var(--bd-control-font-size);
  border-radius: var(--bd-control-radius);
  background: var(--bd-color-accent-solid);
  color: var(--bd-color-accent-on-solid);
}

.button:hover {
  background: var(--bd-color-accent-solid-hover);
}

.button:active {
  background: var(--bd-color-accent-solid-active);
}

.button:focus-visible {
  outline: var(--bd-focus-ring-width) solid var(--bd-color-focus-ring);
  outline-offset: var(--bd-focus-ring-offset);
}
```

```html
<section data-bd-mode="dark">Always dark, whatever the system says.</section>
```

**From code**, in Node or in the browser:

```js
import { buildTheme } from "@design-bedrock/tokens";

const { css, json, contrast, warnings } = buildTheme({
  name: "Acme",
  colors: { accent: "#7c3aed" },
});
```

An invalid theme throws a `TokenError` that names the path and the fix:

```
color.text.mutted: is not a token that modes.light can change; did you mean color.text.muted?
color.text.muted: a color is an object, not text: write {"colorSpace":"srgb","components":[0.3333,0.3333,0.3333],"hex":"#555555"}
```

Contrast results and warnings are returned, not thrown.

## CLI

```
bedrock-tokens [--theme <file>] [--out <dir>] [--selector <css>] [--strict]
bedrock-tokens --list [<path>] [--theme <file>]
```

| Option             | What it does                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `--theme <file>`   | The theme to build (default: the built-in theme)                                             |
| `--out <dir>`      | Where `tokens.css` and `tokens.json` are written (default: the current folder)               |
| `--selector <css>` | The element that holds the variables (default: `:root`), see [Scoped themes](#scoped-themes) |
| `--strict`         | Write nothing and fail when a color pair falls short of its contrast                         |
| `--list [<path>]`  | Print every token, or those under a path, and write nothing                                  |

Without `--strict`, contrast shortfalls are printed as warnings and the files are written.

```
$ npx bedrock-tokens --list color.text
Variable                     Type   Value (light / dark)  Description
--bd-color-text-default      color  #1f1f1f / #ededed     Body text, headings and labels: 7:1 on ca…
--bd-color-text-inverse      color  #ffffff / #1f1f1f     Text and icons on bg.inverse, in tooltips…
--bd-color-text-muted        color  #6b6b6b / #a3a3a3     Hints, captions, timestamps and keyboard…
--bd-color-text-placeholder  color  #6b6b6b / #8c8c8c     Placeholder text inside fields: 4.5:1 on…
--bd-color-text-secondary    color  #5c5c5c / #bcbcbc     Supporting text such as descriptions and…
```

## Themes

| Field                       | Content                                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `name`                      | 1 to 80 characters, written in the generated files                                                                               |
| `version`                   | `1` (optional)                                                                                                                   |
| `$schema`                   | Path or address of the theme schema (optional)                                                                                   |
| `colors`                    | Seed colors (`#rgb` or `#rrggbb`) for `accent`, `danger`, `warning` and `success`. A missing role uses the built-in theme's seed |
| `tokens`                    | A DTCG tree that overrides tokens shared by both modes                                                                           |
| `modes.light`, `modes.dark` | A DTCG tree that overrides color tokens in one mode                                                                              |
| `components`                | Values of component tokens, per component, the same in both modes; component colors can also go under `modes.<mode>.components`  |
| `behavior`                  | New defaults for the component options a theme may set, per component                                                            |

Overrides change existing tokens only, and each value must match the token's type. A value can be a literal or an alias such as `{palette.gray.900}`. A token can also set what it becomes under each preference, in `$extensions["dev.design-bedrock"]`: `contrastMore`, `reducedMotion` (a literal or an alias of the same type) and `forcedColors` (a CSS system color such as `CanvasText`).

A theme file holds at most 256 KiB, and each token tree at most 2,000 tokens and groups.

### Components in a theme

```json
{
  "name": "Acme",
  "colors": { "accent": "#7c3aed" },
  "components": {
    "button": { "radius": { "$value": "{radius.full}" }, "font-weight": { "$value": 600 } }
  },
  "modes": {
    "dark": { "components": { "button": { "pressed-bg": { "$value": "{palette.accent.800}" } } } }
  },
  "behavior": { "button": { "focusableWhenDisabled": true } }
}
```

`components` takes only the tokens each component's spec declares (`tokens` in `@design-bedrock/specs`), each with its type: a literal, or an alias of a global token. A token is written as `--bd-<component>-<token>` (`--bd-button-radius`) on the component itself inside `@layer bedrock.tokens`: on `:where(.bd-button)`, or with a selector such as `.brand-b` on the buttons inside it or on it (`:where(.brand-b) :where(.bd-button), :where(.brand-b):where(.bd-button)`), and listed in `tokens.json` under `components`. A token the theme leaves out is not written, and the component uses its fallback, a semantic token. Colors can also be set in one mode under `modes.light.components` or `modes.dark.components`, which wins over `components` in that mode; the other mode keeps the value under `components` or the fallback, as in `light-dark(var(--bd-color-accent-soft), var(--bd-palette-accent-800))`. Preferences in `$extensions["dev.design-bedrock"]` go on the global token a component token references.

Since the alias is computed on the component, a component token that points at a token a size scope changes (`control.height`, `control.padding-x`, `control.gap`, `control.font-size` or `control.icon-size`) follows the `data-bd-size` scope the component is in. To change a component token for part of a page by hand, set it on the components there (or build a scoped theme): a value set on a container does not reach them, because the theme declares it on each component.

`behavior` takes, per component, the options its spec marks `themeable`, with their type and values. It goes to `tokens.json` under `behavior`, not to the CSS. A component whose option the theme does not set keeps the default of its spec.

The schema is at [`packages/tokens/schema/theme.v1.schema.json`](packages/tokens/schema/theme.v1.schema.json) and is exported as `@design-bedrock/tokens/theme.v1.schema.json`.

### Scoped themes

`--selector .brand-b` (or `buildTheme(theme, { selector: ".brand-b" })`) defines the variables on the elements that match instead of `:root`, so two themes can share a page. The selector is limited to letters, digits, spaces and `_ . # : * > + ~ , = ^ $ | ( ) [ ] -`; attribute values go without quotes, as in `[data-theme=acme]`.

An alias is computed on the element where it is declared. Setting `--bd-palette-accent-600` by hand on an element does not change `--bd-color-accent-solid` there, because that variable was computed on `:root`. To change colors for part of a page, build a scoped theme.

## Tokens

| Group                                                         | Tokens                                                                                                                                                                                                                             |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `palette.gray`                                                | 18 neutral steps, from 0 (white) to 950                                                                                                                                                                                            |
| `palette.accent`, `.danger`, `.warning`, `.success`           | 13 steps each, from 50 to 950, generated from the theme's seeds, plus the seed itself and its `seed-darker`, `seed-darkest`, `seed-lighter` and `seed-lightest` states                                                             |
| `space`                                                       | 0 to 16, from 0 to 4rem on a 4px grid                                                                                                                                                                                              |
| `radius`                                                      | `none`, `sm`, `md`, `lg`, `xl`, `full`                                                                                                                                                                                             |
| `size.control`, `border-width`                                | `sm`, `md` and `lg` control heights; `thin` and `thick` lines                                                                                                                                                                      |
| `z-index`                                                     | `base`, `raised`, `dropdown`, `sticky`, `overlay`, `modal`, `popover`, `toast`, `tooltip`                                                                                                                                          |
| `font`                                                        | Families (`sans`, `mono`), sizes (`xs` to `5xl`), weights (`regular` to `bold`) and line heights                                                                                                                                   |
| `duration`, `easing`, `motion`                                | Timings, curves (`standard`, `enter`, `exit`), slide distances (`sm`, `md`, `lg`) and the scale overlays grow from                                                                                                                 |
| `color.bg`                                                    | `canvas`, `surface`, `subtle` with its hover and pressed states, `field`, `overlay`, `scrim`, `inverse`, `selected`                                                                                                                |
| `color.border`                                                | `default`, `strong`, `control`, `control-hover`                                                                                                                                                                                    |
| `color.text`                                                  | `default`, `secondary`, `muted`, `placeholder`, `inverse`                                                                                                                                                                          |
| `color.accent`, `.danger`, `.warning`, `.success`, `.neutral` | `solid`, `solid-hover`, `solid-active`, `on-solid`, `soft`, `soft-hover`, `soft-active`, `text`, `border`; accent adds `indicator`, `indicator-hover`, `indicator-active` and `on-indicator`                                       |
| `color.focus-ring`, `focus`                                   | The focus ring's color, width and offset                                                                                                                                                                                           |
| `control`                                                     | Radius and line width of every control, and height, side padding, gap, font size and icon size for `sm`, `md` and `lg` and for the current size (`md` by default); `touch-font-size`, the smallest text of fields on touch screens |
| `surface`, `opacity`                                          | Radius and padding of cards and panels; the opacity of disabled controls                                                                                                                                                           |

A token's CSS variable is its path with dashes and the `--bd-` prefix: `color.bg.canvas` is `--bd-color-bg-canvas`.

### Contrast

Each build checks, in light and dark mode:

- default text at 7:1 on every background it is read on (WCAG 1.4.6);
- secondary, muted, placeholder, inverse and role text at 4.5:1 on the backgrounds they are used on, and text on solid colors at 4.5:1 on the color and its hover and pressed states (WCAG 1.4.3);
- the focus ring, control outlines, strong and role borders and the accent indicator at 3:1 against every background controls sit on; the focus ring, the hover outline and the indicator in each state also on rows that light up on hover or selection; and check marks at 3:1 on the indicator in each state (WCAG 1.4.11).

Text on a solid color is white or the darkest step of its role, whichever reads better on all three states, unless the theme sets it.

Component specs add their own pairs: today the Button's pressed text on its pressed fill at 4.5:1. A component token the theme does not set is checked with its fallback.

### Preferences

| Media query                      | What changes                                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `prefers-contrast: more`         | Secondary, muted and placeholder text and every border get darker or lighter, and thin lines get thicker |
| `prefers-reduced-motion: reduce` | Slide distances become 0 and overlays stop growing; fades keep their timing                              |
| `forced-colors: active`          | Backgrounds, text, outlines, the focus ring and the accent use system colors                             |

## API

```js
import { buildTheme, formatCatalog, themeSchema, tokenCatalog } from "@design-bedrock/tokens";
```

| Export                                                                   | What it does                                                                                       |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `buildTheme(theme?, options?)`                                           | Builds a theme: `css`, `json`, `contrast` results, `warnings`, the parsed `theme` and its `tokens` |
| `parseTheme(value)`                                                      | Validates a theme object and throws a `TokenError` when it is invalid                              |
| `themeSchema(tokens?)`                                                   | The theme JSON Schema, generated from the tokens                                                   |
| `tokenCatalog(json)`, `formatCatalog(entries, options?)`                 | Every token with its variable, type, values and description, as data or as aligned text            |
| `stringifyJson(value)`                                                   | JSON safe to put inside HTML                                                                       |
| `parseHex`, `toHex`, `contrastRatio`, `rgbToOklch`, `oklchToSrgbInGamut` | Color helpers                                                                                      |
| `COLOR_ROLES`, `MODES`, `CONTRAST_RULES`, `DEFAULT_THEME`, `TokenError`  | Constants and the error class                                                                      |
| `COMPONENT_CONTRAST_RULES`                                               | The color pairs the component specs add to every build's contrast checks                           |

`@design-bedrock/tokens/internal` exports every module, for tools that need the lower-level steps. It may change in any version.

## Links

`@design-bedrock/link` puts a whole theme in a URL fragment, which browsers never send to the server. People and agents pass themes back and forth with it, without accounts or a backend.

```sh
npm install @design-bedrock/link
npx bedrock-link encode acme.theme.json --base https://example.com/studio/
npx bedrock-link decode "https://example.com/studio/#t=1.z.eJyr…" --out acme.theme.json
```

```js
import { decodeLink, encodeLink, linkUrl } from "@design-bedrock/link";

const url = linkUrl("https://example.com/studio/", await encodeLink({ theme }));
const { theme: received } = await decodeLink(url); // untrusted: validate it with parseTheme
```

A link looks like `#t=1.z.eJyr…`: the format (`1`), the codec and the data in base64url without padding. Codec `z` is zlib deflate (RFC 1950), whose checksum rejects a link that was cut or mistyped; codec `b` is the JSON without compression, for tools that cannot compress. The JSON is `{"theme": {…}}` and nothing else ([`link.v1.schema.json`](packages/link/schema/link.v1.schema.json)). Other fragment parameters, separated by `&`, are ignored. To write a link in another language, compress the JSON with zlib (`zlib.compress` in Python, `zlib.deflateSync` in Node) and encode it in base64url; never type the data by hand.

`decodeLink` reads a whole URL, a fragment or the bare parameter. It checks the structure, not the theme, and stops at the first limit with a `LinkError` whose `code` is stable:

| Code            | When                                                         |
| --------------- | ------------------------------------------------------------ |
| `too-long`      | The `t=` parameter passes 16,384 characters                  |
| `malformed`     | It is not `t=<format>.<codec>.<data>`                        |
| `newer-format`  | The format is newer than the reader                          |
| `unknown-codec` | The codec is not `z` or `b`                                  |
| `bad-base64`    | The data is not base64url or has an impossible length        |
| `corrupt`       | The zlib data is cut, padded or fails its checksum           |
| `too-big`       | The JSON passes 256 KiB, counted while it inflates           |
| `not-utf8`      | The text is not valid UTF-8                                  |
| `too-deep`      | The JSON nests deeper than 64 levels, checked before parsing |
| `not-json`      | The content is not JSON                                      |
| `bad-envelope`  | It is not an object with a `theme` object and nothing else   |

`encodeLink` refuses to write a link that `decodeLink` would refuse. Every published format stays readable.

## Lint

`@design-bedrock/lint` keeps a project, and an AI agent, inside the design system. Its rules come from the component specs and the tokens, so a new component is checked as soon as its spec exists: unknown classes, parts, options, values and `--bd-*` variables (with the closest name), private and primitive variables, semantic colors set by hand, `!important` against components, `role="button"` on a div, deprecated options, and the rules each spec declares, such as a name for icon-only buttons.

```sh
npx bedrock-lint index.html src/app.css src/App.tsx screens/home.json
```

It reads HTML, CSS, JSX and TSX, and screen documents, and exits with 1 when it finds an error. The rules, the API and how to run it in CI or before each commit are in [its README](packages/lint/README.md). AI agents start at [docs/agents.md](docs/agents.md).

## Development

```sh
pnpm install
pnpm check                      # lint, typecheck, tests and the strict build
pnpm test
pnpm build
pnpm -C packages/tokens schema  # regenerate the theme schema and the component registry after changing tokens or specs
pnpm -C apps/studio dev         # run the Studio locally
pnpm -C apps/studio e2e         # build the Studio and drive it in Chromium, desktop and phone
node scripts/release.ts 0.2.0   # bump the version, date the CHANGELOGs, commit and tag (--dry-run to preview)
```

```
packages/tokens/
  src/tokens/   source tokens (DTCG)
  src/themes/   the built-in theme
  src/          palettes, themes, CSS and JSON writers, contrast checks, schema, CLI
  schema/       theme JSON Schema (generated)
  scripts/      schema and component registry generators
  test/
packages/link/
  src/          link format and the bedrock-link CLI
  schema/       link JSON Schema
  test/
packages/lint/
  src/          rules from the specs and tokens, scanners and the bedrock-lint CLI
  test/
apps/studio/
  src/          the theme editor (React)
  src/preview/  the sandboxed preview and its messages
  src/state/    theme document, history, link and saved state
  test/
```

## Credits

- Token format: [Design Tokens Community Group](https://www.designtokens.org/) (W3C).
- Color math: the [OKLab color space](https://bottosson.github.io/posts/oklab/) by Björn Ottosson.

The packages have no runtime dependencies.

## License

[Apache License 2.0](LICENSE). When you redistribute design-bedrock or a work based on it, keep the [NOTICE](NOTICE) file with it. If you use it in a product or a project, a mention with a link to this repository is much appreciated: it helps other people find it.
