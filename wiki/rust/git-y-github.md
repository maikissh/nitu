---
description: "Cambios y git init, e issues con gh."
---

# git-y-github

En `src-tauri/src/`.
| Fichero | Qué hace |
| --- | --- |
| `changes.rs` | Lista de cambios, diff y crear el repositorio. |
| `repository.rs` | La raíz y la rama. |
| `github_cli.rs` | Buscar y ejecutar `gh`. |
| `issues.rs` | Issues, tableros, crear, empezar y terminar. |

## Crear el repositorio

`git_init` (`changes.rs`) ejecuta `git init --quiet` en la carpeta.

- No pasa rama inicial ni crea archivos: vale lo que la persona tenga configurado en Git.
- Si la carpeta ya está en un repositorio, no hace nada y va bien.
- Sus [errores](errores.md): `folderMissing`, `programMissing` (sin `git`) y `createFailed`, con lo que dice git.
