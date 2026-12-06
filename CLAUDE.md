# design-bedrock

A sober, adjustable design system. pnpm workspace with two packages: `packages/tokens` (`@design-bedrock/tokens`): DTCG source tokens, themes, palette generation, CSS and JSON output, contrast checks and a CLI; and `packages/link` (`@design-bedrock/link`): the `#t=` link format that carries a theme in a URL fragment, and the `bedrock-link` CLI. `apps/studio` is the Studio, a private Vite + React theme editor that uses both packages from source.

## Commands

- `pnpm check`: Biome, typecheck, Vitest and the strict build. It must pass before every commit.
- `pnpm test`, `pnpm build`, `pnpm format` (Biome with fixes).
- `node scripts/release.ts X.Y.Z [--dry-run]` dates the Unreleased sections, sets the version in every package and creates the release commit and tag; it never pushes. Publishing to npm is a separate step: `pnpm -C packages/<name> publish` from a logged-in machine.
- Node 24 runs the `.ts` sources directly; `pnpm build` compiles `dist/` with `tsc`, inlines the JSON imports (`scripts/inline-json.ts`, since import attributes are only Newly available in browsers) and then builds the default theme with `--strict`.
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

## Security

- Theme files are untrusted input: they can come from a shared link. Validate every value against its type.
- Font family names are the only free text that reaches the CSS: always quoted (CSS-wide keywords too), with `"`, `\`, `<`, `>`, `{`, `}`, `;` and control characters escaped. The theme name reaches the CSS only in the header comment, filtered through an allow-list of letters, digits, spaces and `._,()'&+-`. The `selector` option is an allow-list (letters, digits, spaces and `_.#:*>+~,=^$|()[]-`, brackets balanced, 1 to 200 characters) and is wrapped in `:where()`. Never write unvalidated text into CSS, HTML or a selector.
- Text from a theme reaches error messages only through `quoted()` (JSON-escaped, control and bidi characters as `\uXXXX`), and the CLI escapes control characters before printing. Messages are plain text: a page must show them with `textContent`, never as HTML.
- Links are untrusted input too. `decodeLink` checks length, base64url, the zlib checksum, size while inflating, UTF-8, nesting before `JSON.parse` and the envelope keys, in that order, and `encodeLink` refuses what `decodeLink` would refuse. It never validates the theme: callers pass it to `parseTheme`. Error codes are a public contract, and every published link format stays readable (the museum fixtures in `packages/link/test` never change).
- Never write control or bidi characters as `\u` escapes inside a regular expression character class: editing tools have saved them as the invisible characters themselves, and Biome turns a `new RegExp` string back into a literal. Check code points in a function (`escapeUnsafe` in `packages/link/src/text.ts`).
- Names, descriptions, aliases, numbers, nesting and the tokens in one tree have hard limits (`src/dtcg.ts`), and the CLI reads at most 256 KiB of theme; keep new input under a limit too.
- The schema and `buildTheme` must accept and reject the same themes (`test/schema.test.ts`), except the rules that test lists as the builder's alone (loops, `hex` matching `components`, an opaque canvas).

## Studio

- `pnpm -C apps/studio dev` runs it; `build` writes `apps/studio/dist` with relative paths, for GitHub Pages.
- The Studio edits the theme JSON document itself (`src/state/theme-doc.ts`), never the parsed theme; every operation returns a new document. A control whose value is the default removes the tokens it writes. Every control at either end must still pass every contrast rule (`test/theme-doc.test.ts`).
- The preview is `preview.html` in an iframe with `sandbox="allow-scripts"` in the build, so it has an opaque origin. Only plain data crosses, through `postMessage`, and both sides check it on arrival (`src/preview/protocol.ts`); the preview builds the theme itself. Never send CSS, HTML or functions to it, and never add `allow-same-origin`.
- The build adds a Content Security Policy in a `<meta>` tag (`vite.config.ts`): no inline scripts or styles, no network, no fonts. Styles change through `adoptedStyleSheets` and the CSSOM, never `<style>` text or `innerHTML`.
- The Studio refuses to run inside a frame, since Pages cannot send `frame-ancestors`.
- Every text the user sees comes from the typed dictionaries in `src/i18n` (English and Spanish, same keys). Token names in words come from `src/i18n/names.ts`: a new token needs its words in both dictionaries (`test/names.test.ts`).
- The Tokens and Contrast views read the build, through the pure helpers in `src/state/inventory.ts`. A hand edit is validated with `parseTheme` before it reaches the store. Contrast ratios are shown cut to one decimal, never rounded up.
- A control reports `isCustom` when its tokens were edited by hand; its slider then shows Custom, and moving it rewrites them.
- A contrast fix (`src/state/fixes.ts`) is offered only after the real `buildTheme` shows that the pair passes and no other pair starts failing. Marks in the preview come from its own table (`src/preview/marks.ts`): the Studio sends two color token paths, never a selector.
- Export (`src/state/export.ts`) writes the theme file with `$schema` rewritten to the published schema and a slugged file name; only that slug from the theme reaches the code snippets. Downloads are made in the browser with a Blob, never uploaded.

## Web platform

- Use features that are Baseline Widely available. A Newly available feature needs a fallback.
- Meet WCAG 2.2 AA, with default text at 7:1.

## Repository

- English for code, comments, commits and docs. README and CHANGELOG also exist in Spanish (`*.es.md`) with the same content.
- Conventional Commits, with a body that lists every change. A user-visible change adds its line under Unreleased and Sin publicar in both CHANGELOGs in the same commit.
- Apache-2.0: keep `LICENSE` and `NOTICE`, and a copy of both in every published package, since npm packs only the package folder.
