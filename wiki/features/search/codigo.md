---
description: "Ficheros de código de búsquedas."
---

# Código

En `src/app/features/search/`. Datos: [búsquedas](../../data/search.md). Rust: [archivos](../../rust/archivos.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `search-window` | `nt-search-window`: la ventana flotante. |
| `search-panel` | `nt-search-panel`: campo y resultados; `-rows` las filas, `-text` la búsqueda por texto y `-keys` el teclado. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `search-requests` | `SearchRequests`: peticiones de abrir la búsqueda, y su tipo `SearchMode`. |

## Por parte

| Qué | Código |
| --- | --- |
| Ventana y lista de resultados | `src/app/features/search/components/`: `search-window` y `search-panel` |
| Orden por nombre y llamadas a Rust | `src/app/data/search/` |
| Ir a la línea en el editor | `src/app/features/editor/logic/view/panels/editor-reveal.ts` |
| Recorrer y buscar en disco | `src-tauri/src/files/search.rs` |
