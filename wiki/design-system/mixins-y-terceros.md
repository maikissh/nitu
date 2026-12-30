---
description: "Mixins de SASS y estilos de librerías de terceros."
---

# Mixins de SASS y estilos de librerías de terceros

## Mixins

En `s01_utilities/_mixins.scss`, para lo que comparten varios bloques.

| Mixin | Qué hace |
| --- | --- |
| `marked-row($marker-color, $background)` | Fila con barra al inicio, esquinas redondeadas y fondo |
| `control-radius` | El redondeo de botones, campos, buscadores, desplegables y pestañas |
| `floating-menu($x, $y, $padding)` | Caja flotante de un menú, en su posición: `context-menu`, `new-tab-menu` y la lista de `select` |
| `inset-outline` | Mete el contorno de foco hacia dentro |
| `logo-glow` | El resplandor de acento del logo: `welcome-intro` y `about-settings` |
| `focus-ring` | El contorno de foco, en la pieza que envuelve un control escondido |
| `icon-button($size)` | Botón cuadrado con el icono centrado |
| `virtual-content($count, $row-size)` | Contenedor con la altura de todas las filas de una lista virtualizada |
| `virtual-row($index, $row-size)` | Fila colocada en su sitio dentro de él |
| `checkbox` | La casilla de toda la app, dibujada a mano: en WebKitGTK la nativa saca la marca del cuadro |
| `reduce-motion` | Anula duraciones y escalas |
| `scale-tokens`, `theme-tokens` | Generan los tokens `--nt-sys-*` |

En WebKitGTK, al moverse con las flechas entre radios escondidos, `:focus-visible` no marca el nuevo. Por eso
`c-theme-picker`, `c-tray-picker` y `project-settings-list` ponen `--keyboard` al pulsar una tecla (lo quita el ratón) y usan
`focus-ring` con `:focus-within`.

## Estilos de terceros

`s02_vendor/_code-editor.scss` estila CodeMirror (`.cm-*`) y los colores del código (`.tok-*`, de
`classHighlighter`) solo con tokens: letra `numeric`, funciones `syntax-*` y selección con `text`. Al cambiar
de tema cambian solos. El tamaño de letra llega en `--code-editor-font-size`, con uno de los tokens `font-size-*`.
También los [errores subrayados](../features/editor/codigo-del-editor.md#errores-subrayados) y su cuadro, de `@codemirror/lint`
(`.cm-lintRange-*`, `.cm-lintPoint-*`, `.cm-tooltip` y `.cm-diagnostic*`), con `danger` los errores e `info` los avisos.

`s02_vendor/_code-diff.scss` añade lo del [diff](../features/changes/diff.md#diff): las líneas `.cm-diff-added` y
`.cm-diff-removed`, sus columnas de números y signo (`.cm-diff-column`, `.cm-diff-gutter-*`) y la fila plegada
(`.cm-diff-fold`).

`s02_vendor/_rich-text.scss` estila el [Markdown con formato](../features/editor/markdown.md)
(`.ProseMirror`), solo con tokens. El código en línea mide `0.9em`, en proporción al texto que lo
rodea; los bloques `pre`, 14 px. `.spelling-mistake` es el subrayado ondulado de la
[ortografía](../features/editor/ortografia.md#el-subrayado), con `danger`.

`s02_vendor/_terminal.scss` solo carga el CSS de xterm.js. `features/terminals/logic/` lee de los tokens sus
colores y la letra `numeric`, que va detrás de la [elegida](../features/terminals/pantalla.md#letra-y-tamaño).
