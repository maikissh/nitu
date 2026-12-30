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
| `project-list` | `nt-project-list`: el panel de proyectos; `-rows` arma y filtra las filas. |
| `zone-grid` | `nt-zone-grid`: las zonas del centro. |
| `empty-zone` | `nt-empty-zone`: la zona sin pestañas. |
| `open-folder-button` | `nt-open-folder-button`: abrir carpeta; `-question` si hay que [preguntar por el repositorio](pantallas.md#carpeta-sin-git). |
| `project-question` | `nt-project-question`: pregunta por el proyecto en la primera apertura. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `panel-view` | `PanelView`: qué enseña el bloque derecho. |
| `project-guards` | Exigen que haya o no haya proyecto. |
