---
description: "El editor de código: opciones, errores subrayados y menú del clic derecho."
---

# Editor de código

CodeMirror 6, con números de línea, deshacer, línea activa y pares de llaves.

- El tamaño de letra, el ajuste de línea y la tabulación [se pueden cambiar](#opciones).
- Sin autocompletado ni cierre automático de llaves.
- `Tab` indenta, salvo [tras `F8`](#errores-subrayados). `Ctrl + M` alterna entre indentar y mover el foco.
- `Ctrl + F` abre la búsqueda, o la cierra si ya está abierta. Sale abajo (`editor-search-panel.ts`): el campo con distinguir mayúsculas, palabra completa
  y expresión regular dentro, anterior, siguiente y cerrar. Sustituir sale con la flecha de la izquierda.
- `Intro` va al siguiente y `Shift + Intro` al anterior. `Shift + F3` busca hacia atrás;
  `Ctrl + Shift + G` no, porque [muestra los cambios](../changes/lista.md#abrir-la-lista).
- Al cambiar de pestaña se conservan el deshacer, el cursor y la posición (en memoria).
- Lo que llega [del disco](guardado.md#cuando-cambia-en-el-disco) no vacía el deshacer ni entra en él.
- El lenguaje sale de la extensión (`editor-languages.ts`) y se carga al necesitarlo: TypeScript, JavaScript
  (también TSX y JSX), HTML con Angular, CSS, SCSS, Java, JSON, Markdown, XML y YAML. El resto, como texto.
- No se colorean los bloques `@if` y `@for` de Angular ni el código dentro de Markdown.
- Sus estilos, en el [catálogo](../../design-system/mixins-y-terceros.md#estilos-de-terceros).

## Opciones

Se eligen en [Ajustes](../settings/editor-y-terminales.md#editor) y se aplican a lo que ya está abierto, sin perder el deshacer, el
cursor ni lo que no está guardado.

- **Tamaño de letra** (14 px al empezar): solo el editor de código, también en los `.md` en modo código. No cambia
  el Markdown con formato ni la vista previa de las búsquedas. El [diff](../changes/diff.md#diff) usa también
  las tres opciones.
- **Ajuste de línea** (encendido): las líneas que no caben siguen debajo. Apagado, hay desplazamiento lateral.
- **Tabulación**: con «Predeterminada», el tabulador se ve a 4 y `Tab` mete 2 espacios. Con 2, 4 u 8, ese número
  es el ancho del tabulador y los espacios que mete `Tab`.

## Errores subrayados

Los [errores y avisos](../errors/servidor-de-lenguaje.md#servidor-de-lenguaje) del archivo (TypeScript, JavaScript, Angular, HTML, CSS, SCSS y Java), si su proyecto tiene la
búsqueda encendida y el [lenguaje está instalado](../errors/lenguajes.md#lenguajes-instalados). Solo en el editor de código: ni en el diff ni en la vista previa de las búsquedas.

- Van con un subrayado ondulado, rojo los errores y azul los avisos. Uno sin ancho (al final de una línea o en una línea vacía) se marca con un
  triángulo.
- Al pasar el ratón sale un cuadro con el mensaje y su código si lo tiene (`TS2322` o `NG8002`).
- `F8` marca el siguiente error o aviso, lo trae a la vista y abre su cuadro.
- El cuadro lleva «Enviar al agente», uno por cada error que enseñe, que
  [envía ese error](../errors/lista.md#enviar-al-agente), cierra el cuadro y deja el foco en el editor. `Ctrl + L`
  sigue mandando lo marcado.
- Con el teclado: tras `F8`, `Tab` pasa al botón en vez de indentar. En el botón, `Tab` pasa al siguiente o vuelve al
  editor (`Shift + Tab`, al anterior), y `Esc` vuelve.
- No entran en el deshacer ni marcan el archivo como sin guardar, y se mueven con el texto hasta la respuesta
  siguiente. Están puestos aunque la pestaña no se vea.

## Menú del clic derecho

Sobre el texto (también con `Shift + F10` o la tecla de menú): «Cortar», «Copiar», «Pegar» y «Enviar al
agente». Sin nada marcado, «Cortar» y «Copiar» no hacen nada.

«Pegar» pone el texto plano del portapapeles, que lee [Rust](../../rust/portapapeles.md); si falla, sale un aviso
sobre el texto.

«Enviar al agente», o `Ctrl + L`, manda lo marcado ([cómo](../terminals/enviar.md#enviar-al-agente)).
También lo tienen [Markdown con formato](markdown.md#menú-del-clic-derecho) y el [diff](../changes/diff.md#enviar-al-agente),
cada uno con su menú. La vista previa no.
