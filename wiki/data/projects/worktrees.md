---
description: "Worktrees: el proyecto original, abrir, unir, ordenar, quitar y leerlos de Git."
---

# worktrees

En `src/app/data/projects/worktrees/`. Qué se [comparte con el original](../../features/projects/datos.md#worktrees).

| Fichero | Qué hace |
| --- | --- |
| `original-project.ts` | `originalProject`: de quién son los ajustes de una ruta. |
| `worktrees.ts` | Los worktrees abiertos de un proyecto; abrir uno, unir uno suelto, ordenar y quitar proyectos con los suyos. |
| `git-worktrees.ts` | Pedir a Rust los [worktrees de una carpeta](../../rust/git-y-github.md#worktrees) y sus ramas, y [crearlos](../../rust/git-y-github.md#crear-un-worktree) y [borrarlos](../../rust/git-y-github.md#borrar-un-worktree). |
