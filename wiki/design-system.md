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
  Mono (título) y `numeric` JetBrains Mono.
- Todos los diálogos entran y salen igual: suben un poco, crecen y aparecen, y al cerrar hacen lo
  contrario (200 ms, `s04_components/_dialog.scss`). Para la salida, `shared/dialog` deja una copia inerte
  (`dialog--leaving`) que se desvanece sin retener el foco.
- Con «reducir movimiento», `duration-*` vale 0 y `scale-*` vale 1 (mixin `u.reduce-motion`).
  `duration-kept-*` no cambia.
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
| `danger` | Errores y avisos | `red` 7 | `red` 5 |

Las de sintaxis, para el código. Van en verdes y grises, sin rojo:

| Función | Oscuro | Claro |
| --- | --- | --- |
| `syntax-keyword` | `green` 5 | `green` 3 |
| `syntax-string` | `green` 7 | `green` 2 |
| `syntax-number` | `green` 6 | `green` 3 |
| `syntax-type` | `green` 8 | `green` 2 |
| `syntax-property` | `green` 9 | `green` 1 |
| `syntax-comment` | `neutral` 5 | `neutral` 4 |
| `syntax-comment-raised` (en la línea activa) | `neutral` 5 | `neutral` 1 |

En el tema claro, `text-secondary` sobre `surface-raised` da 4,47:1 y no llega a AA: ahí se usa `text`.

## Bloques

| Bloque | Qué es | Elementos y modificadores |
| --- | --- | --- |
| `c-detail-row` | Fila de un nombre y su dato, en los extremos | `--separated` (línea debajo y más alto) |
| `c-zoom-badge` | Aviso translúcido con el porcentaje del zoom (`__label`, `__value`) | |
| `c-field` | Campo de texto a todo el ancho | |
| `c-key` | Una tecla o combinación | |
| `c-notice` | Aviso de error | `__icon`, `__text` |
| `c-panel` | Tarjeta de un bloque del espacio de trabajo | `__title`, `--column`, `--centered` |
| `c-search-field` | Campo de búsqueda con lupa | `__icon`, `__input` |
| `c-title` | Título con la letra de marca | |

Tokens propios: `--detail-row-padding-block` y `--detail-row-padding-block-separated` en `c-detail-row`.

## Bloques de componente

| Bloque | Elementos y modificadores | Tokens propios |
| --- | --- | --- |
| `button` | `--primary`, `--icon` (solo un icono, sin fondo ni borde) | `--button-background`, `--button-background-hover`, `--button-background-primary`, `--button-background-primary-hover`, `--button-border-color`, `--button-color`, `--button-color-primary` |
| `editor-view` | `__header`, `__path`, `__path-text`, `__modes` | |
| `markdown-editor` | `__toolbar`, `__separator`, `__page` | |
| `html-preview` | `__page` | |
| `context-menu` | `__item` (`--separated`, `--danger`) | `--context-menu-item-background-hover` |
| `dialog` | `__title`, `__content`, `__actions`, `--large` (alto fijo; el contenido no se desplaza, lo hace lo de dentro), `--full` (casi toda la ventana, igual por dentro) | `--dialog-inline-size`, `--dialog-inline-size-large`, `--dialog-margin-full`, `--dialog-block-size-large` |
| `editor-tabs` | `__list`, `__item` (`--active`, `--unsaved`), `__tab`, `__label`, `__folder`, `__mark`, `__close` | `--editor-tabs-background-active`, `--editor-tabs-background-hover`, `--editor-tabs-close-background-hover`, `--editor-tabs-color`, `--editor-tabs-color-active`, `--editor-tabs-color-hover`, `--editor-tabs-marker-color-active` |
| `file-search` | `__results`, `__row` (`--selected`), `__folder` | `--file-search-background-selected`, `--file-search-marker-color-selected` |
| `file-tree` | `__content`, `__row` (`--cursor`, `--selected`, `--ignored`, `--message`, `--modified`, `--new`), `__marker`, `__field`, `__change` | `--file-tree-background-hover`, `--file-tree-background-selected`, `--file-tree-color`, `--file-tree-color-modified`, `--file-tree-color-new`, `--file-tree-color-secondary`, `--file-tree-indent`, `--file-tree-marker-color-selected`, `--file-tree-row-size` |
| `icon` | `__drawing`, `--small` | |
| `project-list` | `__item` (`--dragged`, `--drop-before`, `--drop-after`), `__row` (`--selected`, `--missing`, `--collapsed`), `__title`, `__avatar`, `__card`, `__mark`, `__remove` | `--project-list-background-hover`, `--project-list-background-selected`, `--project-list-color`, `--project-list-color-secondary`, `--project-list-dragged-opacity`, `--project-list-drop-color`, `--project-list-remove-opacity`, `--project-list-remove-opacity-shown` |
| `resize-handle` | | `--resize-handle-line-color` |
| `search-panel` | `__modes`, `__mode` (`--active`), `__message`, `__results`, `__content`, `__row` (`--header`, `--line`, `--selected`), `__name`, `__folder`, `__line`, `__preview`, `__match` | `--search-panel-background-hover`, `--search-panel-background-selected`, `--search-panel-color`, `--search-panel-color-secondary`, `--search-panel-marker-color-selected`, `--search-panel-mode-border-color`, `--search-panel-mode-border-color-active`, `--search-panel-row-padding-start`, `--search-panel-row-padding-start-line`, `--search-panel-row-size` |
| `settings-dialog` | `__sections`, `__section` (`--selected`), `__page`, `__choice`, `__legend`, `__option`, `__radio` | `--settings-dialog-background-hover`, `--settings-dialog-background-selected`, `--settings-dialog-color`, `--settings-dialog-color-hover`, `--settings-dialog-color-selected`, `--settings-dialog-marker-color-selected`, `--settings-dialog-sections-inline-size` |
| `shortcut-list` | | |

## Mixins

En `s01_utilities/_mixins.scss`, para lo que comparten varios bloques.

| Mixin | Qué hace |
| --- | --- |
| `marked-row($marker-color, $background)` | Fila con barra al inicio, esquinas redondeadas y fondo |
| `inset-outline` | Mete el contorno de foco hacia dentro |
| `icon-button($size)` | Botón cuadrado con el icono centrado |
| `virtual-content($count, $row-size)` | Contenedor con la altura de todas las filas de una lista virtualizada |
| `virtual-row($index, $row-size)` | Fila colocada en su sitio dentro de él |
| `reduce-motion` | Anula duraciones y escalas |
| `scale-tokens`, `theme-tokens` | Generan los tokens `--nt-sys-*` |

## Estilos de terceros

`s02_vendor/_code-editor.scss` estila CodeMirror (`.cm-*`) y los colores del código (`.tok-*`, de
`classHighlighter`) solo con tokens: letra `numeric`, funciones `syntax-*` y selección con `text`. Al cambiar
de tema cambian solos.

## Layouts

| Layout | Para qué | Elementos y modificadores |
| --- | --- | --- |
| `l-app` | El marco: columna de al menos el alto de la ventana | `__notice` |
| `l-page` | Una página que ocupa el resto del marco, con sus márgenes | `--column`, `--fill` (no crece con su contenido), `--align-items-center`, `--justify-content-center`, `--padding-2`, `--gap-6` |
| `l-panels` | Dos laterales ajustables y un centro | `__area` (`--rail`), `__content` (`--hidden`), `--without-start`, `--without-end`; anchos con `--l-panels-start-size` y `--l-panels-end-size` |
| `l-flex` | Caja flexible | `--column`, `--fill`, `--align-items-center`, `--justify-content-space-between`, `--gap-2`, `--gap-3` |

## Utilidades

| Utilidad | Qué hace |
| --- | --- |
| `g--inline-size-16` | Ancho `size-16` |
| `g--color-text-secondary` | Texto de apoyo |
| `g--truncate` | Una línea, cortada con puntos suspensivos |
| `g--sr-only` | Solo para lectores de pantalla |

## Componentes y piezas de `shared/`

| Pieza | Uso |
| --- | --- |
| `button` | `<button ntButton variant="primary">`. Sin `variant`, el normal |
| `dialog` | `<dialog ntDialog heading="…" (closed)="…">`; los botones llevan `ntDialogActions`. Modal: se abre al crearse, se cierra con `Esc` y devuelve el foco |
| `icon` | `<nt-icon name="…">`: `chevron-down`, `chevron-right`, `code`, `copy`, `duplicate`, `external-link`, `pencil`, `trash`, `file`, `file-plus`, `folder-open`, `folder-plus`, `house`, `panel-left`, `panel-right`, `plus`, `refresh`, `search`, `settings`, `triangle-alert` o `x`. Es decorativo (`aria-hidden`) |
| `list-window` | Listas virtualizadas: `visibleIndexes` (qué filas pintar), `scrollTopShowing` (dejar una a la vista) y `anchoredScrollTop` (conservar la posición si cambian las filas) |
| `resize-handle` | `<div ntResizeHandle label="…" [size] [min] [max]>`, en %. `reversed` si ajusta el bloque de su derecha. `(sizeChange)` mientras cambia y `(resized)` al soltar |
| `shortcut-list` | `<nt-shortcut-list />`: la lista de atajos con las teclas del sistema |
| `shortcuts` | `SHORTCUTS`, `systemFor`, `formatShortcut` y `shortcutFor` (qué atajo es una pulsación). La única lista de atajos |
| `theme` | `ThemeApplier`: aplica el tema guardado antes de pintar y cuando cambia |

Los iconos son SVG de [Lucide](https://lucide.dev) copiados en `shared/icon/`, con su licencia al lado. Solo
los que se usan, sin el paquete.

Los avisos de datos o textos sin guardar que no se han podido cargar o conservar los pinta el marco
(`app.html`, con el texto de `app-load-problem.ts`).
