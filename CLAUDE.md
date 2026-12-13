# design-bedrock

A sober, adjustable design system. pnpm workspace:

- `packages/tokens` (`@design-bedrock/tokens`): DTCG source tokens, themes, palette generation, CSS and JSON output, contrast checks and a CLI.
- `packages/link` (`@design-bedrock/link`): the `#t=` link format that carries a theme in a URL fragment, and the `bedrock-link` CLI.
- `packages/specs` (`@design-bedrock/specs`): one spec per component as plain data (`src/components/<name>.spec.ts`), the screen document format (`parseDocument`) and `dist/manifest.json`.
- `packages/css` (`@design-bedrock/css`): one hand-written stylesheet per component (`src/<name>.css`), `base.css`, `utilities.css`, and `all.css` built from them.
- `packages/core` (`@design-bedrock/core`): framework-free. Each component's DOM as data (`render<Name>()` returns a `VNode`) and the logic every adapter shares.
- `packages/vanilla` (`@design-bedrock/vanilla`): `toHtml`, `toDom`, screen documents (`RENDERERS`, `mountDocument`) and delegated behavior (`start()`); custom elements `<bd-*>` (light DOM) where a component needs behavior.
- `packages/react` (`@design-bedrock/react`): React 19 components that render the core's `VNode` through `toReact`, and `<Render>` for documents (`COMPONENTS`).
- `packages/lint` (`@design-bedrock/lint`): `lintHtml`, `lintCss`, `lintJsx`, `lintDocument` and the `bedrock-lint` CLI. Rules come from the specs and the tokens, never per component; the rules a spec declares in `lint` are checked in `src/spec-rules.ts` or listed in `NOT_CHECKABLE` with a reason (a test requires one or the other). A new `data-bd-*` attribute written outside a spec option or state, a utility class or a scope variable goes into the tables of `src/knowledge.ts` (tests compare them with the packages).
- `packages/angular` (`@design-bedrock/angular`): standalone Angular 22 directives and components on native/host elements (`button[bdButton]`, `svg[bdIcon]`, `div[bdField]`, `bd-tabs[bdTabs]`, `bd-dialog[bdDialog]`, …) with signal inputs/models for all 33 components, whose attributes and trees come from the core, and `[bdRender]` for documents (vanilla's `mountDocument` and `start(element)`, browser only).

`apps/studio` is the Studio, a private Vite + React theme editor that uses the packages from source.

## Commands

- `pnpm check`: Biome, typecheck, Vitest and the strict build. It must pass before every commit.
- `pnpm test`, `pnpm build`, `pnpm format` (Biome with fixes).
- `node scripts/release.ts X.Y.Z [--dry-run]` dates the Unreleased sections, sets the version in every package and creates the release commit and tag; it never pushes. Publishing to npm is a separate step: `pnpm -C packages/<name> publish` from a logged-in machine.
- Node 24 runs the `.ts` sources directly; `pnpm build` compiles `dist/` with `tsc`, inlines the JSON imports (`scripts/inline-json.ts`, since import attributes are only Newly available in browsers) and then builds the default theme with `--strict`.
- `packages/angular` alone uses the Angular compiler, which needs the TypeScript JS API: its own TypeScript 6 devDependency, `ngc` for `typecheck` (templates too) and `build` (partial compilation, the published form), and `test/compile.ts`, a Vite plugin in `vitest.config.ts` that compiles its `src` the same way for the tests.
- `pnpm -C packages/tokens schema` regenerates `schema/theme.v1.schema.json` from the tokens; run it after changing any token (a test fails when the file is stale). Snapshots: `pnpm exec vitest run -u packages/tokens/test/api.test.ts`.

## Code

- TypeScript 7 with `erasableSyntaxOnly`: no enums, namespaces or parameter properties. Import local files with their `.ts` extension and JSON with `with { type: "json" }`.
- `buildTheme` and everything it calls stay pure, with no file system or Node APIs, so they run in the browser. Only `src/cli.ts` touches the disk.
- Invalid themes and tokens throw `TokenError(path, message)`; the message names the path and says how to fix it in plain words.
- Published packages have no runtime dependencies.
- Comments only for what the code cannot say.
- `src/index.ts` is the stable public API (`test/api.test.ts` snapshots it); everything else is reachable through `src/internal.ts` (`./internal`), which may change. Add to `index.ts` only on purpose.
- `buildTheme` runs on every change in the Studio: keep it near 10 ms warm. No `localeCompare` with options in a sort (it builds a collator per call); share one `Intl.Collator`.
- Tests live in `packages/*/test/*.test.ts`.

## Tokens

- Source tokens are `packages/tokens/src/tokens/*.tokens.json` in DTCG 2025.10: colors are `{ "colorSpace": "srgb", "components": [r, g, b], "hex" }` objects, dimensions `{ "value", "unit": "px" | "rem" }`, durations `{ "value", "unit": "ms" | "s" }`.
- Names use letters, digits, `-` and `_`. A token's CSS variable is `--bd-` plus its path with dots turned into dashes.
- Shared tokens are equal in both modes. Only color tokens may change per mode, in `color.light.tokens.json` and `color.dark.tokens.json`, which hold the same paths.
- Palettes come from seed colors (`src/palette.ts`). Steps are matched in WCAG luminance, so a step has the same contrast for any hue; keep it that way.
- Every color pair used for text, or to find a control, belongs in `CONTRAST_RULES` (`src/contrast.ts`). Any seed color must pass them all (`test/build.test.ts`). Every semantic token has a `$description` with where it is used and the contrast it guarantees, the same in both mode files.
- In light mode hover and pressed states go darker; in dark mode they go lighter. Text on solids, and on the indicator, is picked automatically in `src/theme.ts`.
- Preferences live in the tokens: `$extensions["dev.design-bedrock"]` with `contrastMore`, `reducedMotion` and `forcedColors`, written as `@media` blocks inside the layer. Reduced motion zeroes distances and scales, never durations.
- Output goes in `@layer bedrock.tokens`, after the statement that orders `bedrock.tokens, bedrock.base, bedrock.components, bedrock.utilities`. Modes use `light-dark()` with `color-scheme`, and `[data-bd-mode]` forces one.

## Components

- The recipe, in order: spec → CSS → core → vanilla → react, each in its package under the component's name, and the component added to `SPECS` (specs `index.ts`), `RENDERERS` (vanilla) and `COMPONENTS` (react).
- One DOM contract. The core's `render<Name>(options, children, extra)` returns the `VNode` every adapter renders; adapters never write their own markup. `test/react.test.ts` renders every spec example in React and in vanilla and requires the same HTML.
- Names: root class `.bd-<name>`, parts `.bd-<name>__<part>`, options `data-bd-<option>` (booleans present as `""`), semantic states in ARIA or native attributes and pseudo-classes, `data-bd-*` only for states with neither. An option at its default writes nothing.
- CSS: every file starts with the layer order statement and puts its rules in `@layer bedrock.components`; `:hover` only inside `@media (hover: hover)`; no `!important`; logical properties only; keyframes prefixed `bd-`. Each root resolves private `--_bd-*` variables from its component token (`--bd-<name>-<token>`, never declared by default) falling back to a semantic token; the rest of the file reads only privates and global tokens. Sizes come from `--bd-control-*`, which `[data-bd-size]` scopes redeclare. Durations are multiplied by `--bd-motion-scale`. Every control has a border (transparent if need be) for forced colors, and a forced-colors block. `test/conformance.test.ts` checks the CSS against the spec.
- Passthrough lists live in the core as constants equal to the spec's (a test checks it), so the specs' text never reaches a project's bundle.
- Behavior that only JavaScript can give is in the core (pure helpers) and wired by each adapter: React with props and effects, vanilla with delegated listeners or a `<bd-*>` element. Native elements first (`<button>`, `<dialog>`, `popover`, `<input>`); a Newly available platform feature gets a fallback.
- Vanilla behavior is installed by `start()` as delegated listeners on the document, once per document, reading state from the core's HTML so it also reaches mounted screen documents; nothing touches the DOM at import. A custom element only when delegation cannot do it: light DOM, defined inside `start()` and guarded with `customElements.get`.
- Inside the Studio chrome and in components, never call `scrollIntoView` (it scrolls every ancestor, the page included); scroll the one container with `scrollTo`.
- Tests per component: spec (automatic), CSS conformance (automatic), DOM parity (automatic), core unit tests, and behavior tests in jsdom for vanilla and React (`// @vitest-environment jsdom`).
- angular: `src/<name>.ts`, a directive on the native element (`button[bdButton]`), or a component on it when it draws children (`svg[bdIcon]`). One `input()` per option (`model()` for two-way values such as `pressed`, `output()` for events), passed to the core through `options<NameOptions>({...})`, which requires every option; `hostElement([...])` removes the selector attribute and those of inputs that are not HTML attributes; the root class is a static `host` class and every other attribute the core writes is an `[attr.x]` host binding. DOM effects go in `afterNextRender` or `afterRenderEffect`, so never on the server. Export it, and add it to `ADAPTERS` in `test/angular.test.ts`, whose DOM parity test writes each spec example as a template.

## Security

- Theme files are untrusted input: they can come from a shared link. Validate every value against its type.
- Font family names are the only free text that reaches the CSS: always quoted (CSS-wide keywords too), with `"`, `\`, `<`, `>`, `{`, `}`, `;` and control characters escaped. The theme name reaches the CSS only in the header comment, filtered through an allow-list of letters, digits, spaces and `._,()'&+-`. The `selector` option is an allow-list (letters, digits, spaces and `_.#:*>+~,=^$|()[]-`, brackets balanced, 1 to 200 characters) and is wrapped in `:where()`. Never write unvalidated text into CSS, HTML or a selector.
- Text from a theme reaches error messages only through `quoted()` (JSON-escaped, control and bidi characters as `\uXXXX`), and the CLI escapes control characters before printing. Messages are plain text: a page must show them with `textContent`, never as HTML.
- Links are untrusted input too. `decodeLink` checks length, base64url, the zlib checksum, size while inflating, UTF-8, nesting before `JSON.parse` and the envelope keys, in that order, and `encodeLink` refuses what `decodeLink` would refuse. It never validates the theme: callers pass it to `parseTheme`. Error codes are a public contract, and every published link format stays readable (the museum fixtures in `packages/link/test` never change).
- Never write control or bidi characters as `\u` escapes inside a regular expression character class: editing tools have saved them as the invisible characters themselves, and Biome turns a `new RegExp` string back into a literal. Check code points in a function (`escapeUnsafe` in `packages/link/src/text.ts`).
- Names, descriptions, aliases, numbers, nesting and the tokens in one tree have hard limits (`src/dtcg.ts`), and the CLI reads at most 256 KiB of theme; keep new input under a limit too.
- The schema and `buildTheme` must accept and reject the same themes (`test/schema.test.ts`), except the rules that test lists as the builder's alone (loops, `hex` matching `components`, an opaque canvas).

- Screen documents are untrusted too (a link or an agent can write them). `parseDocument` checks keys, components, option types and enums, passthrough attributes, ids, URL schemes (http, https, mailto, relative), text without control or bidi characters, children allowed by the spec, at most 2,000 nodes and 32 levels. `toHtml` and `toDom` refuse elements outside their allow-list and `on*`, `style` and `srcdoc` attributes, and always write text as text.

## Studio

- `pnpm -C apps/studio dev` runs it; `build` writes `apps/studio/dist` with relative paths, for GitHub Pages.
- `pnpm -C apps/studio e2e` runs the Playwright suite against the built site, on desktop and phone. It is not part of `pnpm check`; CI runs it as its own job. New Studio features add their flows in `apps/studio/e2e/`, found by roles and accessible names, with no fixed sleeps.
- The preview renders the components from `SPECS` (`src/preview/gallery.ts`, `view.ts`) with vanilla `toDom(renderTree(…))`, never `innerHTML`, so a new spec appears with no Studio change. Its CSS is a preview-only copy of `packages/css/src` (`plugins/preview-css.ts`) where `[data-bd-preview-state~="hover|active|focus"]` forces a state and `[data-pv-reduced]` turns on the reduced-motion rules; the published CSS never changes. Component, example, state and variant words live in `src/i18n/components.ts`, in both languages (`test/gallery.test.ts`).
- The Studio edits the theme JSON document itself (`src/state/theme-doc.ts`), never the parsed theme; every operation returns a new document. A control whose value is the default removes the tokens it writes. Every control at either end must still pass every contrast rule (`test/theme-doc.test.ts`).
- The preview is `preview.html` in an iframe with `sandbox="allow-scripts"` in the build, so it has an opaque origin. Only plain data crosses, through `postMessage`, and both sides check it on arrival (`src/preview/protocol.ts`); the preview builds the theme itself. Never send CSS, HTML or functions to it, and never add `allow-same-origin`.
- The build adds a Content Security Policy in a `<meta>` tag (`vite.config.ts`): no inline scripts or styles, no network, no fonts. Styles change through `adoptedStyleSheets` and the CSSOM, never `<style>` text or `innerHTML`.
- The Studio refuses to run inside a frame, since Pages cannot send `frame-ancestors`.
- Every edit is saved in the browser at once, and the tab keeps its own copy with the address it was made at in `sessionStorage` (`location.ts` `linkWins`): on load a `#t=` link wins over the saved copy unless this tab saved its copy at that same address, so a reload keeps an edit and the same link opened in a new tab opens the link.
- Every text the user sees comes from the typed dictionaries in `src/i18n` (English and Spanish, same keys). Token names in words come from `src/i18n/names.ts`: a new token needs its words in both dictionaries (`test/names.test.ts`).
- The Tokens and Contrast views read the build, through the pure helpers in `src/state/inventory.ts`. A hand edit is validated with `parseTheme` before it reaches the store. Contrast ratios are shown cut to one decimal, never rounded up.
- A control reports `isCustom` when its tokens were edited by hand; its slider then shows Custom, and moving it rewrites them.
- A contrast fix (`src/state/fixes.ts`) is offered only after the real `buildTheme` shows that the pair passes and no other pair starts failing. Marks in the preview come from its own table (`src/preview/marks.ts`), written against the real component classes: the Studio sends two color token paths, never a selector. Every entry must find an element of the gallery (`test/marks.test.ts`).
- Export (`src/state/export.ts`) writes the theme file with `$schema` rewritten to the published schema and a slugged file name; only that slug from the theme reaches the code snippets. Downloads are made in the browser with a Blob, never uploaded.

## Web platform

- Use features that are Baseline Widely available. A Newly available feature needs a fallback.
- Meet WCAG 2.2 AA, with default text at 7:1.

## Repository

- English for code, comments, commits and docs. README and CHANGELOG also exist in Spanish (`*.es.md`) with the same content.
- Conventional Commits, with a body that lists every change. A user-visible change adds its line under Unreleased and Sin publicar in both CHANGELOGs in the same commit.
- Apache-2.0: keep `LICENSE` and `NOTICE`, and a copy of both in every published package, since npm packs only the package folder.
