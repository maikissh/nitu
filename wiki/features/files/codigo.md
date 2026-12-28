---
description: "Ficheros de código de archivos."
---

# Código

En `src/app/features/files/`. Datos: [acciones](../../data/files/actions.md) y [carpetas](../../data/projects/folders.md). Rust: [archivos](../../rust/archivos.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `file-tree` | `nt-file-tree`: el árbol; une las piezas de abajo. |
| `file-tree-rows` | Las filas del árbol a partir de las carpetas leídas. |
| `file-tree-listings` | `FileTreeListings`: qué carpetas están leídas. |
| `file-tree-viewport` | `FileTreeViewport`: desplazamiento, alto de fila y qué se ve. |
| `file-tree-marks` | Letra de cambio y errores de cada fila. |
| `file-tree-menu` | Opciones del menú del clic derecho. |
| `file-tree-entry-actions` | Copiar ruta y abrir la carpeta contenedora. |
| `file-tree-tabs` | Pestañas abiertas y sin guardar bajo una ruta. |
| `file-tree-cuts` | `TreeCuts`: lo cortado de cada proyecto. |
| `file-tree-drag` | `FileTreeDrag`: arrastrar. |
| `file-tree-drop` | En qué carpeta cae lo que se suelta. |
| `file-tree-keys` | Teclado y atajos de cortar y pegar. |
| `file-tree-icons` | Icono de cada fila. |
| `file-search` | `nt-file-search`: el buscador del panel. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `file-icons` | Icono según el nombre del archivo. |
| `file-moving` | `FileMoving`: mover y renombrar, con aviso y «Deshacer». |
