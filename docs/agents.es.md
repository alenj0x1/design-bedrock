[English](agents.md) | Español

# design-bedrock para agentes de IA

Cómo un agente de IA arma pantallas y temas con design-bedrock sin salirse del sistema. Todo lo que sigue son datos que un agente puede leer y comandos que puede correr; nada necesita un navegador.

## 1. Leer los componentes

`@design-bedrock/specs/manifest.json` tiene cada componente como JSON: `{ "manifestVersion": 1, "components": [...] }`. Léelo antes de escribir el marcado. Cada componente trae:

- `summary` y `description`: para qué sirve y cuándo no usarlo.
- `anatomy`: la raíz y sus partes. La clase de la raíz es `.bd-<nombre>`; una parte es `.bd-<nombre>__<parte>`, salvo que su `element` sea un pseudoelemento como `::after`, que no tiene clase.
- `options`: cada una con su `type`, `values`, `default` y `reflect`, que dice cómo llega al DOM: `{ "attribute": "data-bd-variant" }`, `{ "element": true }` (la etiqueta misma, como `as: "a"`) o `null` (solo comportamiento). Una opción en su valor por defecto no escribe nada. `deprecated` y `deprecatedValues` dicen qué usar en su lugar.
- `content.children`: lo que puede contener (`text`, `component:<nombre>`).
- `passthrough`: los atributos HTML que acepta sin cambios, como `aria-label`.
- `aria`, `keyboard`, `states`: el contrato de accesibilidad.
- `tokens`: los tokens del componente, `--bd-<nombre>-<token>`, la forma admitida de ajustar un componente.
- `examples`: documentos de pantalla válidos.
- `lint`: reglas que revisa `bedrock-lint`, con sus mensajes.

Usa solo nombres que lista el manifiesto. Los tokens se listan con `npx bedrock-tokens --list` (o `--list color.text` para un grupo).

## 2. Escribir un tema

Un tema es un archivo JSON, válido según `https://designbedrock.alenj.dev/schemas/theme.v1.schema.json` (también `@design-bedrock/tokens/theme.v1.schema.json`). Pon esa dirección en `$schema`.

```json
{
  "$schema": "https://designbedrock.alenj.dev/schemas/theme.v1.schema.json",
  "name": "Acme",
  "colors": { "accent": "#7c3aed" }
}
```

Compílalo con `npx bedrock-tokens --theme acme.theme.json --strict`: `--strict` no escribe nada y falla cuando un par de colores no llega a su contraste. Usa `--selector .acme` para un tema que se aplica a una parte de la página. Cambia colores, radios, espaciado y texto en el tema, nunca asignando `--bd-palette-*`, `--bd-space-*` u otras variables primitivas en el CSS: los tokens semánticos que salen de ellas no las siguen. Los colores semánticos (`--bd-color-*`) también van en el tema: asignados a mano, se saltan las revisiones de contraste. Para ajustar un componente, asigna sus tokens de componente (`--bd-button-radius`) en el CSS o en `components` del tema. Un token de componente que forma parte de un par `contrast` de su spec (`--bd-button-pressed-fg` y `--bd-button-pressed-bg`) va solo en el tema, donde la compilación revisa el par; `bedrock-lint` avisa cuando el CSS lo asigna.

## 3. Escribir un documento de pantalla

Una pantalla es un árbol de componentes:

```json
{
  "version": 1,
  "title": "Iniciar sesión",
  "root": {
    "component": "button",
    "props": { "variant": "solid", "tone": "accent" },
    "children": ["Iniciar sesión"]
  }
}
```

Un nodo es texto, o `{ "component", "props", "children" }`. `props` lleva opciones y atributos de paso. Valídalo con `parseDocument(documento, SPECS)` de `@design-bedrock/specs`, que lanza un `DocumentError` con la ruta, como `root.props.variant`. Límites: 2000 nodos, 32 niveles, texto sin caracteres de control, URL http, https, mailto o relativas. Dibújalo con `mountDocument` o `documentToHtml` de `@design-bedrock/vanilla`, o con `<Render node={documento.root} />` de `@design-bedrock/react`.

## 4. Escribir marcado o JSX a mano

Importa los estilos (`@design-bedrock/tokens/tokens.css`, `@design-bedrock/css/all.css`) y usa elementos nativos con las clases y atributos del manifiesto:

```html
<button class="bd-button" type="button" data-bd-variant="solid" data-bd-tone="accent">Guardar</button>
```

En React, usa los componentes de `@design-bedrock/react` (`<Button variant="solid" tone="accent">`). Nunca `role="button"` en un `div`; dale `aria-label` a un botón de solo ícono; deja un solo botón sólido de acento por vista.

## 5. Revisar el trabajo

Corre `npx bedrock-lint` sobre cada archivo escrito y corrige todos los errores antes de entregar el trabajo:

```sh
npx bedrock-lint index.html src/app.css src/App.tsx screens/home.json --format json
```

Lee `.html`, `.css`, `.jsx`, `.tsx` y documentos de pantalla (`.json`), y termina con 1 cuando hay un error. Cada hallazgo tiene un id de regla `rule` estable, un nivel `level`, un mensaje en texto plano `message` (muchas veces con el nombre válido más cercano) y su `line` y `column`.

## 6. Pasar temas en enlaces

Un enlace lleva un tema entero en el fragmento de su URL, `#t=1.z.…`, que los navegadores nunca envían a un servidor. El Studio (https://designbedrock.alenj.dev/) abre uno, y `npx bedrock-link` los escribe y los lee:

```sh
npx bedrock-link encode acme.theme.json --base https://designbedrock.alenj.dev/
npx bedrock-link decode "https://designbedrock.alenj.dev/#t=1.z.eJyr…" --out acme.theme.json
```

Escribe los enlaces con estas herramientas, nunca a mano. Un tema o un documento que llega de un enlace o de otro agente no es de confianza: valídalo (`bedrock-tokens --theme <archivo> --strict`, `parseDocument`) antes de usarlo.
