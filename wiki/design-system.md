---
description: "Catálogo de estilos y piezas comunes: colores, bloques, layouts, utilidades y componentes."
---

# Sistema de diseño

Reglas en [styles.md](../schema/arch/styles.md). El tema sigue al dispositivo (`data-theme="system"`).

## Funciones de color

| Función | Para qué | Oscuro | Claro |
| --- | --- | --- | --- |
| `background` | Fondo de la página | `black` | `neutral` 9 |
| `surface` | Tarjetas, botones y código | `neutral` 1 | `white` |
| `border` | Bordes y rejilla | `neutral` 3 | `neutral` 6 |
| `text` | Texto | `neutral` 8 | `neutral` 1 |
| `text-secondary` | Texto de apoyo | `neutral` 5 | `neutral` 4 |
| `accent` | Enlaces y detalles verdes | `green` 5 | `green` 3 |
| `danger` | Errores | `red` 7 | `red` 5 |
| `brand` | Verde de la marca: pestaña activa, brillos y comparador | `green` 5 | `green` 5 |
| `on-brand` | Texto sobre `brand` | `green` 1 | `green` 1 |

## Bloques

| Clase | Qué es |
| --- | --- |
| `c-card`, `--link` | Tarjeta |
| `command-block` | Comando que se ve entero, con un icono para copiar |
| `command-swap` | De `nt-command-swap`: apila los comandos, funde uno en otro y anima la altura |
| `c-tabs`, `--quiet` (cabecera) | Tres pestañas iguales con una pastilla que se desliza: sistema en la cabecera y distribución en la guía de Linux |
| `c-about` | Pie con el texto sobre el proyecto |
| `c-diagnostics` | Lista de errores de muestra |
| `c-title` | Título de apartado, con la letra del título |
| `c-key` | Tecla |
| `c-lede` | Entradilla |
| `c-section` | Apartado de la portada |
| `c-prose` | Texto de las guías: da estilo a sus títulos y párrafos |
| `brand`, `site-header`, `theme-compare`, `home` | De su componente o página |

## Layouts y utilidades

- `l-page` (`--narrow` para las guías) y `l-flex`. Utilidades: `g--margin-block-start-4`.

## Componentes comunes

- `nt-github-mark`: logo de GitHub, en la cabecera y en Contacto.
- `nt-brand`: el logo, enlace a la portada.
- `nt-site-header`: barra flotante y fija de arriba, con la marca y GitHub a la izquierda y las pestañas de documentación a la derecha.
- `nt-platform-tabs`: pestañas Linux, Windows y macOS de la cabecera.

Letras: texto en Figtree, títulos en Liberation Mono, código en JetBrains Mono.
