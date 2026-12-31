---
description: "Ficheros de código de proyectos."
---

# Código

En `src/app/features/projects/`. Datos: [proyectos](../../data/projects/index.md). Rust: [archivos](../../rust/archivos.md).

## pages

| Fichero | Qué hace |
| --- | --- |
| `home` | La pantalla de inicio. |
| `workspace` | El espacio de trabajo con sus tres bloques. |

## components

| Fichero | Qué hace |
| --- | --- |
| `project-list` | `nt-project-list`: el panel de proyectos y sus tarjetas; `-rows` arma y filtra las filas. |
| `zone-grid` | `nt-zone-grid`: las zonas del centro. |
| `empty-zone` | `nt-empty-zone`: la zona sin pestañas. |
| `open-folder-button` | `nt-open-folder-button`: abrir carpeta; `-question` si hay que [preguntar por el repositorio](pantallas.md#carpeta-sin-git). |
| `project-question` | `nt-project-question`: pregunta por el proyecto en la primera apertura. |
| `worktree-form` | `nt-worktree-form`: la ventana [«Nuevo worktree»](worktrees.md#crear); `-choices` saca el nombre, la carpeta, las ramas libres y lo elegido de fábrica. También la usan las [issues](../issues/codigo.md). |
| `worktree-removal` | `nt-worktree-removal`: la ventana para [borrar uno](worktrees.md#borrar); `-reading` decide si hay que volver a preguntar o forzar. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `panel-view` | `PanelView`: qué enseña el bloque derecho. |
| `project-guards` | Exigen que haya o no haya proyecto. |
| `folder-closing` | `FolderClosing`: [cierra lo que usa una carpeta](worktrees.md#cerrar-antes-de-borrar) y ejecuta algo mientras. |
| `held-folders` | `HeldFolders`: las carpetas retenidas, en las que no se arranca ni se relee nada. |
| `project-worktrees` | `ProjectWorktrees`: [lee worktrees y ramas](panel.md#actualizar), une los sueltos, quita los que ya no están y busca la tarjeta de una carpeta. |
| `worktree-task` | Lo que una issue pide a la ventana «Nuevo worktree»: el nombre, qué hacer al crearlo y lo que queda por reintentar. |
| `worktree-cards` | Las tarjetas de un proyecto, qué worktrees sobran o hay que unir y cuál es una carpeta. |
