---
description: "Ficheros de código de cambios."
---

# Código

En `src/app/features/changes/`. src-tauri: `changes.rs` ([Rust](../../rust/git-y-github.md)). Datos: [git](../../data/files/git.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `changes-list` | `nt-changes-list`: la lista de archivos modificados; `-rows` arma las filas y `-keys` el teclado. |
| `diff-view` | `nt-diff-view`: el diff de un archivo; `diff-rows` las filas, `diff-highlight` los colores y `diff-state` el estado de CodeMirror. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `project-changes` | `ProjectChanges`: lee los cambios del proyecto activo y avisa a quien los sigue. |
| `diff-views` | `DiffViews`: recuerda el diff y el foco de cada pestaña. |

## Por parte

| Qué | Código |
| --- | --- |
| Lista | `src/app/features/changes/components/changes-list/` (`nt-changes-list`) |
| Lectura de los cambios, también para las letras del árbol | `src/app/features/changes/logic/project-changes.ts` y `data/files/git/git-changes.ts` |
| Diff | `src/app/features/changes/components/diff-view/` (`nt-diff-view`), `logic/diff-views.ts` y `data/files/git/diff-text.ts` |
| git en Rust | `src-tauri/src/git/changes.rs`: `git_change_list` (la lista), `git_file_diff` (el diff) y `git_changes` (árbol y número del icono) |
