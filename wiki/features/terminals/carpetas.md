---
description: "Lo que Nitu escribe en la carpeta de un agente, y los avisos de los que solo avisan desde ella."
---

# Avisos en la carpeta del agente

Cursor, Grok, Antigravity, Kimi, ZCode y Muse solo avisan desde su carpeta. Gemini y Qwen Code,
[solo si no queda otra](conexion.md#gemini-y-qwen-code).

| Agente | Archivo | Variable que lo mueve |
| --- | --- | --- |
| Cursor | `~/.cursor/hooks.json`, que comparte con el editor Cursor | — |
| Grok | `~/.grok/hooks/nitu.json`, propio de Nitu | `GROK_HOME` |
| Antigravity | `~/.gemini/config/hooks.json`, bajo `nitu` | — |
| Kimi | `~/.kimi-code/config.toml`, donde están sus ajustes | `KIMI_CODE_HOME` |
| ZCode | `~/.zcode/cli/config.json`, que comparte con su app | — |
| Muse | `~/.config/muse/settings.json` | `XDG_CONFIG_HOME` (en su carpeta `muse`) |
| Gemini | `~/.gemini/settings.json` | `GEMINI_CLI_HOME` |
| Qwen Code | `~/.qwen/settings.json` | `QWEN_HOME` |

## Poner y quitar

- Se ponen al abrir el agente y se quedan al cerrarlo y al salir de Nitu. Se quitan al ocultar el agente.
- Lo de la persona se conserva. En los JSON cambian el formato y el orden de las claves.
- En Kimi, lo de Nitu es un bloque marcado al final, y al quitarlo el archivo queda byte a byte como estaba. Si
  Kimi lo ha reescrito sin los comentarios, sus avisos se reconocen por `--nitu-hook`.
- Un archivo roto, con otro formato o, en Kimi, con `hooks` ya definido de una forma incompatible, no se toca: el
  agente se abre sin avisos.
- Un archivo nuevo solo lo puede leer la persona (0600); uno que ya había conserva sus permisos. Se escribe de una
  vez y se siguen los enlaces simbólicos.
- Al quitar, se borra el archivo que queda sin contenido, también un `hooks.json` de Cursor con solo `version` y
  `hooks` vacío. Las carpetas creadas pueden quedar vacías.

## Solo avisa el agente que Nitu ha abierto

- Las órdenes escritas por Cursor, Grok, Antigravity, Kimi y ZCode solo llaman al
  [mensajero](conexion.md#el-mensajero) si `NITU_HOOK_AGENT` es su agente. Fuera de Nitu, o desde el editor Cursor o la
  app de ZCode, no hacen nada.
- La de Muse solo lo llama si tiene las variables con prefijo `MUSE_`, que Nitu pone únicamente al abrir Muse.
- Grok lee también `~/.cursor/hooks.json`: así cada aviso llega una vez.
- Las de Gemini y Qwen Code solo miran que la terminal sea de Nitu.

## Cursor

- No avisa de que espera un permiso.
- No se registran `preToolUse` ni `beforeShellExecution`.
- Según informes de usuarios, su CLI puede no lanzar algunos avisos.

## Grok

- Avisa con el mensajero, no por HTTP.
- Un `Stop` por cerrarse la sesión (`shutdown`, `channel_closed`) se ignora.
- `StopCancelled`, el de una interrupción, puede llegar tarde.

## Antigravity

- No manda OSC 7501. Que pide un permiso se sabe por OSC 9;4, que Nitu activa con `AGY_CLI_OSC94=on`.
- `fullyIdle: false` no se mira.

## ZCode

- Sus hooks necesitan `hooks.enabled`. Nitu lo activa solo si así no despierta avisos de la persona, y deja la marca
  `nitu-enabled` en sus órdenes para desactivarlo al quitarlas, si no quedan otros avisos.
- Si la persona los ha desactivado, o tiene avisos sin activarlos, no se toca y se abre sin avisos.
- No avisa de fallos ni de interrupciones.

## Muse

- Se abre sin `--trust-workspace`: la confianza en la carpeta la da la persona.
- Se conserva el `schema_version` que ya tenga el archivo.

## Kimi

- Avisa de los permisos al pedirlos (`PermissionRequest`) y al contestarlos (`PermissionResult`).
- `KIMI_CODE_HOME` y `GROK_HOME`, si la persona las usa, pasan también a la terminal del agente.
