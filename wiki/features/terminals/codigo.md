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
| `sessions/terminal-sessions` | `TerminalSessions`, lo que usan los demás; cada cosa la hace uno de los de abajo. |
| `sessions/open-terminals` | `OpenTerminals`: las terminales vivas. |
| `sessions/terminal-opening` | `TerminalOpening`: terminal, agente, comando rápido y división. |
| `sessions/terminal-closing` | `TerminalClosing`: al cerrar su pestaña o su carpeta. |
| `sessions/terminal-focus` | `TerminalFocus`: cuál recibe el foco. |
| `sessions/terminal-appearance` | `TerminalAppearance`: tema, fuente y cursor. |
| `running/session-creation` | `SessionCreation`: crear una terminal y conectarla. |
| `running/shell-starting` | `ShellStarting`: arrancar su shell. |
| `running/session-folders` | `SessionFolders`: recordar en qué carpeta estaba. |
| `agents/agent-starting` | `AgentStarting`: arrancar un agente y su conversación. |
| `agents/agent-reports` | `AgentReports`: lo que el agente cuenta de sí. |
| `agents/typed-agents` | `TypedAgents`: agentes escritos a mano en una terminal. |
| `screen/terminal-session` | `TerminalSession`: una terminal y su xterm. |
| `screen/terminal-drawing` | Ajuste al hueco y dibujo con WebGL. |
| `screen/terminal-links` | Enlaces: cuál se señala y abrirlo. |
| `screen/screen-reset` | Dejar la pantalla al salir de un agente. |
| `screen/screen-style` | Fuente y tokens que usa xterm. |
| `process/terminal-process` | Su proceso: arrancarlo, escribirle y leer su salida. |
| `process/paste-readiness` | Saber si el agente admite ya que se le pegue texto. |
| `process/windows-input` | Teclas como las espera Windows. |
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
| Procesos en Rust (`portable-pty`) | `src-tauri/src/terminals/pty/` y `commands.rs` |
| Lista de letras de ancho fijo instaladas | `src-tauri/src/window/fonts.rs` |
| Buscar los programas y avisos de los agentes | `src-tauri/src/system/programs.rs` y [los demás](../../rust/terminales.md) |
