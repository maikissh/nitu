---
description: "Ficheros de código de issues."
---

# Código

En `src/app/features/issues/`. Datos: [issues](../../data/issues.md). Rust: [git y GitHub](../../rust/git-y-github.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `issues-list` | `nt-issues-list`: la lista; `-rows` las filas, `-keys` el teclado y `-branch` el nombre de rama de una issue. |
| `issue-form` | `nt-issue-form`: «Nueva issue»; `-validation` sus errores. |
| `issue-board-dialog` | `nt-issue-board-dialog`: elegir tablero y columnas; `-choice` la lógica de la elección. |
| `github-access` | `nt-github-access`: avisos de `gh`. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `project-issues` | `ProjectIssues`: cuándo se consulta y qué queda en memoria. |
| `issue-actions` | `IssueActions`: empezar (también en un worktree), abrir el agente y terminar. |
| `issue-groups` | Agrupa las issues. |

## Por parte

| Qué | Código |
| --- | --- |
| Lista | `src/app/features/issues/components/issues-list/` (`nt-issues-list`) |
| Ventana «Nueva issue» | `src/app/features/issues/components/issue-form/` |
| Ventana del tablero | `src/app/features/issues/components/issue-board-dialog/` |
| Avisos de `gh` | `src/app/features/issues/components/github-access/` |
| Empezar, abrir el agente y terminar | `src/app/features/issues/logic/issue-actions.ts` |
| Empezar en un worktree | `issue-actions.ts` y la ventana [`worktree-form`](../projects/codigo.md), con la tarea de `projects/logic/worktrees/worktree-task.ts` |
| Texto que recibe el agente | `src/app/data/terminals/agents/agent-message.ts` |
| Cuándo se consulta y qué se guarda en memoria | `src/app/features/issues/logic/project-issues.ts` |
| Grupos | `src/app/features/issues/logic/issue-groups.ts` |
| Tipos, llamadas a Rust y reglas del tablero | `src/app/data/issues/` |
| Tablero en el borrador de Ajustes | `src/app/features/settings/logic/issue-board-draft.ts` |
| Repositorio, tableros, lista, creación, mover, asignar y cerrar | `src-tauri/src/git/issues.rs` |
| Buscar y ejecutar `gh` | `src-tauri/src/git/github_cli.rs` |
