---
description: "Terminales, programas, avisos de los agentes y uso de Claude."
---

# terminales

En `src-tauri/src/`. Cómo encajan los avisos: [conexion.md](../features/terminals/conexion.md).

| Fichero | Qué hace |
| --- | --- |
| `terminals.rs` | Los comandos de las terminales. |
| `pty.rs` | Los procesos con `portable-pty`. |
| `programs.rs` | Buscar programas en el `PATH` del usuario; de un agente con varios nombres, el primero que esté. |
| `agent_hooks.rs` | El servidor local de los avisos de cualquier agente y el archivo de ajustes de Claude. |
| `hook_messenger.rs` | El modo `--nitu-hook`: entrega un aviso al servidor. |
| `launch_hooks.rs` | Lo que se añade al abrir cada agente, salvo Claude y OpenCode, para que avise, y lo que se escribe en su carpeta. |
| `agent_files/` | La extensión de Pi (`pi.js`) y los plugins de OpenCode 2 (`opencode2.js`) y DeepSeek Harness (`dsh.js`). |
| `codex_hooks.rs` | Los argumentos `-c` con los avisos de Codex. |
| `agent_folder.rs` | Poner y quitar lo de Nitu en la carpeta de un agente. |
| `claude_usage.rs` | El uso de Claude. |

## Al cerrar todo

Con [`close_everything`](app.md#al-cerrar), `Hooks::mute` calla los avisos antes de cerrar y `close_all` (`pty.rs`)
no manda la salida de cada terminal. Cerrar una pestaña o recargar la página no cambia.

## `agent_folder.rs`

Escribe en la carpeta de Cursor, Grok, Antigravity, Kimi, ZCode, Muse, Gemini y Qwen Code
([qué y cuándo](../features/terminals/carpetas.md)). Se llama al abrirlos y al ocultarlos (`remove_agent_setup`).

- En JSON quita lo suyo antes de volver a ponerlo, así no se repite.
- En TOML (solo Kimi) añade al final un bloque marcado y deja el resto igual. No valida el TOML entero.
