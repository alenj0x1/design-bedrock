[English](CHANGELOG.md) | Español

# Registro de cambios

Aquí se listan los cambios importantes de design-bedrock. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones siguen [Versionado Semántico](https://semver.org/lang/es/).

Los cambios que esperan la próxima versión van en **Sin publicar**, arriba (esa sección solo existe mientras haya alguno); `scripts/release.ts` la convierte en la versión nueva.

## [Sin publicar]

### Añadido

- `@design-bedrock/link`: compartir un tema en el fragmento de una URL (`#t=1.z.…`) con zlib y su suma de verificación, o JSON sin comprimir, con límites de largo, tamaño y anidamiento, códigos de error estables, el esquema `link.v1.schema.json` y la CLI `bedrock-link` para escribir y leer enlaces.
- Studio (`apps/studio`): un editor de temas con colores semilla y sus paletas, fondo de página, controles de forma, espaciado, texto y movimiento, una vista previa en vivo de botones y campos de texto en modo claro, oscuro o ambos, deshacer y rehacer, inglés y español, y un enlace que lleva el tema. La vista previa corre en un marco aislado con una política de seguridad de contenido estricta.
- Studio: una vista Tokens que lista cada token por grupo con su nombre en palabras y su variable CSS, marca y restablece los cambiados, edita tamaños y duraciones en px o ms, y elige el paso de paleta de cada color en claro y oscuro con el contraste de cada paso; una vista Contraste con los 161 pares en ambos modos, proporciones cortadas a un decimal y un filtro para los pares que no llegan; búsqueda en ambas vistas; y deslizadores que muestran Personalizado cuando sus tokens se editaron a mano.
- Studio: arreglos de contraste en un clic que llevan un color al paso de paleta más cercano que pasa sin romper otro par, comprobados con la compilación real y ofrecidos una sola vez cuando arreglan varios pares, y un botón Ver que marca en la vista previa los elementos que afecta un par que falla, en el modo donde falla.
- Studio: un diálogo Exportar con el archivo de tema (con el `$schema` publicado y un nombre de archivo hecho con el nombre del tema), `tokens.css`, el comando y el CSS para usarlos, y un enlace que puede llevar la vista actual, cada uno con Copiar y Descargar; su pie dice si pasa la compilación estricta de contraste. Compartir y Exportar en la barra superior, y las teclas E y L.
- Studio: en línea en https://designbedrock.alenj.dev/. Las filas de la vista previa más anchas que su panel se desvanecen del lado donde hay más y se desplazan de lado con la rueda del mouse.
- `@design-bedrock/tokens`: `control.height`, `control.padding-x`, `control.gap`, `control.font-size` y `control.icon-size`, las medidas de los controles en el tamaño actual, que apuntan a `control.md` por defecto, para que los componentes lean una sola variable en cualquier tamaño.
- `@design-bedrock/tokens`: los temas definen tokens de componentes en `components`, colores de componentes por modo en `modes.light.components` y `modes.dark.components`, y valores por defecto nuevos para opciones de componentes en `behavior`, todo revisado contra las especificaciones de los componentes (mediante un registro pequeño generado a partir de `@design-bedrock/specs`, así las compilaciones nunca cargan las especificaciones). Cada token definido se escribe como `--bd-<componente>-<token>` en los propios elementos del componente, así los alias siguen los ámbitos `data-bd-size`, y aparece bajo `components` en `tokens.json`; `behavior` va solo a `tokens.json`. El esquema de los temas describe ambas secciones, generadas a partir de las especificaciones.
- `@design-bedrock/specs`: `contrast` en una especificación lista los pares de colores de sus tokens, y cada compilación de un tema los revisa con los valores del tema o los respaldos (`COMPONENT_CONTRAST_RULES`), así que `--strict` también falla con ellos. El Botón revisa su texto presionado sobre su relleno presionado a 4.5:1.
- Componentes: `@design-bedrock/specs` (cada componente descrito como datos, y documentos de pantalla validados con `parseDocument`), `@design-bedrock/css` (hojas de estilo en capas de cascada, ámbitos `data-bd-size` y `data-bd-motion`), `@design-bedrock/core` (el DOM de cada componente como datos), `@design-bedrock/vanilla` (escritores de HTML y DOM, documentos y comportamiento delegado) y `@design-bedrock/react`. Los primeros componentes son Botón (sólido, suave, contorno y fantasma en neutro, acento y peligro; tres tamaños; carga, alternar, enlace y deshabilitado enfocable) e Ícono (25 íconos de línea).
- Campo: una entrada de texto o área de texto con etiqueta, descripción, un error con ícono que aparece al salir de un campo modificado y se va apenas se corrige (o mientras se escribe, o al enviar), una marca de opcional u obligatorio, un contador de caracteres por grafemas desde el 80% de un límite flexible, prefijo, sufijo e ícono inicial, botones Borrar y Mostrar contraseña, estados de solo lectura y deshabilitado, tres tamaños tan altos como los botones y texto de 16 px en pantallas táctiles; su comportamiento en `@design-bedrock/vanilla` desde `start()`, también en documentos de pantalla, y `<Field>` en React, controlado o no.
- Casilla (Checkbox): una casilla nativa dentro de su etiqueta, con la marca dibujada, un guion para el estado indeterminado (`indeterminate`, que ambos adaptadores ponen como propiedad del DOM), descripción, error, obligatoria, deshabilitada y tres tamaños; `checked`/`defaultChecked`/`onCheckedChange` en React.
- Grupo de opciones (Radio group) y Opción (Radio): un fieldset nativo con su leyenda cuyas opciones comparten un nombre, así las flechas y los formularios funcionan de forma nativa; vertical u horizontal, descripción, error, obligatorio, deshabilitado y tres tamaños; `value`/`defaultValue`/`onValueChange` en React.
- Interruptor (Switch): una casilla nativa con `role="switch"` dibujada como riel y perilla, que muestra una marca cuando está encendido, así el estado no depende solo del color; la perilla se desliza, y salta cuando el lector pide menos movimiento.
- Selector (Select): un select nativo en la caja de un campo con un chevrón, su etiqueta arriba, descripción y error, obligatorio, deshabilitado, ancho completo y tres tamaños, y Option (con marcador, deshabilitada y seleccionada); `value`/`defaultValue`/`onValueChange` en React.
- Componentes: Insignia (neutro, acento, peligro, advertencia y éxito; suave, sólido y contorno; dos tamaños), Alerta (cinco tonos con sus íconos, un título, `live` como role=status o role=alert, y un botón de cerrar que lanza `bd-dismiss` u `onDismiss`), Indicador de carga (una región de estado con una etiqueta oculta), Progreso (un `<progress>` nativo con etiqueta y su valor en palabras, una franja indeterminada, y rellenos de acento, éxito y peligro), Avatar (una foto, o las iniciales tomadas del nombre en grafemas completos, también cuando la foto no carga), Tecla (teclas y atajos) y Esqueleto (líneas, círculos y bloques). Sus animaciones se detienen con movimiento reducido y dentro de `data-bd-motion="none"`. Nuevas reglas de contraste revisan el texto principal (7:1) y el anillo de foco (3:1) sobre el relleno suave de cada rol, y los rellenos de progreso de éxito y peligro sobre la pista `bg.subtle` (3:1).
- `@design-bedrock/vanilla`: los elementos `<bd-dialog>`, `<bd-popover>`, `<bd-menu>` y `<bd-tooltip>` en el DOM normal, definidos por `start()` o `defineElements()`, con un evento `bd-open-change`. Alternativas para navegadores sin la API Popover, comandos de invocación, posicionamiento por ancla en CSS o `closedby`, cada una para quitarse cuando la función esté ampliamente disponible.
- `@design-bedrock/angular`: el adaptador para Angular 22 y posteriores, con los 33 componentes (`BdButton`, `BdIcon`, `BdField`, controles de selección, componentes de visualización, navegación, estructura/diseño y capas flotantes) como directivas y componentes independientes con señales y modelos bidireccionales (`[(value)]`, `[(checked)]`, `[(pressed)]`, `[(open)]`), además de `[bdRender]`, que valida un documento de pantalla y lo construye dentro de su elemento con `start(element)` acotado a ese elemento. La paridad del DOM se cumple frente a `@design-bedrock/vanilla` en cada ejemplo de las specs, incluido SSR. `start()` acepta una raíz y ya no alterna un botón cuyo clic fue prevenido.
- Studio: la vista previa muestra los componentes reales, construidos desde sus especificaciones con `@design-bedrock/vanilla` y con el estilo de `@design-bedrock/css`, agrupados por categoría con una tarjeta cada uno. Los componentes con variantes muestran una matriz de cada variante y tono en cada estado (al pasar, presionado, foco, deshabilitado, cargando, activado), forzados en una copia del CSS solo para la vista previa; luego siguen sus otros ejemplos, que funcionan como en un proyecto. Los nombres de componentes y ejemplos están en inglés y español, y Ver sigue marcando los elementos que afecta un par que falla.

### Cambiado

- El esquema de los temas pasa a https://designbedrock.alenj.dev/schemas/theme.v1.schema.json, el `$id` del esquema. El esquema de los enlaces cambia igual, a https://designbedrock.alenj.dev/schemas/link.v1.schema.json. La dirección anterior en github.io redirige a esta.

### Corregido

- Studio: en un teléfono, donde los botones Claro, Oscuro y Ambos muestran solo su ícono, los lectores de pantalla siguen leyendo sus nombres.
- `@design-bedrock/css`: con colores forzados, un Button sólido de acento vuelve a mostrar su texto, y un Button deshabilitado ya no conserva el color de resaltado detrás de su texto gris.
- Studio: la vista previa ya no queda en blanco después de cambiar entre Claro, Oscuro y Ambos con la vista Tokens o Contraste abierta.
- Studio: en el diálogo Exportar, el enlace se dibuja como los bloques de código de las otras pestañas.
- Studio: un deslizador sigue todo el arrastre; un texto seleccionado cerca ya no convierte el gesto en un arrastre de texto prohibido que lo detenía tras un paso.
- Studio: elegir una sección en el panel del tema desplaza solo el panel; la barra de secciones ya no se sale de la pantalla.
- Studio: recargar la página justo después de un cambio conserva el cambio; antes ganaba la dirección, que sigue a los cambios medio segundo después, sobre la copia guardada en el navegador. Un enlace abierto de nuevo sigue abriendo su propio tema.
- Studio: en un teléfono la barra superior tiene Rehacer junto a Deshacer, para usar ambos sin teclado, y el botón de idioma se queda.

## [0.1.0] - 2026-12-06

### Añadido

- `@design-bedrock/tokens`: tokens de diseño en el formato DTCG 2025.10 para paletas, espaciado, radios, tamaños de controles, capas, tipografía y movimiento, y tokens semánticos para fondos, bordes, texto, controles, capas flotantes y foco, cada uno con una descripción de dónde se usa y qué contraste garantiza.
- Roles de color acento, peligro, advertencia, éxito y neutro, cada uno con relleno sólido y sus estados al pasar el mouse y al presionar, texto sobre el relleno, fondos suaves con sus estados, texto y borde, más un indicador de acento con sus estados al pasar el mouse y al presionar para controles marcados y seleccionados.
- Temas en un solo archivo JSON: colores semilla para acento, peligro, advertencia y éxito, más cambios de tokens comunes y de colores por modo claro u oscuro.
- Paletas generadas en OKLCH a partir de cada semilla, con pasos igualados en luminancia para que mantengan el mismo contraste en cualquier tono. Los amarillos oscuros pasan a ámbar en vez de verde oliva, y los pasos suaves siguen visiblemente teñidos.
- El color semilla exacto como relleno de los controles sólidos cuando tiene el contraste, con los estados al pasar el mouse y al presionar construidos a partir de él.
- `tokens.css` con variables `--bd-*` en la capa de cascada `bedrock.tokens`, el orden de las capas de design-bedrock declarado al inicio, modo claro y oscuro con `light-dark()`, y `data-bd-mode` para forzar un modo.
- Valores para `prefers-contrast: more`, `prefers-reduced-motion: reduce` y `forced-colors: active`, definidos por token en `$extensions["dev.design-bedrock"]`.
- `tokens.json` con el valor final, el alias y la descripción de cada token en cada modo.
- Revisión de contraste de 149 pares de colores en ambos modos, incluidos los controles dentro de filas que se iluminan al pasar el mouse o al elegirlas, y texto sobre colores sólidos y sobre el indicador que elige blanco o el paso más oscuro de su rol.
- Avisos cuando un color semilla semántico se lee como gris o cuando dos colores semilla se parecen.
- Un JSON Schema de los temas, `theme.v1.schema.json`, generado a partir de los tokens y publicado en https://alenj0x1.github.io/design-bedrock/schemas/theme.v1.schema.json, para que los editores completen la ruta, el tipo y los alias de cada token.
- Un token para el texto más chico de los campos en pantallas táctiles, para que Safari en iOS no agrande la página cuando un campo recibe el foco.
- Límites de tamaño para temas no confiables: 256 KiB por archivo de tema en la CLI y 2000 tokens y grupos por árbol de tokens.
- Módulos que cargan en navegadores sin atributos de importación de JSON: el código publicado lleva los datos de los tokens adentro.
- Mensajes de error que nombran el token y dicen qué escribir: el nombre de token más parecido, el objeto de color para un valor hex, un alias con llaves, una lista de fuentes en lugar de un nombre separado por comas.
- CLI `bedrock-tokens`: compila un tema, lo limita a un selector con `--selector`, falla sin escribir con `--strict` cuando un par no llega a su contraste y lista los tokens con `--list`.
- API pública con `buildTheme`, `parseTheme`, `themeSchema`, el catálogo de tokens y funciones de color, y todos los módulos en `@design-bedrock/tokens/internal`.

[0.1.0]: https://github.com/alenj0x1/design-bedrock/releases/tag/v0.1.0
