---
description: "Ficheros de código de terminales."
---

# Código

En `src/app/features/terminals/`. Datos: [terminales](../../data/terminals/index.md). Rust: [terminales](../../rust/terminales.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `terminal-view` | `nt-terminal-view`: la terminal de una pestaña. |
| `new-tab-menu` | `nt-new-tab-menu`: el menú «+». |
| `quick-commands` | `nt-quick-commands`: la lista de comandos rápidos. |
| `quick-command-form` | `nt-quick-command-form`: crear o editar un comando. |
| `agent-status-mark` | `nt-agent-status-mark`: la marca de estado. |
| `agent-usage` | `nt-agent-usage`: el uso de Claude. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `terminal-sessions` | `TerminalSessions`: las terminales vivas, cómo se abren y cómo se cierran las de una carpeta. |
| `terminal-session` | `TerminalSession`: una terminal, su xterm y su proceso. |
| `agent-states` | `AgentStates`: el estado de cada agente. |
| `agent-sending` | `AgentSending`: enviar texto a un agente. |
| `agent-availability` | `AgentAvailability`: qué agentes están instalados. |
| `terminal-clipboard` | Copiar y pegar. |
| `terminal-composition` | Teclas muertas y composición de texto. |
| `terminal-font` | La letra de la terminal. |
| `terminal-theme` | Los colores de la terminal. |

## Por parte

| Qué | Código |
| --- | --- |
| Vista y menú «+» | `src/app/features/terminals/components/`: `nt-terminal-view` y `nt-new-tab-menu` |
| Sesiones, agentes instalados, envío, portapapeles, colores y cierre | `src/app/features/terminals/logic/` |
| Catálogo de agentes, argumentos, OSC 7501, estados, avisos, procesos y enlaces | `src/app/data/terminals/` |
| Procesos en Rust (`portable-pty`) | `src-tauri/src/terminals/pty.rs` y `commands.rs` |
| Lista de letras de ancho fijo instaladas | `src-tauri/src/window/fonts.rs` |
| Buscar los programas y avisos de los agentes | `src-tauri/src/system/programs.rs` y [los demás](../../rust/terminales.md) |
