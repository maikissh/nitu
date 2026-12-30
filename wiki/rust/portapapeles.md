---
description: "Leer el portapapeles del sistema para «Pegar» de los menús."
---

# portapapeles

En `src-tauri/src/`.
| Fichero | Qué hace |
| --- | --- |
| `clipboard.rs` | `read_clipboard`: el HTML y el texto del portapapeles. |

- Lo usan «Pegar» de los menús del [editor de código](../features/editor/codigo-del-editor.md#menú-del-clic-derecho) y
  de [Markdown con formato](../features/editor/markdown.md#menú-del-clic-derecho). Solo se lee al pulsarlo.
- Usa `arboard`, con `wayland-data-control`: vale en Wayland, X11 y Windows.
- Lo que no hay llega vacío. Si no se puede leer, devuelve `clipboardFailed` con su motivo
  ([errores](errores.md)).
- Límite: en un Wayland sin `data-control`, como GNOME, se lee a través de XWayland. Sin probar.
