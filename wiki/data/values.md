---
description: "Rutas, textos, sistema y teclas de fábrica, sin saber de ningún dominio."
---

# values

En `src/app/data/values/`.
| Fichero | Qué hace |
| --- | --- |
| `paths/file-paths.ts` | Normalizar, unir y comparar rutas de Linux y Windows. La ruta relativa y la carpeta de arriba salen de aquí, también con la raíz de una unidad (`C:\`). |
| `paths/windows-names.ts` | La carpeta de un worktree con un nombre que Windows admita. |
| `paths/file-uris.ts` | Rutas y direcciones `file://`. |
| `paths/url-paths.ts` | Una ruta dentro de una URL. |
| `shortcuts/default-shortcuts.ts` | `SHORTCUTS`: la única lista de atajos, con las teclas de fábrica de cada sistema. |
| `shortcuts/shortcut-keys.ts` | Cómo se escribe la tecla de una pulsación. |
| `system/system.ts` | `systemFor`: Linux, Windows o macOS. |
| `shortcuts/command-key.ts` | `isCommandKeyHeld`: si está pulsado el modificador del sistema, `Cmd` en macOS y `Ctrl` en los demás. |
| `text/badge-counts.ts` | El número de un icono. |
| `text/names.ts` | Ordenar nombres. |
