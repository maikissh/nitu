---
description: "Catálogo de estilos y piezas comunes: colores, bloques, layouts, utilidades y componentes de shared/."
---

# Sistema de diseño

El catálogo de lo que existe en `src/styles/` y `src/app/shared/`. Las reglas para usarlo y ampliarlo, en
[styles.md](../schema/arch/styles.md).

## Temas y letras

- El tema va en `data-theme` de `<html>`: `dark`, `light` o `system` (sigue a `prefers-color-scheme`). Sin
  atributo, oscuro. Lo pone `ThemeApplier`.
- Barras de desplazamiento finas en toda la app (`s03_base/_scrollbars.scss`); la de las pestañas, más fina todavía.
- Fuentes dentro de la app (`public/fonts/`, `woff2` con sus licencias): `body` Figtree, `display` Liberation
  Mono (título) y `numeric` JetBrains Mono. Solo para la [intro](features/settings/index.md#primera-apertura):
  `fira` Fira Code, `cascadia` Cascadia Code, `plex` IBM Plex Mono, `hack` Hack, `source` Source Code Pro, `space` Space
  Mono, `ubuntu` Ubuntu Mono, `vt` VT323, `victor` Victor Mono e `inconsolata` Inconsolata.
- Todos los diálogos entran y salen igual: suben un poco, crecen y aparecen, y al cerrar hacen lo
  contrario (300 ms, `s04_components/_dialog.scss`). Para la salida, `shared/dialog` deja una copia inerte
  (`dialog--leaving`) que se desvanece sin retener el foco.
- Con «reducir movimiento», del sistema o de [Ajustes](features/settings/index.md#reducir-animaciones)
  (`:root.reduce-motion`), `duration-*` vale 0 y `scale-*` vale 1 (mixin `u.reduce-motion`). `duration-kept-*` no
  cambia.
- El cambio de tema elegido en Ajustes abre el nuevo en un círculo: animación global `nt-theme-reveal`
  (`s03_base/_motion.scss`), con `duration-6` y `easing-gentle`. El centro y el radio llegan en `--theme-reveal-x`,
  `--theme-reveal-y` y `--theme-reveal-radius`.
- Todo lo que recibe el foco por teclado lleva un contorno `accent` (`s03_base/_reset.scss`).

## Funciones de color

Tokens `--nt-sys-color-<función>`. Definidas en `_variables.scss`.

| Función | Para qué | Oscuro | Claro |
| --- | --- | --- | --- |
| `background` | Fondo de la ventana | `black` | `neutral` 9 |
| `surface` | Fondo de piezas sobre la ventana | `neutral` 1 | `white` |
| `surface-raised` | Selección y paso del ratón | `neutral` 2 | `neutral` 7 |
| `border` | Bordes | `neutral` 3 | `neutral` 6 |
| `scrim` | Velo detrás de un diálogo | `black` | `black` |
| `text` | Texto | `neutral` 8 | `neutral` 1 |
| `text-secondary` | Texto de apoyo | `neutral` 5 | `neutral` 4 |
| `accent` | Detalle verde, foco y acción principal | `green` 5 | `green` 3 |
| `on-accent` | Texto sobre `accent` | `black` | `white` |
| `warning` | Lo modificado sin commit | `amber` 7 | `amber` 3 |
| `danger` | Errores, fallos de la app y lo borrado en la lista de cambios | `red` 7 | `red` 5 |
| `info` | Los [avisos](features/errors/index.md#html-css-y-scss) de CSS: editor, lista, árbol y pestaña | `blue` 7 | `blue` 4 |
| `diff-added` | Fondo de las líneas añadidas del diff, mezclado con `surface` | `green` 5 | `green` 4 |
| `diff-removed` | Fondo de las líneas quitadas del diff, mezclado con `surface` | `red` 7 | `red` 5 |
| `agent-claude` | El logo de Claude, con la gama `orange` | `orange` 5 | `orange` 5 |

Las de los proyectos, para el [icono de cada uno](features/projects/index.md#color-e-icono). Sobre los fondos de
la lista dan al menos 4,16:1 en claro y 4,61:1 en oscuro:

| Función | Oscuro | Claro |
| --- | --- | --- |
| `project-green` | `green` 5 | `green` 3 |
| `project-blue` | `blue` 6 | `blue` 4 |
| `project-cyan` | `cyan` 6 | `cyan` 4 |
| `project-magenta` | `magenta` 6 | `magenta` 4 |
| `project-amber` | `amber` 6 | `amber` 3 |
| `project-orange` | `orange` 5 | `orange` 4 |

Las de sintaxis, para el código. Van en verdes y grises, sin rojo:

| Función | Oscuro | Claro |
| --- | --- | --- |
| `syntax-keyword` | `green` 5 | `green` 3 |
| `syntax-string` | `green` 7 | `green` 2 |
| `syntax-number` | `green` 6 | `green` 3 |
| `syntax-type` | `green` 8 | `green` 2 |
| `syntax-property` | `green` 9 | `green` 1 |
| `syntax-comment` | `neutral` 5 | `neutral` 4 |
| `syntax-comment-raised` (en la línea activa y en las cambiadas del diff) | `neutral` 5 | `neutral` 1 |

Las de la terminal (los 16 colores ANSI y la selección), con las gamas `blue`, `magenta` y `cyan` además de las
anteriores. Fondo y texto son `surface` y `text`.

| Función | Oscuro | Claro |
| --- | --- | --- |
| `terminal-black` | `neutral` 4 | `neutral` 1 |
| `terminal-red` | `red` 6 | `red` 4 |
| `terminal-green` | `green` 5 | `green` 3 |
| `terminal-yellow` | `amber` 6 | `amber` 3 |
| `terminal-blue` | `blue` 6 | `blue` 4 |
| `terminal-magenta` | `magenta` 6 | `magenta` 4 |
| `terminal-cyan` | `cyan` 6 | `cyan` 4 |
| `terminal-white` | `neutral` 6 | `neutral` 5 |
| `terminal-bright-black` | `neutral` 5 | `neutral` 4 |
| `terminal-bright-red` | `red` 7 | `red` 5 |
| `terminal-bright-green` | `green` 6 | `green` 4 |
| `terminal-bright-yellow` | `amber` 7 | `amber` 4 |
| `terminal-bright-blue` | `blue` 7 | `blue` 5 |
| `terminal-bright-magenta` | `magenta` 7 | `magenta` 5 |
| `terminal-bright-cyan` | `cyan` 7 | `cyan` 5 |
| `terminal-bright-white` | `white` | `neutral` 4 |
| `terminal-selection` | `neutral` 3 | `neutral` 6 |

En el tema claro, `text-secondary` sobre `surface-raised` da 4,47:1 y no llega a AA: ahí se usa `text`.

## Bloques

| Bloque | Qué es | Elementos y modificadores |
| --- | --- | --- |
| `c-choice` | Casilla o radio nativo con su texto | `__control`, `__state` (al final, en apoyo), `--card` (tarjeta con borde), `--large` (grande, y se eleva al pasar) |
| `c-code-sample` | Muestra de código o de terminal. Sin indicar letra, la `numeric` | `__keyword` |
| `c-detail-row` | Fila de un nombre y su dato, en los extremos | `--separated` (línea debajo y más alto) |
| `c-empty` | Estado vacío o aviso de una lista: icono en un círculo, título, texto y botón, centrados | `__icon`, `__title`, `__text`, `--done` (icono en acento) |
| `c-zoom-badge` | Aviso translúcido con el porcentaje del zoom (`__label`, `__value`) | |
| `c-field` | Campo de texto a todo el ancho | |
| `c-key` | Una tecla o combinación | |
| `c-notice` | Aviso | `__icon`, `__text`, `--floating` (flota sobre la pantalla), `--strip` (franja baja dentro de una vista; en poco ancho salta de línea), `--done` (icono en `accent`, para lo que ha salido bien), `--neutral` (borde normal e icono en apoyo, para lo que solo informa) |
| `c-onboarding-card` | Envuelve una tarjeta de los pasos de la primera apertura: icono grande y entrada escalonada | |
| `c-panel` | Tarjeta de un bloque del espacio de trabajo | `__header`, `__body`, `__title`, `--column`, `--active` (borde con detalle `accent`) |
| `c-range` | Barra: `input` `range` nativo con su valor al lado | `__control`, `__value` |
| `c-search-field` | Campo de búsqueda con lupa | `__icon`, `__input` |
| `c-select` | Desplegable: `select` nativo con su flecha | `__control`, `__arrow`, `--wide` (más ancho). Con `disabled` se atenúa |
| `c-setting-row` | Fila de un ajuste: nombre (y explicación) a la izquierda y control a la derecha | `__text`, `__name`, `__help`, `__control` (`--field`, para un campo), `__value`, `--disabled` |
| `c-settings-group` | Tarjeta de filas de ajuste, con título opcional | `__title`, `__card` |
| `c-stage` | Fondo de la primera apertura, como el de la web: rejilla y brillo de acento | |
| `c-switch` | Interruptor: `input` `checkbox` nativo con `role="switch"`. Solo en Ajustes; el resto usa la casilla | `--always-moves` (se anima aunque las animaciones estén reducidas). Con `disabled` se atenúa |
| `c-tag` | Etiqueta redondeada de texto de apoyo: «Próximamente», si un agente está instalado | |
| `c-theme-picker` | Los temas como radios con miniatura | `__option` (`--selected`), `__preview` (`--dark`, `--light`, `--system`), `__block`, `__name`, `--keyboard` (contorno de foco al usar el teclado) |
| `c-title` | Título con la letra de marca | |
| `c-view-header` | Cabecera de una vista del centro, con la ruta: editor y diff | `__path`, `__path-text` |

Tokens propios: `--detail-row-padding-block` y `--detail-row-padding-block-separated` en `c-detail-row`;
`--setting-row-field-inline-size` en `c-setting-row`; `--code-sample-font-family` y `--code-sample-font-size` en `c-code-sample`; `--switch-inline-size`, `--switch-block-size`,
`--switch-thumb-size`, `--switch-background`, `--switch-background-checked`, `--switch-border-color`,
`--switch-border-color-checked`, `--switch-thumb-color` y `--switch-thumb-color-checked` en `c-switch`; y
`--theme-picker-preview-block-size` en `c-theme-picker`, cuyas miniaturas toman los colores de `$colors-dark` y
`$colors-white`, para verse igual con cualquier tema.

## Bloques de componente

| Bloque | Elementos y modificadores | Tokens propios |
| --- | --- | --- |
| `agent-status-mark` | `--working` (gira), `--asking`, `--done`, `--failed` | `--agent-status-mark-color-working`, `--agent-status-mark-color-asking`, `--agent-status-mark-color-done`, `--agent-status-mark-color-failed` |
| `button` | El aspecto de todos los botones. `--primary`, `--icon` (solo un icono, sin fondo ni borde), `--row` (fila de un menú o una lista), `--tab` (dentro de una pestaña), `--mode` (opción de un grupo), `--selected`, `--large`, `--wide`, `--even` (mismo ancho para dos botones juntos). Con `disabled` o `aria-disabled` se ve desactivado. `__badge` es un número en la esquina | `--button-background` (`-hover`, `-selected`, `-primary`, `-primary-hover`), `--button-color` (`-hover`, `-selected`, `-primary`), `--button-border-color` (`-selected`), `--button-padding`, `--button-gap` |
| `empty-zone` | Botones de una zona sin pestañas, en una columna del mismo ancho | |
| `welcome-intro` | `__logo`, `__heading`, `__title`, `__name` (un modificador por letra), `__motto`, `__start` | |
| `editor-view` | `__modes` | |
| `markdown-editor` | `__toolbar`, `__separator`, `__page` | |
| `file-preview` | `__page` | |
| `image-view` | `__canvas`, `__canvas--zoomed`, `__canvas--last`, `__picture` | |
| `changes-list` | `__content`, `__row` (`--selected`, `--modified`, `--new`, `--deleted`), `__name`, `__folder`, `__lines`, `__change` | `--changes-list-background-hover`, `--changes-list-background-selected`, `--changes-list-color`, `--changes-list-color-secondary`, `--changes-list-color-modified`, `--changes-list-color-new`, `--changes-list-color-deleted`, `--changes-list-marker-color-selected`, `--changes-list-row-size` |
| `errors-list` | `__content`, `__row` (`--error`, `--selected`), `__name` (`--warnings`), `__severity` (`--warning`), `__secondary`, `__message`, `__count` (`--warnings`), `__line` | `--errors-list-background-hover`, `--errors-list-background-selected`, `--errors-list-color`, `--errors-list-color-errors`, `--errors-list-color-secondary`, `--errors-list-color-warnings`, `--errors-list-marker-color-selected`, `--errors-list-row-size` |
| `language-question` | `__text`. Pregunta con dos botones, pegada abajo de lo que se desplaza | `--language-question-background`, `--language-question-border-color` |
| `issues-list` | `__item` (`--selected`), `__row` (`--issue`), `__group`, `__title`, `__secondary`, `__column`, `__detail`, `__body` | `--issues-list-background-hover`, `--issues-list-background-selected`, `--issues-list-color`, `--issues-list-color-secondary`, `--issues-list-marker-color-selected`, `--issues-list-row-size` |
| `issue-board-dialog` | `__boards`, `__field`, `__column` | |
| `issue-form` | `__field`, `__kinds`, `__body` | |
| `context-menu` | `__item` (`--separated`, con línea de lado a lado; `--danger`), `__label`, `__shortcut`. Con `disabled` se atenúa | `--context-menu-item-background-hover`, `--context-menu-color-secondary` |
| `dialog` | `--onboarding` (pasos de la primera apertura: a toda la ventana, sin caja, sobre `c-stage`), `__back` (arriba a la izquierda), `__header` (título y X), `__title`, `__content`, `__actions`, `--flush` (sin margen interior, con la cabecera encima del contenido), `--large` (alto fijo; el contenido no se desplaza, lo hace lo de dentro), `--medium` (864 × 640 px, igual por dentro), `--full` (casi toda la ventana, igual por dentro) | `--dialog-inline-size`, `--dialog-inline-size-large`, `--dialog-margin-full`, `--dialog-block-size-large` |
| `editor-tabs` | `--background` (zona no activa), `--drop` (donde va a caer una pestaña); `__bar` (sin línea debajo: solo se ve, en verde, con `--drop`), `__list`, `__item` (`--active`, `--unsaved`, `--errors`, `--warnings`, `--dragged`, `--drop-before`, `--drop-after`), `__tab`, `__label`, `__folder`, `__mark`, `__close`. En una zona estrecha la lista pasa a su propia línea | `--editor-tabs-background-active`, `--editor-tabs-background-hover`, `--editor-tabs-close-background-hover`, `--editor-tabs-color`, `--editor-tabs-color-active`, `--editor-tabs-color-errors`, `--editor-tabs-color-hover`, `--editor-tabs-color-warnings`, `--editor-tabs-marker-color-active` |
| `file-search` | `__results`, `__row` (`--selected`), `__folder` | `--file-search-background-selected`, `--file-search-marker-color-selected` |
| `file-tree` | `--drop` (se va a soltar en la raíz), `--dragging`; `__content`, `__row` (`--cursor`, `--selected`, `--ignored`, `--message`, `--modified`, `--new`, `--errors`, `--warnings`, `--cut`, `--drop`, `--drop-inside`), `__marker`, `__field`, `__errors`, `__change`, `__ghost` (rótulo que sigue al puntero) | `--file-tree-background-hover`, `--file-tree-background-selected`, `--file-tree-color`, `--file-tree-color-errors`, `--file-tree-color-modified`, `--file-tree-color-new`, `--file-tree-color-secondary`, `--file-tree-color-warnings`, `--file-tree-indent`, `--file-tree-border-color-selected`, `--file-tree-row-size`, `--file-tree-ghost-x`, `--file-tree-ghost-y` |
| `icon` | `__drawing`, `--small`, `--claude` | |
| `agent-usage` | `__summary`, `__percent`, `__detail`, `__title`, `__window`, `__meter`, `__reset`, `__modes`, `__mode--active` | `--agent-usage-meter-color`, `--agent-usage-track-color` |
| `new-tab-menu` | `__list`, `__group` (`--icons`), `__option` (`--selected`, `--end`), `__label` | `--new-tab-menu-option-background-selected`, `--new-tab-menu-x`, `--new-tab-menu-y` |
| `project-list` | `__item` (`--dragged`, `--drop-before`, `--drop-after`), `__row` (`--selected`, `--missing`, `--collapsed`), `__title`, `__avatar`, `__fold` (`--closed`: pliega la tarjeta con animación), `__fold-content`, `__card`, `__mark`, `__remove` | `--project-list-background-hover`, `--project-list-avatar-color`, `--project-list-background-selected`, `--project-list-color`, `--project-list-color-secondary`, `--project-list-dragged-opacity`, `--project-list-drop-color`, `--project-list-remove-opacity`, `--project-list-remove-opacity-shown` |
| `project-settings-list` | `__project`, `__header`, `__avatar`, `__text`, `__name`, `__path`, `__choices`, `__choice` (`--selected`), `__dot` (`--none`), `--keyboard` (contorno de foco al usar el teclado) | `--project-settings-list-avatar-color`, `--project-settings-list-avatar-size`, `--project-settings-list-choice-background-hover`, `--project-settings-list-choice-border-color-selected`, `--project-settings-list-choice-size`, `--project-settings-list-dot-color` |
| `quick-command-form` | `__field`, `__command`, `__toggle`, `__advanced` (`--open`), `__scope` | |
| `quick-commands` | `__trigger`, `__run`, `__menu`, `__item`, `__option`, `__text`, `__command` | `--quick-commands-background-hover`, `--quick-commands-x`, `--quick-commands-y` |
| `resize-handle` | `--stacked` (entre dos bloques uno sobre otro) | `--resize-handle-line-color` |
| `search-panel` | `__modes`, `__mode` (`--active`), `__message`, `__results`, `__content`, `__row` (`--header`, `--line`, `--selected`), `__name`, `__folder`, `__line`, `__preview`, `__match` | `--search-panel-background-hover`, `--search-panel-background-selected`, `--search-panel-color`, `--search-panel-color-secondary`, `--search-panel-marker-color-selected`, `--search-panel-mode-border-color`, `--search-panel-mode-border-color-active`, `--search-panel-row-padding-start`, `--search-panel-row-padding-start-line`, `--search-panel-row-size` |
| `settings-dialog` | `__sections`, `__section` (`--selected`), `__section-icon`, `__scroll`, `__page`, `__title` | `--settings-dialog-background-hover`, `--settings-dialog-background-selected`, `--settings-dialog-color`, `--settings-dialog-color-hover`, `--settings-dialog-color-selected`, `--settings-dialog-icon-color-selected`, `--settings-dialog-page-inline-size`, `--settings-dialog-sections-inline-size` |
| `shortcut-list` | `--full` (a todo el ancho de su tarjeta, con líneas entre filas) | |
| `terminal-view` | `__host`, `__screen`, `__hint` | `--terminal-view-hint-background`, `--terminal-view-hint-color` |
| `zone-grid` | `__cell`, `__border` (`--stacked`); posición con `--zone-grid-x`, `-y`, `-width` y `-height` | `--zone-grid-gap` |

## Mixins

En `s01_utilities/_mixins.scss`, para lo que comparten varios bloques.

| Mixin | Qué hace |
| --- | --- |
| `marked-row($marker-color, $background)` | Fila con barra al inicio, esquinas redondeadas y fondo |
| `control-radius` | El redondeo de botones, campos, buscadores, desplegables y pestañas |
| `floating-menu($x, $y, $padding)` | Caja flotante de un menú, en su posición: `context-menu` y `new-tab-menu` |
| `inset-outline` | Mete el contorno de foco hacia dentro |
| `focus-ring` | El contorno de foco, en la pieza que envuelve un control escondido |
| `icon-button($size)` | Botón cuadrado con el icono centrado |
| `virtual-content($count, $row-size)` | Contenedor con la altura de todas las filas de una lista virtualizada |
| `virtual-row($index, $row-size)` | Fila colocada en su sitio dentro de él |
| `checkbox` | La casilla de toda la app, dibujada a mano: en WebKitGTK la nativa saca la marca del cuadro |
| `reduce-motion` | Anula duraciones y escalas |
| `scale-tokens`, `theme-tokens` | Generan los tokens `--nt-sys-*` |

En WebKitGTK, al moverse con las flechas entre radios escondidos, `:focus-visible` no marca el nuevo. Por eso
`c-theme-picker` y `project-settings-list` ponen `--keyboard` al pulsar una tecla (lo quita el ratón) y usan
`focus-ring` con `:focus-within`.

## Estilos de terceros

`s02_vendor/_code-editor.scss` estila CodeMirror (`.cm-*`) y los colores del código (`.tok-*`, de
`classHighlighter`) solo con tokens: letra `numeric`, funciones `syntax-*` y selección con `text`. Al cambiar
de tema cambian solos. El tamaño de letra llega en `--code-editor-font-size`, con uno de los tokens `font-size-*`.
También los [errores subrayados](features/editor/index.md#errores-subrayados) y su cuadro, de `@codemirror/lint`
(`.cm-lintRange-*`, `.cm-lintPoint-*`, `.cm-tooltip` y `.cm-diagnostic*`), con `danger` los errores e `info` los avisos.

`s02_vendor/_code-diff.scss` añade lo del [diff](features/changes/index.md#diff): las líneas `.cm-diff-added` y
`.cm-diff-removed`, sus columnas de números y signo (`.cm-diff-column`, `.cm-diff-gutter-*`) y la fila plegada
(`.cm-diff-fold`).

`s02_vendor/_terminal.scss` solo carga el CSS de xterm.js. `features/terminals/logic/` lee de los tokens sus
colores y la letra `numeric`, que va detrás de la [elegida](features/terminals/index.md#letra-y-tamaño).

## Layouts

| Layout | Para qué | Elementos y modificadores |
| --- | --- | --- |
| `l-app` | El marco: columna de al menos el alto de la ventana | `__notice` |
| `l-page` | Una página que ocupa el resto del marco, con sus márgenes | `--column`, `--fill` (no crece con su contenido), `--align-items-center`, `--justify-content-center`, `--padding-2`, `--gap-6` |
| `l-panels` | Dos laterales ajustables y un centro | `__area` (`--start`, `--end`), `__rail`, `__content` (`--hidden`), `__handle--hidden`, `--without-start`, `--without-end`; anchos con `--l-panels-start-size` y `--l-panels-end-size` |
| `l-stack` | Áreas superpuestas en el mismo hueco, con una a la vista | `__area` (`--hidden`, que conserva su estado) |
| `l-flex` | Caja flexible | `--wrap` (salta de línea), `--column`, `--fill`, `--align-items-center`, `--justify-content-center`, `--justify-content-space-between`, `--gap-2`, `--gap-3`, `--gap-6` |

## Utilidades

| Utilidad | Qué hace |
| --- | --- |
| `g--inline-size-16` | Ancho `size-16` |
| `g--color-text-secondary` | Texto de apoyo |
| `g--color-danger` | Texto de un fallo |
| `g--text-align-center` | Texto centrado |
| `g--font-size-2` | Letra pequeña |
| `g--truncate` | Una línea, cortada con puntos suspensivos |
| `g--sr-only` | Solo para lectores de pantalla |

## Componentes y piezas de `shared/`

| Pieza | Uso |
| --- | --- |
| `button` | `<button ntButton variant="primary">`. Variantes: `primary`, `icon`, `row`, `tab` y `mode`; `selected` marca la elegida. Sin `variant`, el normal. El bloque que lo contiene añade su elemento y solo cambia tokens `--button-*` y la colocación |
| `context-menu` | `<nt-context-menu [x] [y] [items] (chosen) (closed)>`. Cada `MenuItem` lleva icono y puede ir `separated`, `danger` o `disabled` (las flechas lo saltan), y enseñar su atajo en `shortcut` |
| `dialog` | `<dialog ntDialog heading="…" (closed)="…">`; los botones llevan `ntDialogActions`. Con `closeable`, una X arriba a la derecha que emite `closed` (Ajustes y Worktrees). Modal: se abre al crearse, se cierra con `Esc` y devuelve el foco |
| `icon` | `<nt-icon name="…">`: `arrow-right`, `bell`, `book`, `bot`, `braces`, `check`, `chevron-down`, `chevron-right`, `circle-alert`, `circle-check`, `circle-dot`, `claude`, `code`, `columns`, `copy`, `cut`, `database`, `duplicate`, `external-link`, `eye`, `file`, `file-braces`, `file-code`, `file-diff`, `file-plus`, `file-text`, `folder`, `folder-open`, `folder-plus`, `git-branch`, `globe`, `house`, `info`, `keyboard`, `lang-angular`, `lang-css`, `lang-html`, `lang-java`, `lang-javascript`, `lang-scss`, `lang-spring-boot`, `lang-typescript`, `list`, `list-checks`, `list-ordered`, `loader`, `markdown`, `message-question`, `opencode`, `package`, `palette`, `panel-left`, `panel-right`, `paste`, `pencil`, `play`, `plus`, `quote`, `refresh`, `rocket`, `rows`, `search`, `server`, `settings`, `star`, `terminal`, `trash`, `triangle-alert` o `x`. Es decorativo (`aria-hidden`). Su tamaño se cambia con `--icon-size` |
| `drag` | `DRAG_THRESHOLD`: los píxeles a partir de los que pulsar y mover es arrastrar, iguales en el árbol y en las pestañas |
| `list-window` | Listas virtualizadas: `visibleIndexes` (qué filas pintar), `scrollTopShowing` (dejar una a la vista) y `anchoredScrollTop` (conservar la posición si cambian las filas) |
| `resize-handle` | `<div ntResizeHandle label="…" [size] [min] [max]>`, en %. `reversed` si ajusta el bloque de su derecha; `stacked` si los separa en horizontal, y `[span]` la parte del padre que reparte. `(sizeChange)` mientras cambia y `(resized)` al soltar |
| `shortcut-list` | `<nt-shortcut-list />`: la lista de atajos con las teclas del sistema. Con `full`, ocupa todo el ancho |
| `shortcuts` | `SHORTCUTS`, `systemFor`, `formatShortcut` y `shortcutFor` (qué atajo es una pulsación). La única lista de atajos |
| `theme` | `ThemeApplier`: aplica el tema guardado antes de pintar y cuando cambia. Con `revealFrom(element)`, el siguiente cambio [se abre desde ese elemento](features/settings/index.md#tema) |
| `reduce-motion` | `ReduceMotionApplier`: pone la clase `reduce-motion` en `<html>` según el ajuste |

Los iconos son SVG de [Lucide](https://lucide.dev) copiados en `shared/icon/`, con su licencia al lado. Solo
los que se usan, sin el paquete. `claude` y `opencode` no son de Lucide: son los logos de cada agente, con su origen en
`shared/icon/LICENSE`. De los `lang-*`, los de TypeScript, JavaScript, HTML, CSS y Angular son sus logos; `lang-scss`,
`lang-java` y `lang-spring-boot` son de Lucide, porque sus logos están reservados o no admiten uso comercial.

Los avisos de datos o textos sin guardar que no se han podido cargar o conservar los pinta el marco
(`app.html`, con el texto de `app-load-problem.ts`).

- `c-loading`: línea de espera con un círculo que gira.
- `errors-card`: tarjetas del panel de errores (permiso y lenguajes que faltan).
- `languages-choice`: lenguajes en tres columnas.
- El cuadro de un error: mensaje, y debajo su código y «Enviar al agente».
