---
description: "Markdown con formato, vista previa de HTML, imágenes y PDF."
---

# Otras vistas

Encima del editor va una cabecera con la ruta del archivo, un botón para copiarla y «Actualizar», que vuelve a leer del disco sin tocar lo que no se ha guardado. Bajo ella sale, cuando toca, la
[franja de aviso](guardado.md#franja-de-aviso). En los `.md`, los `.html` y los `.svg` tiene a la derecha dos botones: código y la otra. Los `.md` se abren con
formato, y el que se deje en código se recuerda así, también tras cerrar la pestaña y la app (`codeFiles`). Los
`.svg` se abren como imagen y los `.html` en código; en los dos la elección dura mientras la app está abierta. Saltar a una línea desde las búsquedas enseña el código sin
cambiar lo recordado. Al renombrar o mover un archivo, conserva su vista.

## Markdown con formato

Se lee y se escribe sobre el texto ya formateado (Milkdown, `logic/markdown/markdown-document.ts`), con una barra para
texto normal, títulos, negrita, cursiva, tachado, código, listas, tareas y cita. Las casillas se marcan con un
clic. Comparte documento con el editor de código: guardar, conflictos y textos sin guardar son los mismos.

- `- [✅]` se ve como casilla marcada y `- [❌]` como casilla roja con una ✕. En el archivo siguen escritas así
  (`logic/markdown/marked-tasks.ts`). Un clic las deja pendientes (`[ ]`) y otro las vuelve a dar por hechas con
  `[✅]`, nunca con `[x]`, mientras no se vuelva a montar la vista.

- Solo se reescriben los bloques editados; el resto queda como estaba (`preserveSource`).
- La cabecera entre `---` no se muestra y se conserva.
- Las imágenes remotas no se cargan, las locales tampoco, y el código no lleva colores. Los enlaces no se abren.
- Mientras la pestaña está abierta, al volver a ella se ve por donde se dejó (`formattedScroll`, en memoria); es una posición
  aparte de la de la vista de código. Al cerrar la pestaña se empieza desde arriba.
- Si el archivo cambia en el disco, la vista se vuelve a montar: el cursor y el deshacer no se conservan.
- Al moverlo o renombrarlo se conservan el texto y la posición, pero no el deshacer ni el cursor.

- Un punto de lista vacío se guarda como `-` (`logic/markdown/empty-items.ts`), salvo donde cambiaría el texto.

## Vista previa de HTML

El archivo se ve como página, con sus scripts y sus CSS e imágenes del proyecto. Enseña lo guardado, y se
recarga al guardar, con «Actualizar» o cuando el propio archivo [cambia en el disco](guardado.md#cuando-cambia-en-el-disco)
(no por un cambio solo en sus CSS o imágenes).

- Rust sirve los archivos por el esquema `preview:` (`preview.rs`), solo de las carpetas cuya vista se ha
  abierto.
- El fondo es blanco (`page`) y el esquema claro, también con el tema oscuro, como en un navegador.
- La página va en un `iframe` aislado (`sandbox="allow-scripts"`), sin acceso a la app ni a internet: lo
  remoto, como las fuentes de Google, no se carga.

## Imágenes

- Los `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.avif`, `.bmp` e `.ico` se ven como imagen, ajustados a la
  zona. No tienen vista de código ni se editan, y no les afecta el límite de 10 MB.
- El clic (o `Intro`) amplía sobre el punto pulsado: ×2, ×4 y vuelta al tamaño ajustado.
  El puntero es una lupa con «+», o con «−» cuando el siguiente clic vuelve al tamaño ajustado.
  Lo ampliado se recorre con la rueda o las barras.
- Los `.svg` también se abren como imagen, que enseña lo guardado, y tienen el botón para ver y editar su código.
- Se sirven por `preview:`, como la vista previa de HTML, y se vuelven a pedir cuando el archivo
  [cambia en el disco](guardado.md#cuando-cambia-en-el-disco), al volver a la ventana y con «Actualizar».

## PDF

- Los `.pdf` se ven con el visor de la vista web (en Linux, el PDF.js de WebKitGTK), sin código ni edición. No les
  afecta el límite de 10 MB.
- Se sirven por `preview:` en un `iframe` sin `sandbox` y sin la política de la vista previa, que bloquearían el
  visor. Van con `nosniff`, para que nunca se interpreten como página.
- Con el foco dentro del visor, los atajos de Nitu no llegan.
- Sin probar en Windows.
