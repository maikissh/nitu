---
description: "Terminales, programas, avisos de los agentes y uso de Claude."
---

# terminales

En `src-tauri/src/`. Cómo encajan los avisos: [conexion.md](../features/terminals/conexion.md).

| Fichero | Qué hace |
| --- | --- |
| `terminals/commands.rs` | Los comandos de las terminales. |
| `pty.rs` | Los procesos con `portable-pty`. |
| `folder_use.rs` | Qué terminales usan una carpeta, y [cerrarlas](#cerrar-lo-que-usa-una-carpeta). |
| `programs.rs` | Buscar programas en el `PATH` del usuario; de un agente con varios nombres, el primero que esté. |
| `agent_hooks.rs` | El servidor local de los avisos de cualquier agente y el archivo de ajustes de Claude, con las variables con las que su hook de comando llama a Nitu. |
| `typed_claude.rs` | Lo que se pone en una shell para que un [`claude` escrito a mano](../features/terminals/conexion.md#claude-escrito-a-mano) avise. |
| `hook_messenger.rs` | El modo `--nitu-hook`: entrega un aviso al servidor. |
| `launch_hooks.rs` | Lo que se añade al abrir cada agente, salvo Claude y OpenCode, para que avise, y lo que se escribe en su carpeta. |
| `agent_files/` | La extensión de Pi (`pi.js`) y los plugins de OpenCode 2 (`opencode2.js`) y DeepSeek Harness (`dsh.js`). |
| `codex_hooks.rs` | Los argumentos `-c` con los avisos de Codex. |
| `agent_folder.rs` | Poner y quitar lo de Nitu en la carpeta de un agente. |
| `claude_usage.rs` | El uso de Claude. |
| `environment.rs` | El entorno original para los programas que lanza Nitu desde un AppImage. |

## La shell y sus procesos

- En Linux se abre la shell de la cuenta; en macOS, la de `SHELL`, si falta la de la cuenta y, si no, `/bin/zsh`.
  En macOS va además como de inicio de sesión (`-l`), solo a las que lo admiten ([decisión](../features/terminals/adr.md)).
  En Windows, `pwsh.exe` si está y, si no, `powershell.exe`, con la ruta
  completa: `portable-pty` usa el `PATH` del registro y no el de la app.
- En Windows, `open_terminal` admite `shell: "cmd"` y abre el `cmd.exe` del sistema con su `PROMPT`; fuera de
  Windows se ignora.
- En Windows la shell dice su carpeta en cada línea ([cómo](../features/terminals/abrir.md#la-carpeta-de-una-shell-en-windows)),
  y Rust la lee de la salida.
- `busy` y `program` salen en Linux y macOS del grupo en primer plano; en Windows, de si la shell tiene algún hijo.
- En macOS los procesos se leen con las funciones del sistema ([abajo](#procesos-en-macos)), no de `/proc`. Cerrar una
  terminal termina los procesos de su sesión, como en Linux (`SIGCONT` es allí el 19).
- `windows_build` (`terminals/commands.rs`) da el número de Windows para xterm.
- En Windows, cerrar la terminal termina su Job Object. Si el programa sale solo, lo que deje en marcha se cierra tras
  un margen.

## Procesos en macOS

`macos/processes.rs`, sin dependencias nuevas, da los procesos vivos (sin zombis) con su padre, grupo, sesión, nombre,
carpeta actual, ruta del ejecutable, argumentos y entorno.

- La carpeta, los argumentos y el entorno solo los da de los procesos de la persona. De un programa de otro usuario,
  como `sudo`, la terminal solo dice el nombre.
- El nombre es el del ejecutable, cortado por el sistema.

## El entorno dentro del AppImage

Un AppImage cambia variables de entorno y deja archivos suyos abiertos. Nada de eso llega a las terminales, los
agentes ni los demás programas que lanza Nitu.

- Los programas se crean con `environment::command`, y las terminales pasan por `restore_terminal`. Las variables
  que se buscan sin una shell, con `environment::var`.
- Solo actúa si el ejecutable está dentro de `APPDIR`: esas variables se heredan de otros AppImage.
- Quita `APPDIR`, `APPIMAGE`, `ARGV0`, `OWD`, `GTK_THEME` y `PYTHONDONTWRITEBYTECODE=1`, y de las listas (`PATH`,
  `LD_LIBRARY_PATH`, `XDG_DATA_DIRS`…) lo que apunta dentro del AppImage.
- Los programas que no son terminales arrancan en la carpeta desde la que se abrió el AppImage (`OWD`), salvo que
  se les dé otra.
- Al arrancar, los descriptores abiertos se marcan para que no se hereden (`close_range`, con glibc 2.34 o más).

## Al cerrar todo

Con [`close_everything`](app.md#al-cerrar), `Hooks::mute` calla los avisos antes de cerrar y `close_all` (`pty.rs`)
no manda la salida de cada terminal. Cerrar una pestaña o recargar la página no cambia.

## Cerrar lo que usa una carpeta

Para [borrar un worktree](../features/projects/worktrees.md#cerrar-antes-de-borrar).

- `terminals_in_folder` da las terminales con algún proceso cuya carpeta actual está dentro.
- `close_folder_processes` cierra esas y las que se le pasen, mata los procesos suyos que sigan dentro y espera 3 s a
  que quede libre. Si no, `folderInUse`, con el nombre y el número de cada programa. No mata los que no son de sus
  terminales.
- Esto es en Linux y en macOS; allí solo se ve la carpeta de los procesos de la persona. En Windows cuentan la carpeta en la que arrancó cada terminal y la que dice su shell, los procesos
  salen de [Toolhelp](windows.md#procesos) y que la carpeta está en uso se comprueba
  [antes de borrarla](git-y-github.md#borrar-un-worktree).

## `agent_folder.rs`

Escribe en la carpeta de Cursor, Grok, Antigravity, Kimi, ZCode, Muse, Gemini y Qwen Code
([qué y cuándo](../features/terminals/carpetas.md)). Se llama al abrirlos y al ocultarlos (`remove_agent_setup`).

- En JSON quita lo suyo antes de volver a ponerlo, así no se repite.
- En TOML (solo Kimi) añade al final un bloque marcado y deja el resto igual. No valida el TOML entero.
