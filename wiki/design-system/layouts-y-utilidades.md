---
description: "Layouts l- y utilidades g--."
---

# Layouts l- y utilidades g--

## Layouts

| Layout | Para qué | Elementos y modificadores |
| --- | --- | --- |
| `l-app` | El marco: columna de al menos el alto de la ventana | `__notice` |
| `l-page` | Una página que ocupa el resto del marco, con sus márgenes | `--column`, `--fill` (no crece con su contenido), `--align-items-center`, `--justify-content-center`, `--padding-2`, `--gap-6` |
| `l-panels` | Dos laterales ajustables y un centro | `__area` (`--start`, `--end`), `__rail`, `__content` (`--hidden`), `__handle--hidden`, `--without-start`, `--without-end`; anchos con `--l-panels-start-size` y `--l-panels-end-size` |
| `l-stack` | Áreas superpuestas en el mismo hueco, con una a la vista | `__area` (`--hidden`, que conserva su estado) |
| `l-grid` | Rejilla de tarjetas iguales, de tres columnas como mucho y menos si no caben | `--wide` (tarjetas anchas). Hueco y ancho mínimo con `--l-grid-gap` y `--l-grid-column-min-inline-size` |
| `l-flex` | Caja flexible | `--wrap` (salta de línea), `--column`, `--fill`, `--align-items-center`, `--justify-content-center`, `--justify-content-space-between`, `--gap-2`, `--gap-3`, `--gap-6`, `--gap-8` |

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
