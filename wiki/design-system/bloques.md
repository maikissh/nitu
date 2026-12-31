---
description: "Bloques c- sin componente Angular."
---

# Bloques

| Bloque | Qué es | Elementos y modificadores |
| --- | --- | --- |
| `c-choice` | Casilla o radio nativo con su texto, del ancho de ambos (`--card` ocupa la fila) | `__control`, `__state` (al final, en apoyo), `--card` (tarjeta con borde), `--large` (grande, y se eleva al pasar) |
| `c-code` | Una ruta o una rama dentro de un texto, en letra `numeric` | `--block` (en su propia línea) |
| `c-code-sample` | Muestra de código o de terminal. Sin indicar letra, la `numeric` | `__keyword` |
| `c-detail-row` | Fila de un nombre y su dato, en los extremos | `--separated` (línea debajo y más alto) |
| `c-empty` | Estado vacío o aviso de una lista: icono en un círculo, título, texto y botón, centrados | `__icon`, `__title`, `__text`, `__actions` (botones en fila), `__command` (recuadro de una orden y su botón), `__code` (la orden), `--done` (icono en acento) |
| `c-zoom-badge` | Aviso translúcido con el porcentaje del zoom (`__label`, `__value`) | |
| `c-field` | Campo de texto a todo el ancho | |
| `c-key` | Una tecla o combinación | `--on-accent` (borde del color del texto, dentro de un botón primario) |
| `c-notice` | Aviso | `__icon`, `__text`, `--floating` (flota sobre la pantalla), `--strip` (franja baja dentro de una vista; en poco ancho salta de línea), `--corner` (con `--floating`, abajo a la derecha en vez de centrado), `--done` (icono en `accent`, para lo que ha salido bien), `--neutral` (borde normal e icono en apoyo, para lo que solo informa) |
| `c-onboarding-card` | Envuelve una tarjeta de los pasos de la primera apertura: icono grande | |
| `c-panel` | Tarjeta de un bloque del espacio de trabajo | `__header`, `__body`, `__title`, `--column`, `--active` (borde con detalle `accent`) |
| `c-range` | Barra: `input` `range` nativo con su valor al lado | `__control`, `__value` |
| `c-search-field` | Campo de búsqueda con lupa | `__icon`, `__input` |
| `c-disclosure` | Apartado plegable sobre `details`, cerrado al empezar y con la flecha que gira | `__summary`, `__arrow`, `__content`. La animación se anula al reducir animaciones |
| `c-footnote` | Aviso breve y discreto, centrado, con enlaces sin subrayar | `__link` |
| `c-setting-row` | Fila de un ajuste: nombre (y explicación) a la izquierda y control a la derecha | `__text`, `__name`, `__help` (`--reserved`, guarda su línea aunque esté vacía), `__command` (letra de código), `__control` (`--field`, para un campo), `__value`, `--stacked` (el control debajo del nombre), `--compact` (más baja), `--disabled`. Si es un enlace (`a`), va sin subrayar y cambia de fondo al pasar. |
| `c-settings-group` | Tarjeta de filas de ajuste, con título opcional | `__title`, `__card` |
| `c-stage` | Fondo de la primera apertura, como el de la web: rejilla y brillo de acento | |
| `c-switch` | Interruptor: `input` `checkbox` nativo con `role="switch"`. Solo en Ajustes; el resto usa la casilla | `--always-moves` (se anima aunque las animaciones estén reducidas). Con `disabled` se atenúa |
| `c-tag` | Etiqueta redondeada de texto de apoyo, como la de si un agente está instalado | |
| `c-theme-picker` | Los temas como radios con miniatura | `__option` (`--selected`), `__preview` (`--dark`, `--light`, `--system`), `__block`, `__name`, `--keyboard` (contorno de foco al usar el teclado) |
| `c-tray-picker` | Los iconos de la bandeja como radios: azulejos cuadrados con la imagen, la elegida con un aro | `__option` (`--selected`), `__icon`, `--keyboard` |
| `c-title` | Título con la letra de marca | |
| `c-view-header` | Cabecera de una vista del centro, con la ruta: editor y diff | `__path`, `__path-text` |

Tokens propios: `--detail-row-padding-block` y `--detail-row-padding-block-separated` en `c-detail-row`;
`--setting-row-field-inline-size` en `c-setting-row`; `--code-sample-font-family` y `--code-sample-font-size` en `c-code-sample`; `--switch-inline-size`, `--switch-block-size`,
`--switch-thumb-size`, `--switch-background`, `--switch-background-checked`, `--switch-border-color`,
`--switch-border-color-checked`, `--switch-thumb-color` y `--switch-thumb-color-checked` en `c-switch`; y
`--theme-picker-preview-block-size` en `c-theme-picker`, cuyas miniaturas toman los colores de `$colors-dark` y
`$colors-white`, para verse igual con cualquier tema.
