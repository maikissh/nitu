---
description: Agrupar en módulos los 44 ficheros de src-tauri/src, sin cambiar los comandos.
---

# Fase 3 · Carpetas en Rust

Solo `lib.rs` y `main.rs` quedan en la raíz. Los nombres de los comandos de Tauri no cambian. La agrupación sale de los
nombres: comprobar cada fichero antes de moverlo.

- [✅] `terminals/`: pty, terminals, folder_use.
- [✅] `agents/`: agent_folder, agent_hooks, codex_hooks, launch_hooks, hook_messenger, typed_claude, claude_usage y
  `agent_files/`.
- [✅] `files/`: create, file_actions, folders, text_file, data_file, drafts, search, preview, clipboard.
- [✅] `git/`: repository, changes, worktrees, worktree_include, github_cli, issues.
- [✅] `language/`: language_server, language_packages, java_server, type_errors, spelling.
- [✅] `window/`: window_front, window_size, tray, app_menu, closing, fonts.
- [✅] `updates/`: updates, update_download.
- [✅] `system/`: environment, programs, failure, temporary_dir.
- [✅] Aplicar la regla a las que sigan pasando de 6 y a `windows/` y `macos/`.
- [✅] `cargo test` pasa en Linux y las rutas citadas en `wiki/` y `schema/` están al día.

Cómo quedó: además, `storage/` (data_file, drafts); `clipboard` va en `system/`; `terminals.rs`, `updates.rs` y
`update_download.rs` pasan a `terminals/commands.rs`, `updates/commands.rs` y `updates/download.rs`.
