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

## En macOS

- `trash_entry` usa la papelera del sistema (`macos/trash.rs`, con `NSFileManager trashItemAtURL`). De un enlace va el
  enlace. Si falla no se borra nada.
- `open_containing_folder` usa `open -R`, que enseña la propia entrada marcada en Finder.

## En Windows

- `trash_entry` usa la papelera del sistema ([`windows/files/trash.rs`](windows.md)), sin ventanas y sin preguntar. Lo que no
  puede ir a la papelera no se borra: `trashNotRecyclable`, `trashInUse` o `trashDenied`. Un nombre acabado en punto o
  espacio tampoco va. En Linux sigue siendo `gio trash`.
- Crear, renombrar y duplicar rechazan lo que Windows no admite (`windows/files/names.rs`): `< > : " | ? *`, caracteres de
  control, `CON`, `NUL`, `COM1`… también con extensión, y punto o espacio al final. `.git.` y `git~1` cuentan como
  `.git`.
- Renombrar solo las mayúsculas funciona.
- Duplicar copia los enlaces simbólicos como enlaces y las uniones como uniones, sin seguirlos. `duplicate_entry`
  devuelve además los que no ha podido crear (`missingLinks`), en los dos sistemas.
- Guardar un archivo oculto lo vacía y escribe en él, sin crearlo de nuevo, que Windows lo deniega.

`open_link` solo abre direcciones `http` y `https` sin espacios, con el crate `tauri-plugin-opener`; en un AppImage,
con `xdg-open` y el [entorno original](terminales.md#el-entorno-dentro-del-appimage).
