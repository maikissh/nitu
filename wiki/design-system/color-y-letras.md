---
description: "Temas, letras y funciones de color."
---

# Temas, letras y funciones de color

El catálogo de lo que existe en `src/styles/` y `src/app/shared/`. Las reglas para usarlo y ampliarlo, en
[styles.md](../../schema/arch/styles.md).

## Temas y letras

- El tema va en `data-theme` de `<html>`: `dark`, `light` o `system` (sigue a `prefers-color-scheme`). Sin
  atributo, oscuro. Lo pone `ThemeApplier`.
- Barras de desplazamiento finas en toda la app (`s03_base/_scrollbars.scss`); la de las pestañas, más fina todavía.
- Fuentes dentro de la app (`public/fonts/`, una carpeta por fuente con sus `woff2` y su licencia; el índice, en
  `LICENSES.md`): `body` Figtree, `display` Liberation
  Mono (título) y `numeric` JetBrains Mono. Solo para la [intro](../features/settings/primera-apertura.md#primera-apertura):
  `fira` Fira Code, `cascadia` Cascadia Code, `plex` IBM Plex Mono, `hack` Hack, `source` Source Code Pro, `space` Space
  Mono, `ubuntu` Ubuntu Mono, `vt` VT323, `victor` Victor Mono e `inconsolata` Inconsolata.
- Todos los diálogos entran y salen igual: suben un poco, crecen y aparecen, y al cerrar hacen lo
  contrario (300 ms, `s04_components/overlays/_dialog.scss`). Para la salida, `shared/dialog` deja una copia inerte
  (`dialog--leaving`) que se desvanece sin retener el foco.
- Con «reducir movimiento», del sistema o de [Ajustes](../features/settings/apariencia.md#reducir-animaciones)
  (`:root.reduce-motion`), `duration-*` vale 0 y `scale-*` vale 1 (mixin `u.reduce-motion`). `duration-kept-*` no
  cambia.
- Al navegar con `Tab` o las flechas, lo que recibe el foco lleva un contorno `accent` (`s03_base/_reset.scss`;
  `shared/focus/`). Con el ratón, o cuando la app pone el foco sola, no sale, salvo en los campos de texto.
- El cambio de tema elegido en Ajustes abre el nuevo en un círculo: animación global `nt-theme-reveal`
  (`s03_base/_motion.scss`), con `duration-6` y `easing-gentle`. El centro y el radio llegan en `--theme-reveal-x`,
  `--theme-reveal-y` y `--theme-reveal-radius`.

## Funciones de color

Tokens `--nt-sys-color-<función>`. Definidas en `_variables.scss`.

| Función | Para qué | Oscuro | Claro |
| --- | --- | --- | --- |
| `background` | Fondo de la ventana | `black` | `neutral` 9 |
| `surface` | Fondo de piezas sobre la ventana | `neutral` 1 | `white` |
| `page` | Fondo de la vista previa de HTML | `white` | `white` |
| `surface-raised` | Selección y paso del ratón | `neutral` 2 | `neutral` 7 |
| `border` | Bordes | `neutral` 3 | `neutral` 6 |
| `scrim` | Velo detrás de un diálogo | `black` | `black` |
| `text` | Texto | `neutral` 8 | `neutral` 1 |
| `text-secondary` | Texto de apoyo | `neutral` 5 | `neutral` 4 |
| `accent` | Detalle verde, foco y acción principal | `green` 5 | `green` 3 |
| `on-accent` | Texto sobre `accent` | `black` | `white` |
| `warning` | Lo modificado sin commit | `amber` 7 | `amber` 3 |
| `danger` | Errores, fallos de la app y lo borrado en la lista de cambios | `red` 7 | `red` 5 |
| `info` | Los [avisos](../features/errors/angular-y-web.md#html-css-y-scss) de CSS: editor, lista, árbol y pestaña | `blue` 7 | `blue` 4 |
| `diff-added` | Fondo de las líneas añadidas del diff, mezclado con `surface` | `green` 5 | `green` 4 |
| `diff-removed` | Fondo de las líneas quitadas del diff, mezclado con `surface` | `red` 7 | `red` 5 |
| `agent-claude` | El [logo de Claude](../shared/icon.md#logos-de-los-agentes), con la gama `orange`; los demás logos no tienen token | `orange` 5 | `orange` 5 |

Las de los proyectos, para el [icono de cada uno](../features/projects/panel.md#color-e-icono). Sobre los fondos de
la lista dan al menos 4,16:1 en claro y 4:1 en oscuro:

| Función | Oscuro | Claro |
| --- | --- | --- |
| `project-green` | `green` 5 | `green` 3 |
| `project-blue` | `blue` 6 | `blue` 4 |
| `project-cyan` | `cyan` 6 | `cyan` 4 |
| `project-magenta` | `magenta` 6 | `magenta` 4 |
| `project-amber` | `amber` 6 | `amber` 3 |
| `project-orange` | `orange` 5 | `orange` 4 |
| `project-red` | `red` 6 | `red` 4 |
| `project-lime` | `lime` 6 | `lime` 4 |
| `project-violet` | `violet` 6 | `violet` 4 |
| `project-pink` | `pink` 6 | `pink` 4 |
| `project-gray` | `neutral` 5 | `neutral` 4 |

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

Los comentarios, en el código y en los `.md`, van con `syntax-keyword`, el verde de la app. `syntax-comment` queda para la
puntuación y las marcas.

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
