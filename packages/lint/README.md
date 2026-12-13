# @design-bedrock/lint

Lint rules that keep a project, and the AI agents that write it, inside [design-bedrock](https://github.com/alenj0x1/design-bedrock). The rules are read from the component specs (`@design-bedrock/specs`) and the tokens (`@design-bedrock/tokens`), so a new component, option, part or token is checked as soon as it exists, with no change here. No ESLint or Stylelint: it has no third-party dependencies.

```sh
npm install --save-dev @design-bedrock/lint
npx bedrock-lint index.html src/app.css src/App.tsx screens/home.json
```

```
src/App.tsx:12:22  error  "primary" is not a value of Button variant (solid, soft, outline or ghost).  (option/unknown-value)
src/app.css:3:14  error  "--bd-color-txt-default" is not a design-bedrock token, so it is empty without a word. Did you mean "--bd-color-text-default"?  (variable/unknown)
2 errors, 0 warnings in 4 files
```

## CLI

`bedrock-lint <files...> [--format text|json]` picks the checks by extension: `.html` and `.htm`, `.css`, `.jsx` and `.tsx`, and `.json` for screen documents (objects with `"version": 1` and `root`; other JSON files are skipped). It reads at most 1 MiB per file and escapes control and bidi characters before printing. It exits with 0 when there is no error (warnings allowed), 1 when there is one or a file cannot be read, and 2 for a usage error. `--format json` prints `{ errors, warnings, files: [{ file, findings }] }`.

## API

```js
import { lintCss, lintDocument, lintHtml, lintJsx } from "@design-bedrock/lint";

lintHtml('<button class="bd-button" data-bd-tone="primary">Save</button>');
// [{ rule: "option/unknown-value", level: "error", line: 1, column: 41,
//    message: '"primary" is not a value of data-bd-tone (neutral, accent or danger).' }]

lintDocument(text); // a screen document as JSON text (or an object, then line and column are 0)
```

Each function takes the source and returns findings `{ rule, level, message, line, column, path? }`, sorted by position. Lines and columns start at 1; columns count UTF-16 code units. `path` names the node of a screen document, such as `root.children[1].props.variant`. Rule ids are stable. Messages are plain text: show them with `textContent`, never as HTML; text from the source reaches them only quoted, with control and bidi characters escaped. A source over 1 MiB gives one `lint/too-large` finding, and a file stops at 500 findings. The functions run in a browser too; only the CLI touches the disk.

`{ specs }` as the second argument checks against other specs than the published ones, such as a component that is still being written.

## Rules

| Rule                          | Level   | What it finds                                                                                                                                                                                                                                                                               |
| ----------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `class/unknown`               | error   | A `bd-` class that is no component or utility, with the closest name. A BEM modifier such as `bd-button--solid` is pointed at its attribute, `data-bd-variant="solid"`                                                                                                                      |
| `class/unknown-part`          | error   | `.bd-<component>__<part>` whose part is not in the spec's anatomy (parts drawn as pseudo-elements have no class)                                                                                                                                                                            |
| `option/unknown`              | error   | A `data-bd-*` attribute that is no option or state of the component it is on, nor a scope; or a component option on an element without the component's class                                                                                                                                |
| `option/unknown-value`        | error   | An option value the spec does not list: a `data-bd-*` attribute, a selector such as `[data-bd-tone=info]`, or a prop of a `@design-bedrock/react` component                                                                                                                                 |
| `option/boolean-value`        | error   | `data-bd-loading="false"`, or `{false}` in JSX: a boolean attribute is on whenever it is present                                                                                                                                                                                            |
| `option/deprecated`           | warning | An option the spec marks `deprecated`                                                                                                                                                                                                                                                       |
| `option/deprecated-value`     | warning | A value the spec lists in `deprecatedValues`                                                                                                                                                                                                                                                |
| `component/deprecated`        | warning | A component whose spec status is `deprecated`                                                                                                                                                                                                                                               |
| `variable/unknown`            | error   | A `--bd-*` variable, read or set, that is no global token, component token or scope variable. A typo falls back without a word                                                                                                                                                              |
| `variable/private`            | error   | A private `--_bd-*` variable set outside the `bedrock.*` cascade layers                                                                                                                                                                                                                     |
| `variable/private-read`       | warning | A private `--_bd-*` variable read outside the `bedrock.*` layers                                                                                                                                                                                                                            |
| `variable/primitive`          | warning | A primitive token set outside `@layer bedrock.tokens`: the semantic tokens computed from it do not change. Build a theme instead, with `--selector` for part of a page                                                                                                                      |
| `variable/semantic-color`     | warning | A semantic color token (`--bd-color-*`) set outside `@layer bedrock.tokens`: the value skips the contrast checks a theme build runs. Set it in a theme file and build it with `--strict`                                                                                                    |
| `variable/component-contrast` | warning | A component token that takes part in a spec's `contrast` pair, such as `--bd-button-pressed-fg` on `--bd-button-pressed-bg`, set outside `@layer bedrock.tokens`: the value skips the contrast check of that pair. Set it under `components` in the theme file and build it with `--strict` |
| `css/important`               | warning | `!important` in a rule that targets a `.bd-*` class. Components sit in cascade layers, so any unlayered rule already wins                                                                                                                                                                   |
| `html/role-button`            | error   | `role="button"` on a `<div>` or `<span>`: use `<button class="bd-button">`                                                                                                                                                                                                                  |
| `document/invalid`            | error   | A screen document that `parseDocument` rejects, or text that is not JSON                                                                                                                                                                                                                    |
| `lint/too-large`              | error   | A source over 1 MiB, which is not checked                                                                                                                                                                                                                                                   |
| `lint/too-many`               | warning | More than 500 findings in a file; the rest are left out                                                                                                                                                                                                                                     |

Component tokens (`--bd-button-radius`, every `--bd-<component>-<token>` a spec declares) are the supported way to adjust one component, and may be set on any selector, except those in a spec's `contrast` pair (`variable/component-contrast`), which belong in the theme. A theme that sets the same token declares it on each component, so a value set on a container does not reach components the theme already sets; set it on the components themselves, or in the theme. Private `--_bd-*` variables stay reported.

Primitive tokens are the raw scales: `palette`, `space`, `radius`, `size`, `border-width`, `font.family`, `font.size`, `font.weight`, `font.line-height` and `duration`. Scopes work on any element: `data-bd-mode` (`light`, `dark`), `data-bd-size` (`sm`, `md`, `lg`) and `data-bd-motion` (`none`).

The specs add their own rules in `lint`, with their level and message. These are checked in HTML, JSX and screen documents:

| Rule                                                                          | Level   | What it finds                                                                                                                          |
| ----------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `button/accessible-name`                                                      | error   | A button with no text, labelled icon or image, and no `aria-label` or `aria-labelledby`                                                |
| `button/link-needs-href`                                                      | error   | `<a class="bd-button">` or `<Button as="a">` without `href`                                                                            |
| `button/one-main-action`                                                      | warning | A second solid accent button in the same file or document                                                                              |
| `field/placeholder-as-label`                                                  | error   | A placeholder that repeats the label (instructions in it are not detected)                                                             |
| `field/invalid-needs-message`                                                 | warning | An invalid field without `errorMessage`                                                                                                |
| `field/number-type`                                                           | warning | `type="number"`: use text with `inputMode`                                                                                             |
| `field/label-unique`                                                          | warning | A second field with the same label in the same file or document                                                                        |
| `checkbox/accessible-name`, `switch/accessible-name`, `radio/accessible-name` | error   | A control with no text and no `aria-label`                                                                                             |
| `radio/in-group`, `option/in-select`                                          | error   | A radio outside a radio group, an option outside a select                                                                              |
| `radio-group/enough-choices`, `radio-group/too-many-choices`                  | warning | Fewer than two radios, or more than seven                                                                                              |
| `radio-group/value-matches`                                                   | error   | A `value` that none of its radios has                                                                                                  |
| `select/one-selected`                                                         | error   | More than one selected option                                                                                                          |
| `select/placeholder-first`                                                    | warning | A placeholder option that is not first, or in a select that is not required                                                            |
| `select/few-options`                                                          | warning | Two to seven options of at most 20 characters, which read better as radios                                                             |
| `progress/label`                                                              | error   | A progress bar without a label                                                                                                         |
| `badge/short`                                                                 | warning | A badge of more than two words                                                                                                         |
| `badge/not-only-color`                                                        | warning | A toned badge with no text at all (whether its words say the meaning is not checked)                                                   |
| `alert/assertive-on-load`                                                     | warning | `live: "assertive"` on an alert of a screen document, which shows on load (in JSX an alert shows when its code runs, so it is skipped) |

A spec rule that a file cannot show is listed in `NOT_CHECKABLE` with the reason (now `checkbox/setting-applies-at-once`, `switch/stable-label`, `spinner/known-progress`, `skeleton/busy-region`, `alert/says-the-tone` and `avatar/decorative-next-to-name`: they depend on what the app does at run time, on wording or on the layout around the component); a test requires every spec rule to be checked or listed there.

The options of a component are read from the attributes of its root, as its spec reflects them. Options that reach a part instead (a Field's placeholder and `aria-invalid` on its input, a select's `required`) or that become text (labels) are only known in JSX and screen documents, so those rules are checked there. Where a component sits is known in a screen document and in a whole HTML page (with `<html>` or `<body>`); an HTML fragment, or JSX that a component returns, may be placed anywhere by its caller, so the placement rules (`radio/in-group`, `option/in-select`) skip it.

## What it reads, and what it misses

- HTML: a tolerant tokenizer, with `<style>` elements and `style` attributes checked as CSS. Text in `aria-hidden` or `hidden` elements does not name a button. Templates (`{{ }}`, `<%= %>`) in a class are skipped.
- CSS: rules, nesting, `@layer` (dotted or nested) and other at-rules. Values in `var()` are checked; `@property` and `@container style()` are not.
- JSX and TSX: a scanner, not a TypeScript parser. It reads `className` (strings, and the strings inside an expression such as `cx("bd-button", …)`; names built from a value are skipped), `data-bd-*`, `role`, and the props of the components imported from `@design-bedrock/react` (named, renamed or `* as`). An expression or a spread can hold anything, so it never counts as missing: `<Button {...props}>` is not reported for a missing name. Variables are found in strings such as `"var(--bd-…)"` and `"--bd-…":` keys.
- One main action and unique labels are counted per file or document, which is a view only as far as the file is one.
- The `bd-` class prefix and the `--bd-` variable prefix belong to design-bedrock: a project's own names with them are reported.

## In CI and before each commit

In CI, lint the files git tracks:

```yaml
- run: git ls-files -z '*.html' '*.css' '*.jsx' '*.tsx' 'screens/*.json' | xargs -0 -r npx --no-install bedrock-lint
```

Before each commit, a plain git hook, with no extra dependency. Save it as `.githooks/pre-commit`, make it executable (`chmod +x .githooks/pre-commit`) and run `git config core.hooksPath .githooks` once:

```sh
#!/bin/sh
# Lints the staged HTML, CSS, JSX, TSX and JSON files; a finding of level error stops the commit.
files=$(git -c core.quotePath=false diff --cached --name-only --diff-filter=ACMR -- '*.html' '*.htm' '*.css' '*.jsx' '*.tsx' '*.json')
[ -z "$files" ] && exit 0
printf '%s\n' "$files" | tr '\n' '\0' | xargs -0 npx --no-install bedrock-lint
```

The hook reads the files as they are on disk, which may include changes that are not staged. File names with spaces work; names with line breaks do not. In CI, `xargs -r` (GNU) skips the run when there is no file.

Licensed under the [Apache License 2.0](https://github.com/alenj0x1/design-bedrock/blob/main/LICENSE). Keep the NOTICE file when you redistribute it.
