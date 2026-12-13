[English](README.md) | Español

<h1 align="center">design-bedrock</h1>

<p align="center">Un sistema de diseño sobrio y neutral que se adapta a cualquier proyecto: tokens de diseño y temas que ajustas con unos pocos colores.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@design-bedrock/tokens"><img alt="npm" src="https://img.shields.io/npm/v/@design-bedrock/tokens"></a>
  <a href="https://github.com/alenj0x1/design-bedrock/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/alenj0x1/design-bedrock/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="Licencia: Apache 2.0" src="https://img.shields.io/badge/license-Apache%202.0-blue"></a>
</p>

## Qué hace

- **Tokens de diseño en el formato del W3C.** Paletas, espaciado, radios, tamaños de controles, capas, tipografía, movimiento y tokens semánticos para fondos, bordes, texto, controles, capas flotantes y foco, escritos en el [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/). Cada token semántico dice dónde se usa y qué contraste garantiza.
- **Un tema es un archivo JSON pequeño.** Cuatro colores semilla (acento, peligro, advertencia y éxito) generan paletas completas en OKLCH. Cualquier token se puede cambiar, y los colores pueden ser distintos en modo claro y oscuro.
- **El color de tu marca, exacto.** Cuando un color semilla tiene el contraste suficiente para rellenar un botón, se usa tal cual, con los estados al pasar el mouse y al presionar construidos a partir de él. Si no lo tiene, en ese modo toma su lugar el paso de la paleta con el contraste correcto.
- **Claro y oscuro con una sola hoja de estilos.** Los colores siguen al sistema con `light-dark()`, y `data-bd-mode="light"` o `"dark"` fuerza un modo en cualquier elemento.
- **Respeta los ajustes de cada persona.** Más contraste (`prefers-contrast: more`), movimiento reducido (`prefers-reduced-motion`) y colores forzados como el alto contraste de Windows (`forced-colors`) son parte de los tokens.
- **Un Studio para ajustarlo.** Prueba temas en el navegador en [designbedrock.alenj.dev](https://designbedrock.alenj.dev/), revisa cada par de contraste y exporta el archivo de tema, el CSS o un enlace.
- **Variables CSS simples.** Cada token es una variable `--bd-*` dentro de la capa de cascada `bedrock.tokens`, así tus propios estilos ganan sin `!important`.
- **Accesible desde el inicio.** Cada compilación revisa 161 pares de colores contra el contraste de WCAG 2.2 en ambos modos. El texto principal llega a 7:1, y los pasos de las paletas mantienen el mismo contraste sea cual sea el tono de la semilla.
- **Funciona en cualquier lado.** El compilador es TypeScript sin acceso al sistema de archivos, así que corre en Node y en el navegador. Una CLI escribe `tokens.css` y `tokens.json`.
- **Los temas viajan en un enlace.** `@design-bedrock/link` lleva un tema en el fragmento de una URL, con suma de verificación y límites, para que una persona y un agente se lo pasen de ida y vuelta.
- **Pensado para editores y agentes.** El JSON Schema se genera a partir de los tokens, así los editores completan la ruta de cada token, su tipo y los alias que acepta. Un valor inválido falla con un mensaje que nombra el token y dice qué escribir en su lugar, y los colores semilla que se parecen o se leen como gris generan avisos.

## Requisitos

- Node.js 24 o posterior, para la CLI
- pnpm 12, para compilar desde el código

## Instalación

```sh
npm install @design-bedrock/tokens
```

El tema incluido está listo para importar:

```css
@import "@design-bedrock/tokens/tokens.css";
```

## Inicio rápido

**1. Describe tu tema** en un archivo como `acme.theme.json`:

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

Agrega `"$schema": "https://designbedrock.alenj.dev/schemas/theme.v1.schema.json"` y tu editor completa y revisa el archivo mientras escribes.

**2. Compílalo:**

```sh
npx bedrock-tokens --theme acme.theme.json --out acme --strict
```

```
Built "Acme" in 18.9 ms: 246 tokens, 298/298 contrast checks pass → /path/to/acme
```

**3. Usa las variables:**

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
<section data-bd-mode="dark">Siempre oscuro, diga lo que diga el sistema.</section>
```

**Desde código**, en Node o en el navegador:

```js
import { buildTheme } from "@design-bedrock/tokens";

const { css, json, contrast, warnings } = buildTheme({
  name: "Acme",
  colors: { accent: "#7c3aed" },
});
```

Un tema inválido lanza un `TokenError` que nombra la ruta y cómo corregirla:

```
color.text.mutted: is not a token that modes.light can change; did you mean color.text.muted?
color.text.muted: a color is an object, not text: write {"colorSpace":"srgb","components":[0.3333,0.3333,0.3333],"hex":"#555555"}
```

Los resultados de contraste y los avisos se devuelven, no se lanzan.

## CLI

```
bedrock-tokens [--theme <file>] [--out <dir>] [--selector <css>] [--strict]
bedrock-tokens --list [<path>] [--theme <file>]
```

| Opción             | Qué hace                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `--theme <file>`   | El tema que se compila (por defecto, el tema incluido)                                                   |
| `--out <dir>`      | Dónde se escriben `tokens.css` y `tokens.json` (por defecto, la carpeta actual)                          |
| `--selector <css>` | El elemento que guarda las variables (por defecto, `:root`), ver [Temas con alcance](#temas-con-alcance) |
| `--strict`         | No escribe nada y falla cuando un par de colores no llega a su contraste                                 |
| `--list [<path>]`  | Muestra todos los tokens, o los que están bajo una ruta, y no escribe nada                               |

Sin `--strict`, los pares que no llegan a su contraste se muestran como advertencias y los archivos se escriben igual.

```
$ npx bedrock-tokens --list color.text
Variable                     Type   Value (light / dark)  Description
--bd-color-text-default      color  #1f1f1f / #ededed     Body text, headings and labels: 7:1 on ca…
--bd-color-text-inverse      color  #ffffff / #1f1f1f     Text and icons on bg.inverse, in tooltips…
--bd-color-text-muted        color  #6b6b6b / #a3a3a3     Hints, captions, timestamps and keyboard…
--bd-color-text-placeholder  color  #6b6b6b / #8c8c8c     Placeholder text inside fields: 4.5:1 on…
--bd-color-text-secondary    color  #5c5c5c / #bcbcbc     Supporting text such as descriptions and…
```

## Temas

| Campo                       | Contenido                                                                                                                                     |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                      | De 1 a 80 caracteres, se escribe en los archivos generados                                                                                    |
| `version`                   | `1` (opcional)                                                                                                                                |
| `$schema`                   | Ruta o dirección del esquema de temas (opcional)                                                                                              |
| `colors`                    | Colores semilla (`#rgb` o `#rrggbb`) para `accent`, `danger`, `warning` y `success`. Un rol que falta usa la semilla del tema incluido        |
| `tokens`                    | Un árbol DTCG que cambia tokens comunes a ambos modos                                                                                         |
| `modes.light`, `modes.dark` | Un árbol DTCG que cambia tokens de color en un modo                                                                                           |
| `components`                | Valores de tokens de componentes, por componente, iguales en ambos modos; los colores de componentes también van en `modes.<modo>.components` |
| `behavior`                  | Valores por defecto nuevos para las opciones de componentes que un tema puede definir, por componente                                         |

Los cambios solo aplican a tokens que existen, y cada valor debe corresponder al tipo del token. Un valor puede ser literal o un alias como `{palette.gray.900}`. Un token también puede definir en qué se convierte con cada preferencia, en `$extensions["dev.design-bedrock"]`: `contrastMore`, `reducedMotion` (un literal o un alias del mismo tipo) y `forcedColors` (un color del sistema de CSS como `CanvasText`).

Un archivo de tema pesa como máximo 256 KiB, y cada árbol de tokens tiene como máximo 2000 tokens y grupos.

### Componentes en un tema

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

`components` acepta solo los tokens que declara la especificación de cada componente (`tokens` en `@design-bedrock/specs`), cada uno con su tipo: un literal o un alias de un token global. Cada token se escribe como `--bd-<componente>-<token>` (`--bd-button-radius`) en el propio componente dentro de `@layer bedrock.tokens`: en `:where(.bd-button)`, o con un selector como `.brand-b` en los botones dentro de él o sobre él (`:where(.brand-b) :where(.bd-button), :where(.brand-b):where(.bd-button)`), y aparece en `tokens.json` bajo `components`. Un token que el tema no define no se escribe, y el componente usa su respaldo, un token semántico. Los colores también se pueden definir en un modo bajo `modes.light.components` o `modes.dark.components`, que gana sobre `components` en ese modo; el otro modo conserva el valor de `components` o el respaldo, como en `light-dark(var(--bd-color-accent-soft), var(--bd-palette-accent-800))`. Las preferencias en `$extensions["dev.design-bedrock"]` van en el token global al que apunta el token del componente.

Como el alias se calcula en el componente, un token de componente que apunta a un token que cambia con un ámbito de tamaño (`control.height`, `control.padding-x`, `control.gap`, `control.font-size` o `control.icon-size`) sigue el ámbito `data-bd-size` en el que está el componente. Para cambiar a mano un token de componente en una parte de la página, defínelo en los componentes de esa parte (o compila un tema con alcance): un valor definido en un contenedor no les llega, porque el tema lo declara en cada componente.

`behavior` acepta, por componente, las opciones que su especificación marca como `themeable`, con su tipo y sus valores. Va a `tokens.json` bajo `behavior`, no al CSS. Un componente cuya opción el tema no define conserva el valor por defecto de su especificación.

El esquema está en [`packages/tokens/schema/theme.v1.schema.json`](packages/tokens/schema/theme.v1.schema.json) y se exporta como `@design-bedrock/tokens/theme.v1.schema.json`.

### Temas con alcance

`--selector .brand-b` (o `buildTheme(theme, { selector: ".brand-b" })`) define las variables en los elementos que coinciden en lugar de `:root`, así dos temas pueden compartir una página. El selector solo admite letras, dígitos, espacios y `_ . # : * > + ~ , = ^ $ | ( ) [ ] -`; los valores de atributo van sin comillas, como en `[data-theme=acme]`.

Un alias se calcula en el elemento donde se declara. Cambiar `--bd-palette-accent-600` a mano en un elemento no cambia `--bd-color-accent-solid` ahí, porque esa variable se calculó en `:root`. Para cambiar los colores de una parte de la página, compila un tema con alcance.

## Tokens

| Grupo                                                         | Tokens                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `palette.gray`                                                | 18 pasos neutros, de 0 (blanco) a 950                                                                                                                                                                                                                        |
| `palette.accent`, `.danger`, `.warning`, `.success`           | 13 pasos cada una, de 50 a 950, generados con las semillas del tema, más la semilla misma y sus estados `seed-darker`, `seed-darkest`, `seed-lighter` y `seed-lightest`                                                                                      |
| `space`                                                       | De 0 a 16, de 0 a 4rem en una cuadrícula de 4px                                                                                                                                                                                                              |
| `radius`                                                      | `none`, `sm`, `md`, `lg`, `xl`, `full`                                                                                                                                                                                                                       |
| `size.control`, `border-width`                                | Alturas de control `sm`, `md` y `lg`; líneas `thin` y `thick`                                                                                                                                                                                                |
| `z-index`                                                     | `base`, `raised`, `dropdown`, `sticky`, `overlay`, `modal`, `popover`, `toast`, `tooltip`                                                                                                                                                                    |
| `font`                                                        | Familias (`sans`, `mono`), tamaños (`xs` a `5xl`), pesos (`regular` a `bold`) y altos de línea                                                                                                                                                               |
| `duration`, `easing`, `motion`                                | Tiempos, curvas (`standard`, `enter`, `exit`), distancias de deslizamiento (`sm`, `md`, `lg`) y la escala desde la que crecen las capas flotantes                                                                                                            |
| `color.bg`                                                    | `canvas`, `surface`, `subtle` con sus estados al pasar el mouse y al presionar, `field`, `overlay`, `scrim`, `inverse`, `selected`                                                                                                                           |
| `color.border`                                                | `default`, `strong`, `control`, `control-hover`                                                                                                                                                                                                              |
| `color.text`                                                  | `default`, `secondary`, `muted`, `placeholder`, `inverse`                                                                                                                                                                                                    |
| `color.accent`, `.danger`, `.warning`, `.success`, `.neutral` | `solid`, `solid-hover`, `solid-active`, `on-solid`, `soft`, `soft-hover`, `soft-active`, `text`, `border`; el acento suma `indicator`, `indicator-hover`, `indicator-active` y `on-indicator`                                                                |
| `color.focus-ring`, `focus`                                   | El color, el grosor y la separación del anillo de foco                                                                                                                                                                                                       |
| `control`                                                     | Radio y grosor de línea de todos los controles, y alto, relleno lateral, separación, tamaño de letra y de ícono para `sm`, `md` y `lg` y para el tamaño actual (`md` por defecto); `touch-font-size`, el texto más chico de los campos en pantallas táctiles |
| `surface`, `opacity`                                          | Radio y relleno de tarjetas y paneles; la opacidad de los controles deshabilitados                                                                                                                                                                           |

La variable CSS de un token es su ruta con guiones y el prefijo `--bd-`: `color.bg.canvas` es `--bd-color-bg-canvas`.

### Contraste

Cada compilación revisa, en modo claro y oscuro:

- el texto principal a 7:1 sobre todos los fondos donde se lee (WCAG 1.4.6);
- el texto secundario, tenue, de marcador, inverso y de cada rol a 4.5:1 sobre los fondos donde se usa, y el texto sobre colores sólidos a 4.5:1 sobre el color y sus estados al pasar el mouse y al presionar (WCAG 1.4.3);
- el anillo de foco, los bordes de los controles, los bordes fuertes y de rol y el indicador de acento a 3:1 contra todos los fondos donde van controles; el anillo de foco, el borde al pasar el mouse y el indicador en cada estado también sobre filas que se iluminan al pasar el mouse o al elegirlas; y las marcas de check a 3:1 sobre el indicador en cada estado (WCAG 1.4.11).

El texto sobre un color sólido es blanco o el paso más oscuro de su rol, el que se lea mejor en los tres estados, salvo que el tema lo defina.

Las especificaciones de los componentes agregan sus propios pares: hoy, el texto del Botón presionado sobre su relleno presionado a 4.5:1. Un token de componente que el tema no define se revisa con su respaldo.

### Preferencias

| Media query                      | Qué cambia                                                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `prefers-contrast: more`         | El texto secundario, tenue y de marcador y todos los bordes se oscurecen o aclaran, y las líneas finas engrosan   |
| `prefers-reduced-motion: reduce` | Las distancias de deslizamiento pasan a 0 y las capas flotantes dejan de crecer; los fundidos mantienen su tiempo |
| `forced-colors: active`          | Fondos, texto, bordes, el anillo de foco y el acento usan colores del sistema                                     |

## API

```js
import { buildTheme, formatCatalog, themeSchema, tokenCatalog } from "@design-bedrock/tokens";
```

| Export                                                                   | Qué hace                                                                                                  |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `buildTheme(theme?, options?)`                                           | Compila un tema: `css`, `json`, los resultados de `contrast`, `warnings`, el `theme` leído y sus `tokens` |
| `parseTheme(value)`                                                      | Valida un tema y lanza un `TokenError` si es inválido                                                     |
| `themeSchema(tokens?)`                                                   | El JSON Schema de los temas, generado a partir de los tokens                                              |
| `tokenCatalog(json)`, `formatCatalog(entries, options?)`                 | Cada token con su variable, tipo, valores y descripción, como datos o como texto alineado                 |
| `stringifyJson(value)`                                                   | JSON seguro para poner dentro de HTML                                                                     |
| `parseHex`, `toHex`, `contrastRatio`, `rgbToOklch`, `oklchToSrgbInGamut` | Funciones de color                                                                                        |
| `COLOR_ROLES`, `MODES`, `CONTRAST_RULES`, `DEFAULT_THEME`, `TokenError`  | Constantes y la clase de error                                                                            |
| `COMPONENT_CONTRAST_RULES`                                               | Los pares de colores que las especificaciones de componentes agregan a la revisión de contraste           |

`@design-bedrock/tokens/internal` exporta todos los módulos, para herramientas que necesitan los pasos de más bajo nivel. Puede cambiar en cualquier versión.

## Enlaces

`@design-bedrock/link` pone un tema completo en el fragmento de una URL, que el navegador nunca manda al servidor. Las personas y los agentes se pasan temas con él, sin cuentas ni servidor.

```sh
npm install @design-bedrock/link
npx bedrock-link encode acme.theme.json --base https://example.com/studio/
npx bedrock-link decode "https://example.com/studio/#t=1.z.eJyr…" --out acme.theme.json
```

```js
import { decodeLink, encodeLink, linkUrl } from "@design-bedrock/link";

const url = linkUrl("https://example.com/studio/", await encodeLink({ theme }));
const { theme: received } = await decodeLink(url); // no confiable: valídalo con parseTheme
```

Un enlace se ve así: `#t=1.z.eJyr…`: el formato (`1`), el códec y los datos en base64url sin relleno. El códec `z` es zlib deflate (RFC 1950), cuya suma de verificación rechaza un enlace cortado o mal copiado; el códec `b` es el JSON sin comprimir, para herramientas que no pueden comprimir. El JSON es `{"theme": {…}}` y nada más ([`link.v1.schema.json`](packages/link/schema/link.v1.schema.json)). Los demás parámetros del fragmento, separados por `&`, se ignoran. Para escribir un enlace en otro lenguaje, comprime el JSON con zlib (`zlib.compress` en Python, `zlib.deflateSync` en Node) y codifícalo en base64url; nunca escribas los datos a mano.

`decodeLink` lee una URL completa, un fragmento o el parámetro solo. Revisa la estructura, no el tema, y se detiene en el primer límite con un `LinkError` cuyo `code` es estable:

| Código          | Cuándo                                                                      |
| --------------- | --------------------------------------------------------------------------- |
| `too-long`      | El parámetro `t=` pasa de 16 384 caracteres                                 |
| `malformed`     | No es `t=<formato>.<códec>.<datos>`                                         |
| `newer-format`  | El formato es más nuevo que el lector                                       |
| `unknown-codec` | El códec no es `z` ni `b`                                                   |
| `bad-base64`    | Los datos no son base64url o tienen un largo imposible                      |
| `corrupt`       | Los datos zlib están cortados, sobran bytes o falla la suma de verificación |
| `too-big`       | El JSON pasa de 256 KiB, contados mientras se descomprime                   |
| `not-utf8`      | El texto no es UTF-8 válido                                                 |
| `too-deep`      | El JSON anida más de 64 niveles, revisado antes de leerlo                   |
| `not-json`      | El contenido no es JSON                                                     |
| `bad-envelope`  | No es un objeto con un objeto `theme` y nada más                            |

`encodeLink` no escribe un enlace que `decodeLink` rechazaría. Todos los formatos publicados se pueden leer siempre.

## Lint

`@design-bedrock/lint` mantiene un proyecto, y a un agente de IA, dentro del sistema de diseño. Sus reglas salen de las specs de los componentes y de los tokens, así que un componente nuevo se revisa en cuanto existe su spec: clases, partes, opciones, valores y variables `--bd-*` desconocidas (con el nombre más cercano), variables privadas y primitivas, colores semánticos asignados a mano, `!important` contra los componentes, `role="button"` en un div, opciones obsoletas y las reglas que declara cada spec, como un nombre para los botones de solo ícono.

```sh
npx bedrock-lint index.html src/app.css src/App.tsx screens/home.json
```

Lee HTML, CSS, JSX y TSX, y documentos de pantalla, y termina con 1 cuando encuentra un error. Las reglas, la API y cómo correrlo en CI o antes de cada commit están en [su README](packages/lint/README.md) (en inglés). Los agentes de IA empiezan en [docs/agents.es.md](docs/agents.es.md).

## Desarrollo

```sh
pnpm install
pnpm check                      # lint, tipos, pruebas y la compilación estricta
pnpm test
pnpm build
pnpm -C packages/tokens schema  # regenera el esquema de temas y el registro de componentes después de cambiar tokens o especificaciones
pnpm -C apps/studio dev         # corre el Studio en local
pnpm -C apps/studio e2e         # compila el Studio y lo usa en Chromium, escritorio y teléfono
node scripts/release.ts 0.2.0   # sube la versión, fecha los CHANGELOG, hace el commit y la etiqueta (--dry-run para ver antes)
```

```
packages/tokens/
  src/tokens/   tokens fuente (DTCG)
  src/themes/   el tema incluido
  src/          paletas, temas, escritura de CSS y JSON, contraste, esquema, CLI
  schema/       JSON Schema de los temas (generado)
  scripts/      generadores del esquema y del registro de componentes
  test/
packages/link/
  src/          formato de los enlaces y la CLI bedrock-link
  schema/       JSON Schema de los enlaces
  test/
packages/lint/
  src/          reglas a partir de las specs y los tokens, lectores y la CLI bedrock-lint
  test/
apps/studio/
  src/          el editor de temas (React)
  src/preview/  la vista previa aislada y sus mensajes
  src/state/    documento del tema, historial, enlace y estado guardado
  test/
```

## Créditos

- Formato de tokens: [Design Tokens Community Group](https://www.designtokens.org/) (W3C).
- Matemática de color: el [espacio de color OKLab](https://bottosson.github.io/posts/oklab/) de Björn Ottosson.

Los paquetes no tienen dependencias en tiempo de ejecución.

## Licencia

[Licencia Apache 2.0](LICENSE). Si redistribuyes design-bedrock o una obra basada en él, incluye el archivo [NOTICE](NOTICE). Si lo usas en un producto o proyecto, agradecemos mucho una mención con un enlace a este repositorio: ayuda a que otras personas lo conozcan.
