---
description: "Carpetas, textos, acciones, búsqueda y vista previa."
---

# archivos

En `src-tauri/src/`.
| Fichero | Qué hace |
| --- | --- |
| `folders.rs` | Listar carpetas y saber si es un repositorio. |
| `text_file.rs` | Leer y guardar textos sin pisar cambios. |
| `drafts.rs` | Los textos sin guardar. |
| `create.rs` | Crear archivos y carpetas. |
| `file_actions.rs` | Renombrar, mover, duplicar, papelera, abrir la carpeta contenedora y abrir enlaces (`open_link`). |
| `search.rs` | Recorrer el proyecto y buscar texto. |
| `preview.rs` | La vista previa de HTML y PDF. |

`open_link` solo abre direcciones `http` y `https` sin espacios, con el crate `tauri-plugin-opener`; en un AppImage,
con `xdg-open` y el [entorno original](terminales.md#el-entorno-dentro-del-appimage).
