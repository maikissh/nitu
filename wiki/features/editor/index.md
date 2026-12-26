---
description: "Editor: pestañas por proyecto, colores del código, guardado, conflictos y textos sin guardar."
---

# Editor

El bloque central del [espacio de trabajo](../projects/index.md#espacio-de-trabajo) cuando el proyecto activo
tiene pestañas. No tiene ruta propia. Los archivos se abren desde el [árbol](../files/index.md) o desde las
[búsquedas](../search/index.md), que además pueden llevar a una línea.

| Qué | Código |
| --- | --- |
| Pantalla | `src/app/features/editor/components/`: `editor-tabs`, `code-editor` y `editor-questions` |
| Documentos, guardado y cierre | `src/app/features/editor/logic/` |
| Pestañas y textos sin guardar | `src/app/data/projects/tabs.ts` y `data/files/` |
| Disco | `src-tauri/src/text_file.rs` y `drafts.rs` |

## Pestañas

- Cada proyecto tiene las suyas y su pestaña activa ([datos](../projects/index.md#datos)). Abrir un archivo
  que ya tiene pestaña va a ella.
- Cada una lleva icono, nombre, un punto si tiene cambios sin guardar (también dicho a los lectores de
  pantalla) y ✕. Si dos archivos se llaman igual, se añade lo justo de su carpeta; si no cabe, la carpeta se
  recorta antes que el nombre.
- Si no caben, la barra se desplaza (también con la rueda) y la activa queda a la vista.
- Al cerrar la activa pasa a la siguiente, o a la anterior si era la última.
- Cerrar una con cambios pregunta: «Cancelar», «No guardar» o «Guardar». Si guardar falla o hay conflicto, no
  se cierra.

| Con | Qué hace |
| --- | --- |
| `Ctrl + S` | Guardar la activa |
| `Ctrl + W` | Cerrar la activa |
| `Alt + 1…9` (Windows, `Ctrl`) | Ir a esa pestaña, si existe |
| `←` `→` `Inicio` `Fin`, en la barra | Moverse y activar |
| `Supr`, en la barra | Cerrar la pestaña con el foco |

La ✕ es solo para el ratón, y el botón central sobre una pestaña también la cierra. Los tres primeros atajos solo actúan con pestañas abiertas y sin un diálogo
delante.

## Editor de código

CodeMirror 6, con números de línea, deshacer, línea activa y pares de llaves.

- Las líneas que no caben siguen debajo (ajuste de línea), sin desplazamiento lateral.
- Sin autocompletado ni cierre automático de llaves.
- `Tab` indenta. `Ctrl + M` alterna entre indentar y mover el foco.
- `Ctrl + F` abre la búsqueda estándar de CodeMirror, en español.
- Al cambiar de pestaña se conservan el deshacer, el cursor y la posición (en memoria).
- Releer un archivo que ha cambiado en el disco vacía el deshacer.
- El lenguaje sale de la extensión (`editor-languages.ts`) y se carga al necesitarlo: TypeScript, JavaScript
  (también TSX y JSX), HTML con Angular, CSS, SCSS, Java, JSON, Markdown, XML y YAML. El resto, como texto.
- No se colorean los bloques `@if` y `@for` de Angular ni el código dentro de Markdown.
- Sus estilos, en el [catálogo](../../design-system.md#estilos-de-terceros).

## Otras vistas

Encima del editor va una cabecera con la ruta del archivo, un botón para copiarla y «Actualizar», que vuelve a leer del disco sin tocar lo que no se ha guardado. En los `.md` y los `.html` tiene a la derecha dos botones: código (la vista inicial) y la otra. La elección
se recuerda por pestaña mientras la app está abierta. Saltar a una línea desde las búsquedas vuelve al código.

### Markdown con formato

Se lee y se escribe sobre el texto ya formateado (Milkdown, `logic/markdown-document.ts`), con una barra para
texto normal, títulos, negrita, cursiva, tachado, código, listas, tareas y cita. Las casillas se marcan con un
clic. Comparte documento con el editor de código: guardar, conflictos y textos sin guardar son los mismos.

- Solo se reescriben los bloques editados; el resto queda como estaba (`preserveSource`).
- La cabecera entre `---` no se muestra y se conserva.
- Las imágenes remotas no se cargan, las locales tampoco, y el código no lleva colores. Los enlaces no se abren.
- Si el archivo cambia en el disco, la vista se vuelve a montar.

### Vista previa de HTML

El archivo se ve como página, con sus scripts y sus CSS e imágenes del proyecto. Enseña lo guardado, y se
recarga al guardar o con «Actualizar».

- Rust sirve los archivos por el esquema `preview:` (`preview.rs`), solo de las carpetas cuya vista se ha
  abierto.
- La página va en un `iframe` aislado (`sandbox="allow-scripts"`), sin acceso a la app ni a internet: lo
  remoto, como las fuentes de Google, no se carga.

## Abrir

- No se muestra lo que tiene un byte NUL o no es un archivo normal, lo que no es UTF-8, lo que pasa de 10 MB,
  lo que no existe y lo que no se puede leer por permisos. La pestaña dice «Este archivo no se puede mostrar»
  y el motivo.
- Se conservan la BOM y los finales de línea. Si un archivo los mezcla, al guardar se usan los más
  frecuentes.

## Guardar y conflictos

Antes de escribir se relee la huella del archivo y se compara con la que se leyó. Si no coincide, no se
escribe y se pregunta:

| Opción | Qué hace |
| --- | --- |
| «Cancelar» (primera y con el foco) | Nada |
| «Cargar el del disco» | Cambia el texto propio por el del disco. Si este no se puede mostrar, se conserva el propio |
| «Sobrescribir» | Escribe el propio |

- La huella es la longitud y un FNV-1a de 64 bits de los bytes (`"<bytes>-<hex>"`).
- Los guardados van en una cola, uno detrás de otro. El texto sin guardar se conserva antes de escribir y
  solo se borra si el guardado sale bien. Lo tecleado mientras se guarda sigue contando como cambio.
- Si falla, la pestaña sigue con cambios y se dice por qué.
- Se escribe sobre el propio archivo (en un enlace, sobre su destino). Se crean las carpetas que falten. Un
  archivo de solo lectura no se pisa.
- Si el archivo se borró, `Ctrl + S` lo vuelve a crear.
- `Ctrl + S` sin cambios propios no escribe: relee el archivo.
- Al guardar, el mismo archivo abierto sin cambios en otro proyecto se actualiza.

## Al volver a la ventana

Se releen, sin cambios propios, solo las pestañas que ya se han mostrado desde que se abrió la app, y se
cierra la de los archivos borrados. Los que tienen cambios no se tocan, ni las pestañas de un proyecto que no
se encuentra.

## Al cerrar y reabrir

- Al cerrar la ventana se espera a los guardados en curso y se escriben los textos pendientes, con un tope de
  3 s (`data/storage/app-closing.ts`). No se pregunta nada.
- Al reabrir vuelven las pestañas de cada proyecto, la activa y los textos sin guardar, con su punto y su
  huella: si el archivo cambió mientras tanto, al guardar salta el conflicto.
- Del disco solo se lee la pestaña que se ve; las demás, al activarlas.
- Si al leer una pestaña su archivo ya no existe: sin cambios propios se cierra; con cambios se queda, y
  `Ctrl + S` lo crea.
- Las pestañas de un proyecto que no se encuentra se conservan, con sus textos.
- Si el proceso muere, se puede perder lo tecleado en el último segundo.

## Textos sin guardar

- Cada uno es un JSON en `drafts/`, dentro de la [carpeta de datos](../../overview.md#datos): proyecto,
  ruta, huella del original y texto. Hay uno por proyecto y archivo.
- Se escribe en un temporal que luego se renombra. En Linux la carpeta es privada (`0700`).
- Se escriben como mucho 800 ms después de la primera tecla pendiente, y
  [al cerrar la ventana](#al-cerrar-y-reabrir).
- Se borran al guardar, al descartar, al deshacer hasta lo guardado y al quitar su proyecto. `closeTab` y
  `removeProject` no los borran: lo hace quien los llama.
- Uno dañado se aparta con otro nombre y se avisa. Si no se pueden leer o escribir, se avisa.

### Textos huérfanos

Son los que no tienen pestaña. Solo se borran al arrancar, y solo si `data.json` se ha leído entero y en la
carpeta de datos no hay ningún `data.damaged-*`. En cualquier duda se conservan:

| Al arrancar | Qué pasa |
| --- | --- |
| `data.json` dañado o de una versión más nueva | Se [aparta](../../overview.md#datos) como `data.damaged-*` |
| Falta, o se descartan proyectos o pestañas al leerlo | Si hay huérfanos, se deja un `data.damaged-*` como marca (copia del archivo, o vacío si falta) |
| No se puede leer | No se borra ni se guarda nada |

Mientras exista un `data.damaged-*` no se limpia (`has_set_aside_data` y `copy_data_file_aside`, en
`data_file.rs`).

## Cursor y selección en WebKitGTK

| Fallo | Arreglo |
| --- | --- |
| La memoria sube a varios GB si se escribe con el cursor fuera de la vista | `revealCursor` lo trae antes (`cursor-visibility.ts`) |
| El cursor cambia de columna al moverse por líneas sin pintar | `cursor-visibility.ts`. La causa está en `posAtCoordsImprecise` de `@codemirror/view` 6.44.5: revisar al actualizarlo |
| Al perder el foco, la selección seguía puesta y teclear en otro sitio escribía en el archivo | El editor la suelta (`selection-release.ts`) |

## Medidas y pruebas

En pantalla virtual (Xvfb):

- Un TypeScript de 50.000 líneas se ve en 121 ms.
- Memoria: 165 MB al arrancar, 220–230 MB con ese archivo y un pico de 486 MB recorriéndolo.

Sin probar en Wayland real, en Windows, con un IME, con teclas muertas ni con un lector de pantalla.

## Decisiones

- **2026-12-26** · En Markdown se edita también con formato, reescribiendo solo lo que se toca.
  *Por qué:* un agente y la persona comparten el archivo, y reformatearlo entero llena el diff de ruido.
- **2026-12-26** · La vista previa de HTML va aislada y sin red. No es un navegador.
  *Por qué:* ejecuta scripts de archivos que puede haber escrito un agente.
- **2026-12-24** · Se guarda solo con `Ctrl + S`.
  *Por qué:* guardar solo podría pisar lo que está cambiando un agente.
- **2026-12-24** · Antes de escribir se compara la huella del archivo con la que se leyó, y si cambió se
  pregunta.
  *Por qué:* un agente puede haberlo modificado.
- **2026-12-24** · El cálculo de la huella no se cambia sin migrar los textos sin guardar.
  *Por qué:* va guardada con ellos, y todos darían conflicto.
- **2026-12-24** · Se escribe sobre el propio archivo, sin temporal y renombrado.
  *Por qué:* así se conservan enlaces, permisos y propietario. A cambio, un corte puede truncarlo.
- **2026-12-24** · Lo que no se ha guardado se conserva aparte con su huella y vuelve al reabrir, sin
  preguntar al cerrar la app.
  *Por qué:* un cierre brusco no avisa, y así el conflicto se sigue detectando.
- **2026-12-24** · Los textos huérfanos solo se borran sin ninguna duda sobre `data.json`.
  *Por qué:* un texto sin guardar borrado no se recupera.
- **2026-12-24** · Antes de escribir en el editor se trae el cursor a la vista.
  *Por qué:* si no, WebKitGTK sube la memoria a varios GB.
