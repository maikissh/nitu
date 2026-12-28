---
description: "Editor: pestañas por proyecto y zona, colores del código, errores subrayados, menú del clic derecho, guardado, conflictos, cambios en el disco y textos sin guardar."
---

# Editor

Lo que se ve en una [zona](../projects/index.md#zonas) del centro cuando su pestaña activa es un archivo. La
barra de pestañas la comparte con las [terminales](../terminals/index.md) y el [diff](../changes/index.md#diff), y se ve aunque no haya ninguna. No tiene ruta propia. Los archivos se abren desde el [árbol](../files/index.md) o desde las
[búsquedas](../search/index.md), que además pueden llevar a una línea.

| Qué | Código |
| --- | --- |
| Pantalla | `src/app/features/editor/components/`: `editor-tabs`, `editor-view`, `code-editor` y `editor-questions` |
| Documentos, guardado y cierre | `src/app/features/editor/logic/` |
| Pestañas y textos sin guardar | `src/app/data/projects/tabs.ts` y `data/files/` |
| Disco | `src-tauri/src/text_file.rs` y `drafts.rs` |

## Pestañas

- Cada proyecto tiene las suyas, repartidas en sus [zonas](../projects/index.md#zonas), cada una con su
  barra y su pestaña activa ([datos](../projects/index.md#datos)). Abrir un archivo que ya tiene pestaña va a
  ella, también si está en otra zona: un archivo no se edita en dos sitios a la vez.
- Al [mover o renombrar](../files/index.md#lo-que-sigue-a-la-ruta-nueva) desde el árbol, la pestaña pasa a la ruta
  nueva sin cerrarse, esté o no a la vista: cambian el nombre, el icono, la cabecera y, con la extensión, los colores
  del código. Conserva su sitio, su zona, el texto sin guardar y, en el editor de código, el deshacer, el cursor y la
  posición. Si ya había una pestaña con la ruta de destino (de un archivo que ya no estaba), la sustituye.
- Se arrastran, y tienen un menú para [moverlas o dividir](../projects/index.md#zonas).
- Un Markdown creado desde el «+» que se cierra vacío va a la papelera (`newFiles` en los datos).
- El botón central sobre un archivo del árbol lo abre en una pestaña sin salir de la actual.
- Al final de la barra, «+» abre el [menú de pestaña nueva](../terminals/index.md#menú-). Lo que sigue sobre nombres y
  cambios sin guardar es de las de archivo.
- Cada una lleva icono, nombre, un punto si tiene cambios sin guardar (también dicho a los lectores de
  pantalla) y ✕, que solo se ve en la activa o al pasar el ratón. Si dos archivos se llaman igual, se añade lo justo de su carpeta; si no cabe, la carpeta se
  recorta antes que el nombre.
- La de [diff](../changes/index.md#diff), una por proyecto, se llama como su archivo, con el icono de cambios, y al
  pasar el ratón dice «Cambios: » y la ruta (los lectores de pantalla oyen «cambios»). Se mueve y se cierra como las
  demás, sin preguntar, y `Ctrl + S` no hace nada en ella. Sigue a su archivo si se mueve o se renombra; si se
  elimina, se queda.
- Las de agente llevan su logo y su [estado](../terminals/index.md#estado-y-avisos).
- La de un archivo con [errores](../errors/index.md) lleva el nombre en rojo, en cualquier zona, y los
  lectores de pantalla oyen «con errores». Con solo avisos, va en azul y oyen «con avisos». La de diff, no.
- Si no caben, la barra se desplaza (también con la rueda) y la activa queda a la vista.
- Al cerrar la activa pasa a la siguiente, o a la anterior si era la última.
- Cerrar una con cambios pregunta: «Cancelar», «No guardar» o «Guardar». Si guardar falla o hay conflicto, no
  se cierra.

| Con | Qué hace |
| --- | --- |
| `Ctrl + S` | Guardar la activa |
| `Ctrl + T` | Nueva terminal |
| `Ctrl + W` | Cerrar la activa |
| `Alt + 1…9` (Windows, `Ctrl`) | Ir a esa pestaña, si existe |
| `Shift + F10` o la tecla de menú, en la barra | Menú de la pestaña |
| `←` `→` `Inicio` `Fin`, en la barra | Moverse y activar |
| `Supr`, en la barra | Cerrar la pestaña con el foco |

La ✕ es solo para el ratón, y el botón central sobre una pestaña también la cierra. `Ctrl + S`, `Ctrl + W` y `Alt + 1…9` necesitan una
pestaña abierta, y ninguno de ellos ni `Ctrl + T` actúa con un diálogo delante. Todos actúan en la zona activa. Con el foco en una terminal,
`Ctrl + S` [es de la shell](../terminals/index.md#teclado-y-portapapeles).

## Editor de código

CodeMirror 6, con números de línea, deshacer, línea activa y pares de llaves.

- El tamaño de letra, el ajuste de línea y la tabulación [se pueden cambiar](#opciones).
- Sin autocompletado ni cierre automático de llaves.
- `Tab` indenta, salvo [tras `F8`](#errores-subrayados). `Ctrl + M` alterna entre indentar y mover el foco.
- `Ctrl + F` abre la búsqueda, o la cierra si ya está abierta. Sale abajo (`editor-search-panel.ts`): el campo con distinguir mayúsculas, palabra completa
  y expresión regular dentro, anterior, siguiente y cerrar. Sustituir sale con la flecha de la izquierda.
- `Intro` va al siguiente y `Shift + Intro` al anterior. `Shift + F3` busca hacia atrás;
  `Ctrl + Shift + G` no, porque [muestra los cambios](../changes/index.md#abrir-la-lista).
- Al cambiar de pestaña se conservan el deshacer, el cursor y la posición (en memoria).
- Lo que llega [del disco](#cuando-cambia-en-el-disco) no vacía el deshacer ni entra en él.
- El lenguaje sale de la extensión (`editor-languages.ts`) y se carga al necesitarlo: TypeScript, JavaScript
  (también TSX y JSX), HTML con Angular, CSS, SCSS, Java, JSON, Markdown, XML y YAML. El resto, como texto.
- No se colorean los bloques `@if` y `@for` de Angular ni el código dentro de Markdown.
- Sus estilos, en el [catálogo](../../design-system.md#estilos-de-terceros).

### Opciones

Se eligen en [Ajustes](../settings/index.md#editor) y se aplican a lo que ya está abierto, sin perder el deshacer, el
cursor ni lo que no está guardado.

- **Tamaño de letra** (14 px al empezar): solo el editor de código, también en los `.md` en modo código. No cambia
  el Markdown con formato ni la vista previa de las búsquedas. El [diff](../changes/index.md#diff) usa también
  las tres opciones.
- **Ajuste de línea** (encendido): las líneas que no caben siguen debajo. Apagado, hay desplazamiento lateral.
- **Tabulación**: con «Predeterminada», el tabulador se ve a 4 y `Tab` mete 2 espacios. Con 2, 4 u 8, ese número
  es el ancho del tabulador y los espacios que mete `Tab`.

### Errores subrayados

Los [errores y avisos](../errors/index.md#servidor-de-lenguaje) del archivo (TypeScript, JavaScript, Angular, HTML, CSS, SCSS y Java), si su proyecto tiene la
búsqueda encendida y el [lenguaje está instalado](../errors/index.md#lenguajes-instalados). Solo en el editor de código: ni en el diff ni en la vista previa de las búsquedas.

- Van con un subrayado ondulado, rojo los errores y azul los avisos. Uno sin ancho (al final de una línea o en una línea vacía) se marca con un
  triángulo.
- Al pasar el ratón sale un cuadro con el mensaje y su código si lo tiene (`TS2322` o `NG8002`).
- `F8` marca el siguiente error o aviso, lo trae a la vista y abre su cuadro.
- El cuadro lleva «Enviar al agente», uno por cada error que enseñe, que
  [envía ese error](../errors/index.md#enviar-al-agente), cierra el cuadro y deja el foco en el editor. `Ctrl + L`
  sigue mandando lo marcado.
- Con el teclado: tras `F8`, `Tab` pasa al botón en vez de indentar. En el botón, `Tab` pasa al siguiente o vuelve al
  editor (`Shift + Tab`, al anterior), y `Esc` vuelve.
- No entran en el deshacer ni marcan el archivo como sin guardar, y se mueven con el texto hasta la respuesta
  siguiente. Están puestos aunque la pestaña no se vea.

### Menú del clic derecho

Sobre el texto (también con `Shift + F10` o la tecla de menú): «Cortar», «Copiar», «Pegar» y «Enviar al
agente». Sin nada marcado, «Cortar» y «Copiar» no hacen nada.

«Enviar al agente», o `Ctrl + L`, manda lo marcado ([cómo](../terminals/index.md#enviar-al-agente)).
Está en el editor de código y en el [diff](../changes/index.md#enviar-al-agente), que tiene su propio menú: ni en
Markdown con formato ni en la vista previa.

## Otras vistas

Encima del editor va una cabecera con la ruta del archivo, un botón para copiarla y «Actualizar», que vuelve a leer del disco sin tocar lo que no se ha guardado. Bajo ella sale, cuando toca, la
[franja de aviso](#franja-de-aviso). En los `.md`, los `.html` y los `.svg` tiene a la derecha dos botones: código (la vista inicial) y la otra. En
los `.md` la elección se recuerda por archivo, también tras cerrar la pestaña y la app (`formattedFiles`); en los
demás, por pestaña mientras la app está abierta. Saltar a una línea desde las búsquedas enseña el código sin
cambiar lo recordado. Al renombrar o mover un archivo, conserva su vista.

### Markdown con formato

Se lee y se escribe sobre el texto ya formateado (Milkdown, `logic/markdown-document.ts`), con una barra para
texto normal, títulos, negrita, cursiva, tachado, código, listas, tareas y cita. Las casillas se marcan con un
clic. Comparte documento con el editor de código: guardar, conflictos y textos sin guardar son los mismos.

- Solo se reescriben los bloques editados; el resto queda como estaba (`preserveSource`).
- La cabecera entre `---` no se muestra y se conserva.
- Las imágenes remotas no se cargan, las locales tampoco, y el código no lleva colores. Los enlaces no se abren.
- Mientras la pestaña está abierta, al volver a ella se ve por donde se dejó (`formattedScroll`, en memoria); es una posición
  aparte de la de la vista de código. Al cerrar la pestaña se empieza desde arriba.
- Si el archivo cambia en el disco, la vista se vuelve a montar: el cursor y el deshacer no se conservan.
- Al moverlo o renombrarlo se conservan el texto y la posición, pero no el deshacer ni el cursor.

### Vista previa de HTML

El archivo se ve como página, con sus scripts y sus CSS e imágenes del proyecto. Enseña lo guardado, y se
recarga al guardar, con «Actualizar» o cuando el propio archivo [cambia en el disco](#cuando-cambia-en-el-disco)
(no por un cambio solo en sus CSS o imágenes).

- Rust sirve los archivos por el esquema `preview:` (`preview.rs`), solo de las carpetas cuya vista se ha
  abierto.
- La página va en un `iframe` aislado (`sandbox="allow-scripts"`), sin acceso a la app ni a internet: lo
  remoto, como las fuentes de Google, no se carga.

### Imágenes

- Los `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.avif`, `.bmp` e `.ico` se ven como imagen, ajustados a la
  zona. No tienen vista de código ni se editan, y no les afecta el límite de 10 MB.
- El clic (o `Intro`) amplía sobre el punto pulsado: ×2, ×4 y vuelta al tamaño ajustado.
  El puntero es una lupa con «+», o con «−» cuando el siguiente clic vuelve al tamaño ajustado.
  Lo ampliado se recorre con la rueda o las barras.
- Los `.svg` abren el código y tienen el botón de vista previa, que enseña lo guardado.
- Se sirven por `preview:`, como la vista previa de HTML, y se vuelven a pedir cuando el archivo
  [cambia en el disco](#cuando-cambia-en-el-disco), al volver a la ventana y con «Actualizar».

### PDF

- Los `.pdf` se ven con el visor de la vista web (en Linux, el PDF.js de WebKitGTK), sin código ni edición. No les
  afecta el límite de 10 MB.
- Se sirven por `preview:` en un `iframe` sin `sandbox` y sin la política de la vista previa, que bloquearían el
  visor. Van con `nosniff`, para que nunca se interpreten como página.
- Con el foco dentro del visor, los atajos de Nitu no llegan.
- Sin probar en Windows.

## Abrir

- Salvo las imágenes y los PDF, no se muestra lo que tiene un byte NUL o no es un archivo normal, lo que no es UTF-8, lo que pasa de 10 MB,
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
| «Cargar el del disco» | Cambia el texto propio por el del disco, y `Ctrl + Z` no lo recupera. Si este no se puede mostrar, se conserva el propio |
| «Sobrescribir» | Escribe el propio |

- La huella es la longitud y un FNV-1a de 64 bits de los bytes (`"<bytes>-<hex>"`).
- Los guardados van en una cola, uno detrás de otro, junto con los movimientos: lo que se guarde mientras se mueve va a
  la ruta nueva. El texto sin guardar se conserva antes de escribir y
  solo se borra si el guardado sale bien. Lo tecleado mientras se guarda sigue contando como cambio.
- Si falla, la pestaña sigue con cambios y se dice por qué.
- Se escribe sobre el propio archivo (en un enlace, sobre su destino). Se crean las carpetas que falten. Un
  archivo de solo lectura no se pisa.
- Si el archivo se borró, `Ctrl + S` lo vuelve a crear.
- `Ctrl + S` sin cambios propios no escribe: relee el archivo.
- Al guardar, el mismo archivo abierto sin cambios en otro proyecto se actualiza.

## Cuando cambia en el disco

Con la ventana delante, cada 2 s se mira la fecha y el tamaño (`stat_files`, sin leer el contenido) de los
archivos ya cargados del proyecto activo, estén o no a la vista, y solo se releen los que han cambiado. El
temporizador está en `editor-questions`. No se vigila el disco.

- No empieza una comprobación sin acabar la anterior, y va en la cola de guardados y movimientos.
- Guardar desde Nitu no cuenta como cambio de fuera.
- Sin cambios propios, el archivo se pone al día solo. En el editor de código se conservan el deshacer, el
  cursor, lo marcado y la posición, y no queda como sin guardar.
- Lo del disco se aplica por líneas enteras (`findLineChanges`, en `logic/text-change.ts`), en cambios
  separados. Con más de 1000 líneas de diferencia se aplica en un solo bloque.
- Un archivo que falta en dos comprobaciones seguidas, sin cambios propios, cierra su pestaña; si vuelve
  antes, se relee. Con cambios propios, la pestaña se queda. No poder mirarlo (permisos, por ejemplo) no
  cuenta como borrado.
- Las pestañas de un proyecto que no se encuentra no se tocan.

Al volver a la ventana y con «Actualizar» se releen, además, todos los ya cargados de todos los proyectos, sin
mirar la fecha, y los borrados sin cambios propios se cierran a la primera.

### Franja de aviso

Si el archivo tiene cambios sin guardar, no se toca. Si su contenido ya no es el que se leyó (un cambio de
fecha no basta), bajo la cabecera sale «Este archivo ha cambiado en el disco», en el editor de código y en
Markdown con formato. También sale si ha pasado a ser binario, a no ser UTF-8 o a pasar de 10 MB.

| Botón | Qué hace |
| --- | --- |
| «Cargar el del disco» | Lo mismo que en el [conflicto](#guardar-y-conflictos) al guardar |
| «Seguir con el mío» | Quita la franja hasta que el disco vuelva a cambiar. `Ctrl + S` sigue preguntando |

- Tras «Cargar el del disco», `Ctrl + Z` no recupera lo propio, y a veces una pulsación no hace nada visible.
- Tras los botones el foco vuelve al editor de código; en Markdown con formato, no.
- Desaparece al guardar o sobrescribir, si el disco vuelve a coincidir y si el archivo se borra.
- Deshacer todos los cambios propios con la franja puesta la quita y carga lo del disco.
- No quita el foco, y va en una región `role="status"` para los lectores de pantalla.
- En una zona estrecha ocupa dos filas.

## Al cerrar y reabrir

- Al cerrar la ventana se espera a los guardados en curso y se escriben los textos pendientes, con un tope de
  3 s (`data/storage/app-closing.ts`). No se pregunta nada.
- Al reabrir vuelven las pestañas de cada proyecto, la activa y los textos sin guardar, con su punto y su
  huella: si el archivo cambió mientras tanto, sale la [franja](#franja-de-aviso) y al guardar salta el
  conflicto.
- Del disco solo se leen las pestañas que se ven, una por zona; las demás, al activarlas.
- Si al leer una pestaña su archivo ya no existe: sin cambios propios se cierra; con cambios se queda, y
  `Ctrl + S` lo crea.
- Las pestañas de un proyecto que no se encuentra se conservan, con sus textos.
- Si el proceso muere, se puede perder lo tecleado en el último segundo.

## Textos sin guardar

- Cada uno es un JSON en `drafts/`, dentro de la [carpeta de datos](../../overview.md#datos): proyecto,
  ruta, huella del original y texto. Hay uno por proyecto y archivo.
- Al mover o renombrar pasan a la ruta nueva con su huella: primero se escribe el nuevo y luego se borra el viejo.
  Si en el destino ya hay un texto sin guardar, no se mueve y se avisa.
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

[Lo que cambia en el disco](#cuando-cambia-en-el-disco), probado en Nitu Beta: un cambio desde una terminal
(con `sed`), el deshacer, la franja en código y en Markdown con formato, borrar y recrear, y una imagen. En
reposo, unos 615 MB y un 1 % de CPU, estable.

La persona probó la fase 3 en Linux el 2026-12-27.

Sin probar en Windows, con un IME, con teclas muertas ni con un lector de pantalla.

## Decisiones

- **2026-12-26** · En Markdown se edita también con formato, reescribiendo solo lo que se toca.
  *Por qué:* un agente y la persona comparten el archivo, y reformatearlo entero llena el diff de ruido.
- **2026-12-26** · La vista previa de HTML va aislada y sin red. No es un navegador.
  *Por qué:* ejecuta scripts de archivos que puede haber escrito un agente.
- **2026-12-24** · Se guarda solo con `Ctrl + S`.
  *Por qué:* guardar solo podría pisar lo que está cambiando un agente.
- **2026-12-26** · Los archivos abiertos se comprueban cada 2 s por fecha y tamaño, y solo se releen si
  cambian. No se vigila el disco.
  *Por qué:* no pide otra dependencia y es lo que ya hace el árbol.
- **2026-12-26** · Lo que llega del disco no entra en el deshacer.
  *Por qué:* un `Ctrl + Z` de más y un guardado borrarían el trabajo del agente.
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
- **2026-12-26** · El tamaño de letra va de 2 en 2, sin valores intermedios.
  *Por qué:* son los de la escala de tokens. Para más está el zoom.

## Pendiente

- La vista previa de HTML en el tema oscuro puede pintar texto negro sobre fondo negro.
- En Markdown con formato, una lista vacía se guarda como `- <br />`.
