English | [Español](CHANGELOG.es.md)

# Changelog

All notable changes to design-bedrock are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

Changes waiting for the next version sit under **Unreleased** at the top (this section only exists while there are some); `scripts/release.ts` turns it into the new version.

## [Unreleased]

### Added

- `@design-bedrock/link`: share a theme in a URL fragment (`#t=1.z.…`) with zlib and its checksum, or plain JSON, with limits on length, size and nesting and stable error codes, a `link.v1.schema.json` schema and the `bedrock-link` CLI to encode and decode links.
- Studio (`apps/studio`): a theme editor with seed colors and their palettes, page background, shape, spacing, type and motion controls, a live preview of buttons and text fields in light, dark or both modes, undo and redo, English and Spanish, and a link that carries the theme. The preview runs in a sandboxed frame under a strict Content Security Policy.
- Studio: a Tokens view that lists every token by group with its name in words and its CSS variable, marks and resets changed ones, edits sizes and durations in px or ms, and picks the palette step of each color in light and dark with the contrast of every step; a Contrast view with all 161 pairs in both modes, ratios cut to one decimal and a filter for the pairs that fall short; search in both views; and sliders that show Custom once their tokens were edited by hand.
- Studio: one-click contrast fixes that move a color to the nearest palette step that passes without breaking another pair, checked with the real build and offered once when it fixes several pairs, and a Show button that marks the elements a failing pair affects in the preview, in the mode where it fails.
- Studio: an Export dialog with the theme file (with the published `$schema` and a file name made from the theme name), `tokens.css`, the command and CSS to use them, and a link that can carry the current view, each with Copy and Download; its footer says whether the strict contrast build passes. Share and Export in the top bar, and the E and L keys.
- Studio: online at https://designbedrock.alenj.dev/. Preview rows wider than their pane fade on the side where more is hidden and scroll sideways with the mouse wheel.
- `@design-bedrock/tokens`: `control.height`, `control.padding-x`, `control.gap`, `control.font-size` and `control.icon-size`, the measures of controls at the current size, which point at `control.md` by default, so components read one variable for every size.
- `@design-bedrock/tokens`: themes set component tokens under `components`, component colors per mode under `modes.light.components` and `modes.dark.components`, and new defaults for component options under `behavior`, all checked against the component specs (through a small registry generated from `@design-bedrock/specs`, so builds never load the specs). Each token set is written as `--bd-<component>-<token>` on the component's own elements, so aliases follow `data-bd-size` scopes, and listed under `components` in `tokens.json`; `behavior` goes to `tokens.json` only. The theme schema describes both sections, generated from the specs.
- `@design-bedrock/specs`: a spec's `contrast` lists the color pairs of its tokens, and every theme build checks them with the theme's values or the fallbacks (`COMPONENT_CONTRAST_RULES`), so `--strict` fails on them too. Button checks its pressed text on its pressed fill at 4.5:1.
- Components: `@design-bedrock/specs` (each component described as data, and screen documents validated with `parseDocument`), `@design-bedrock/css` (stylesheets in cascade layers, `data-bd-size` and `data-bd-motion` scopes), `@design-bedrock/core` (the DOM of each component as data), `@design-bedrock/vanilla` (HTML and DOM writers, documents and delegated behavior) and `@design-bedrock/react`. The first components are Button (solid, soft, outline and ghost in neutral, accent and danger; three sizes; loading, toggle, link and focusable disabled) and Icon (25 line icons).
- Field: a labelled text input or text area with a description, an error with an icon that appears when leaving a changed field and leaves as soon as it is fixed (or while typing, or on submit), an optional or required mark, a character counter by graphemes from 80% of a soft limit, prefix, suffix and start icon, Clear and Show password buttons, read-only and disabled states, three sizes as tall as buttons and 16 px text on touch screens; its behavior in `@design-bedrock/vanilla` from `start()`, screen documents included, and `<Field>` in React, controlled or not.
- Checkbox: a native checkbox in its label, with a drawn check, an indeterminate dash (`indeterminate`, set as the DOM property by both adapters), description, error, required, disabled and three sizes; `checked`/`defaultChecked`/`onCheckedChange` in React.
- Radio group and Radio: a native fieldset with its legend whose radios share one name, so the arrow keys and forms work natively; vertical or horizontal, description, error, required, disabled and three sizes; `value`/`defaultValue`/`onValueChange` in React.
- Switch: a native checkbox with `role="switch"` drawn as a track and a thumb that shows a check when on, so the state does not rest on color alone; the thumb slides, and jumps when the reader asks for less motion.
- Select: a native select in the box of a field with a chevron, its label above, description and error, required, disabled, full width and three sizes, and Option (with placeholder, disabled and selected); `value`/`defaultValue`/`onValueChange` in React.
- Components: Badge (neutral, accent, danger, warning and success; soft, solid and outline; two sizes), Alert (five tones with their icons, a title, `live` as role=status or role=alert, and a close button that fires `bd-dismiss` or `onDismiss`), Spinner (a status region with a hidden label), Progress (a labelled native `<progress>` with its value in words, an indeterminate stripe, and accent, success and danger fills), Avatar (a photo, or initials taken from the name in whole graphemes, also when the photo fails to load), Kbd (keys and shortcuts) and Skeleton (lines, circles and blocks). Their animations stop with reduced motion and inside `data-bd-motion="none"`. New contrast rules check default text (7:1) and the focus ring (3:1) on the soft fill of every role, and success and danger progress fills on the `bg.subtle` track (3:1).
<<<<<<< HEAD
- `@design-bedrock/lint`: `lintHtml`, `lintCss`, `lintJsx` and `lintDocument`, rules read from the component specs and the tokens (unknown classes, parts, options, values and variables with the closest name, private and primitive variables, semantic colors set by hand outside a theme, `!important` against components, `role="button"` on a div, deprecated options) plus the rules each spec declares (a name for icon-only buttons, href for link buttons, one main action per view, a placeholder that is not the label, a message for invalid fields, unique labels, names for checkboxes, switches and radios, radios in a group and options in a select, two to seven radios, one selected option, the placeholder first, a label on progress bars, short badges, no assertive alert on load), and the `bedrock-lint` CLI with text or JSON output. Specs can mark options and values as deprecated; the Icon and Field specs declare the `data-bd-flip` and `data-bd-action` states and the `error-text` part their DOM already had; radio.css loses a rule for a `.bd-radio__error` part that does not exist; and `docs/agents.md` explains how AI agents use design-bedrock.
- `@design-bedrock/lint`: `variable/component-contrast`, a warning when CSS, a `<style>` element, a `style` attribute or a JSX style object sets by hand, outside `@layer bedrock.tokens`, a component token that takes part in a spec's `contrast` pair (such as `--bd-button-pressed-fg`), since that skips the pair's contrast check; it points to the theme's `components` section and `--strict`. The pairs are read from the specs.
- Navigation components: Tabs with Tab panel (WAI-ARIA tabs with arrows, Home and End, right-to-left, roving tabindex, automatic or manual activation, horizontal or vertical, a 2 px indicator kept apart from the focus ring, a list that scrolls with the wheel too, fades on the edges that hide tabs and brings a focused tab fully into view; `<bd-tabs>` in vanilla, defined by `defineElements()` or `start()`, with a cancelable `bd-change` event, and controlled or uncontrolled `Tabs` in React), Link (underline always or on hover, external links with `rel="noopener noreferrer"`, an icon and a translatable hidden note) and Breadcrumbs (a named `nav` with an ordered list, chevrons drawn in CSS that flip in right-to-left text, and the last item marked as the current page).
- Structure and layout components for screen documents: Card (a flat bordered surface with an optional title and footer), Divider (horizontal or vertical), Stack (column or row with gaps from the space scale, alignment, wrapping, and landmark elements or a form with a checked action), Grid (as many columns as fit at a minimum width, or up to 1 to 12, dropping to one on a phone), Heading (h1 to h6 with a separate size) and Text (size, tone, weight and element); the size of heading and text never changes the controls inside them. Documents now refuse number options that are not a multiple of their step.
- Components: Dialog (`<dialog>` with a titled header, body, footer and close button; modal or not; alert dialogs; Escape and outside-click closing; three widths; scroll lock, focus return to the opener, and a fade and scale that follow the motion tokens).
- Components: Popover (a button that opens a `popover="auto"` panel in 12 placements, anchored to it, that closes on Escape or an outside press).
- Components: Menu, MenuItem and MenuSeparator (the menu button pattern, with arrow keys, Home and End, typeahead, Escape back to the button, disabled, link, danger, checkbox and radio items, and a `bd-select` event).
- Components: Tooltip (a `role="tooltip"` description of its trigger that opens after a 500 ms hover delay, themeable, or at once on keyboard focus, stays open while hovered, and closes on Escape).
- `@design-bedrock/vanilla`: the `<bd-dialog>`, `<bd-popover>`, `<bd-menu>` and `<bd-tooltip>` elements in light DOM, defined by `start()` or `defineElements()`, with a `bd-open-change` event. Fallbacks for browsers without the Popover API, invoker commands, CSS anchor positioning or `closedby`, each to be removed once the feature is widely available.
=======
- `@design-bedrock/angular`: the Angular adapter, for Angular 22 and later. `bdButton` is a standalone directive on a native `<button>` or `<a>` with signal inputs for every option, a two-way `pressed`, the loading announcement and clicks ignored while inert; `bdIcon` draws an icon inside an `<svg>`. The DOM is the same as in vanilla and React, also when rendered on the server.
>>>>>>> dafbc34 (feat(angular): add the Angular adapter with Button and Icon)

### Changed

- The theme schema moves to https://designbedrock.alenj.dev/schemas/theme.v1.schema.json, the schema's `$id`. The link schema moves the same way, to https://designbedrock.alenj.dev/schemas/link.v1.schema.json. The old github.io address redirects to it.

### Fixed

- Studio: on a phone, where the Light, Dark and Both buttons show only their icons, screen readers still read their names.
- `@design-bedrock/css`: in forced colors, a solid accent Button shows its text again, and a disabled Button no longer keeps the highlight color behind its gray text.
- Studio: the preview no longer stays blank after changing between Light, Dark and Both while the Tokens or Contrast view is open.
- Studio: in the Export dialog, the link is drawn like the code blocks of the other tabs.
- Studio: a slider follows the whole drag; text selected nearby no longer turns the drag into a not-allowed text drag that stopped it after one step.
- Studio: choosing a section in the theme panel scrolls only the panel; the section bar no longer leaves the screen.

## [0.1.0] - 2026-12-06

### Added

- `@design-bedrock/tokens`: design tokens in the DTCG 2025.10 format for palettes, spacing, radius, control sizes, layers, typography and motion, and semantic tokens for backgrounds, borders, text, controls, overlays and focus, each with a description of where it is used and the contrast it guarantees.
- Color roles accent, danger, warning, success and neutral, each with solid, hover and pressed fills, text on the fill, soft backgrounds with their states, text and border, plus an accent indicator with its hover and pressed states for checked and selected controls.
- Themes as one JSON file: seed colors for accent, danger, warning and success, plus overrides of shared tokens and of colors per light or dark mode.
- Palettes generated from each seed in OKLCH, with steps matched in luminance so they keep the same contrast for any hue. Dark yellows turn amber instead of olive, and soft steps stay visibly tinted.
- The exact seed color as the fill of solid controls whenever it has the contrast, with hover and pressed states built from it.
- `tokens.css` with `--bd-*` variables in the `bedrock.tokens` cascade layer, the order of the design-bedrock layers declared first, light and dark mode through `light-dark()`, and `data-bd-mode` to force a mode.
- Values for `prefers-contrast: more`, `prefers-reduced-motion: reduce` and `forced-colors: active`, set per token in `$extensions["dev.design-bedrock"]`.
- `tokens.json` with the final value, the alias and the description of every token in each mode.
- Contrast checks for 149 color pairs in both modes, including controls inside rows that light up on hover or selection, and text on solid colors and on the indicator that picks white or the darkest step of its role.
- Warnings when a semantic seed color reads as gray or two seed colors look alike.
- A theme JSON Schema, `theme.v1.schema.json`, generated from the tokens and served at https://alenj0x1.github.io/design-bedrock/schemas/theme.v1.schema.json, so editors complete every token path, type and alias.
- A token for the smallest text of fields on touch screens, so Safari on iOS does not zoom the page when a field gets focus.
- Size limits for untrusted themes: 256 KiB per theme file in the CLI and 2,000 tokens and groups per token tree.
- Modules that load in browsers without JSON import attributes: the published code carries its token data inline.
- Error messages that name the token and say what to write: the closest token name, the color object for a hex value, an alias with braces, a font list instead of a comma-separated name.
- `bedrock-tokens` CLI: builds a theme, scopes it to a selector with `--selector`, fails without writing with `--strict` when a pair falls short of its contrast, and lists tokens with `--list`.
- Public API with `buildTheme`, `parseTheme`, `themeSchema`, the token catalog and color helpers, and every module under `@design-bedrock/tokens/internal`.

[0.1.0]: https://github.com/alenj0x1/design-bedrock/releases/tag/v0.1.0
