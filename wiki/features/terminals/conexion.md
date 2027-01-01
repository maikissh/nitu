---
description: "Cómo le llegan a Nitu los avisos de cada agente y cómo retoma su conversación."
---

# Avisos que llegan y conversaciones

Los [15 agentes](catalogo.md) enseñan estado, avisan y retoman. Qué se ve, en
[estado y avisos](agentes.md#estado-y-avisos).

| Agente | Cómo llegan los avisos | Conversación nueva | Retomar |
| --- | --- | --- | --- |
| Claude | Hooks HTTP, y uno que llama a Nitu, en un archivo de ajustes pasado con `--settings` | `--session-id <uuid>` | `--resume <id>` |
| Codex | Hooks que llaman a Nitu, pasados con `-c` | Sin id | `codex resume <id>` |
| OpenCode | OSC 7501, por la terminal | `--session <ses_…>`, id de 32 caracteres | `--session <id>` |
| GitHub Copilot | Hooks que llaman a Nitu, en un plugin pasado con `--plugin-dir` | `--session-id=<uuid>` | `--resume=<id>` |
| Cursor | Hooks que llaman a Nitu, en [su carpeta](carpetas.md) | Sin id | `--resume <id>` |
| Gemini | Hooks que llaman a Nitu, en un archivo de ajustes | Sin id | `--resume <id>` |
| Antigravity | Hooks que llaman a Nitu, en [su carpeta](carpetas.md), y OSC 9;4 | Sin id | `--conversation <id>` |
| Grok | Hooks que llaman a Nitu, en [su carpeta](carpetas.md) | Sin id | `--resume <id>` |
| Qwen Code | Hooks HTTP, en un archivo de ajustes | Sin id | `--resume <id>` |
| Pi | Una extensión pasada con `--extension` | Sin id | `--session <ruta>` |
| Kimi | Hooks que llaman a Nitu, en [su carpeta](carpetas.md) | Sin id | `--session <id>` |
| DeepSeek Harness | Un plugin cargado con `--patch` | Sin id | `--resume <id>` |
| ZCode | Hooks que llaman a Nitu, en [su carpeta](carpetas.md) | Sin id | `--resume <id>` |
| Muse | Hooks que llaman a Nitu, en [su carpeta](carpetas.md) | Sin id | `muse resume <id>` |
| OpenCode 2 | Un plugin añadido en `OPENCODE_CONFIG_CONTENT` | Sin id | `--session <id>` |

En Windows, Claude pregunta por OSC 7501 pero la consola contesta antes a la consulta que manda detrás, y además
descarta las secuencias OSC de la entrada. Por eso, al abrirlo, Nitu deja la respuesta esperando (cada 8 ms hasta que
pregunta, 15 s como mucho, en `windows/program_status.rs`), y a `?` se contesta tecla a tecla. Depende del momento en
que lee Claude: con esperas de 25 ms falló una vez. OpenCode manda sus estados sin nada de esto.

Sin id, lo da el propio agente en sus avisos. Solo Claude (el de la terminal) y OpenCode (por OSC 7501) tienen
título.

Cada agente lo describe en su `launch` de `AGENTS` (`data/terminals/agents/agents.ts`): con qué argumentos se abre,
cuáles se reserva y cómo se lee cada aviso (`hook` para los hooks, `report` para OSC 7501 y `progress` para OSC 9;4).

## Avisos por hooks

En Windows cada agente ejecuta las órdenes con una consola distinta: ver [hooks en Windows](hooks-en-windows.md).

- Todos menos OpenCode los entregan a un mismo servidor local (`agent_hooks.rs`), en `127.0.0.1` y con una clave.
  Cada lanzamiento tiene su dirección, y lo que llegue de uno terminado se ignora.
- A la app solo pasa lo que hace falta para el estado y el id de la conversación. El texto de la conversación no se
  guarda ni se registra.
- Lo que Nitu crea para pasar al abrir (ajustes, parches, plugins y extensión) es privado, está en `hooks/`, en la carpeta
  de datos, y se borra al acabar el agente, al salir de la app y, si quedó algo, al arrancar.
- La extensión de Pi y los plugins de OpenCode 2 y DeepSeek Harness (`src-tauri/src/agent_files/`) solo avisan,
  directamente al servidor, y sin las variables de Nitu no hacen nada.
- Un aviso cuyo `turn_id` es igual a su `session_id` se toma como de un subagente (así los marca Muse).

### El mensajero

Codex, GitHub Copilot, Cursor, Gemini, Antigravity, Grok, Kimi, ZCode, Muse y, si se escribe en su carpeta, Qwen
Code avisan ejecutando un programa: el propio Nitu, con `--nitu-hook` (`hook_messenger.rs`).

- Lee el aviso de la entrada, lo entrega al servidor y se cierra, sin abrir ventana ni tocar la Nitu abierta.
- La terminal del agente lleva `NITU_HOOK_PROGRAM`, `NITU_HOOK_ADDRESS` y `NITU_HOOK_CODE`. Ningún nombre lleva
  «KEY», «TOKEN» ni «AUTH», porque algún agente puede filtrar esas variables. Sin ellas sale en el acto, sin leer
  nada.
- Lleva además `NITU_HOOK_AGENT`, con el agente que Nitu ha abierto
  ([para qué](carpetas.md#solo-avisa-el-agente-que-nitu-ha-abierto)).
- Muse lleva además copias con el prefijo `MUSE_` (`MUSE_NITU_HOOK_*`), y su orden lee esas.
- Termina bien aunque Nitu no conteste, tras 1,5 s como mucho, solo conecta con la propia máquina y no escribe nada.
- Con AppImage, el programa es `$APPIMAGE`.

### Codex

- Cada aviso se pasa con `-c hooks.<Evento>=…` (`codex_hooks.rs`). Nitu no escribe en `~/.codex`. La definición es
  igual en todos los lanzamientos: lo que cambia va en las variables.
- La persona tiene que confiar en ellos dentro de Codex. Hasta entonces se abre sin estado y, al reabrir, empieza
  una conversación nueva.
- La documentación de Codex no menciona definir hooks con `-c`; su código sí los carga de ahí. Una versión nueva
  podría dejar de hacerlo.
- En Linux, Codex ejecuta el aviso con `$SHELL -lc`, así que con una shell que no lo admita, como nushell, no funciona.
- En Windows también tiene avisos y retoma si `codex` es un `.cmd`.

### Gemini y Qwen Code

- El archivo de ajustes de Nitu se pasa con `GEMINI_CLI_SYSTEM_SETTINGS_PATH` o
  `QWEN_CODE_SYSTEM_SETTINGS_PATH` (`launch_hooks.rs`).
- Si la persona ya usa esa variable o existe el archivo de ajustes de sistema, no se sustituye: los avisos se
  escriben en [su carpeta](carpetas.md) (`~/.gemini/settings.json` o `~/.qwen/settings.json`, o donde digan
  `GEMINI_CLI_HOME` y `QWEN_HOME`). Se quitan también al abrirlo cuando ya se puede usar la variable.
- Gemini no avisa en una carpeta en la que no se ha confiado.
- En Qwen Code, `allowedHttpHookUrls` o un proxy pueden bloquear los avisos HTTP.

### GitHub Copilot y Pi

- Se pasan al abrir, sin escribir en su carpeta.
- Pi guarda como conversación la ruta de su archivo de sesión. Si ya no existe, empieza una nueva.

### DeepSeek Harness

- Nitu no escribe en `~/.dsh`. Lo abre con `--patch` y un archivo suyo, que carga su plugin (`agent_files/dsh.js`).
- El plugin avisa de cuándo empieza y acaba cada turno y de cuándo el agente se para y sigue. Las sesiones de
  subagente y laterales no cuentan.

### OpenCode 2

- El plugin se añade a la lista `plugins` de `OPENCODE_CONFIG_CONTENT`, conservando lo que ya tenga la persona. Si
  esa variable no se entiende, se abre sin avisos.
- No manda OSC 7501. Es una beta: es la conexión que antes puede romperse.

## Retomar

- Al retomar otra conversación con `/resume` en Claude, se guarda en el acto: lo dice su hook `SessionStart`, que solo
  admite comandos y llama a Nitu. En los demás se guarda con el siguiente aviso.
- El id se guarda con el primer aviso que lo traiga (en OpenCode, al estar trabajando o esperando). Si se cierra
  antes, la próxima vez empieza una conversación nueva.
- Si la conversación cambia (con `/resume`, por ejemplo), se guarda la nueva. Con `/clear` en Claude, Gemini y Qwen
  Code, y `/new` en Pi, se olvida la anterior. Los avisos de un subagente no la cambian.
- En OpenCode, con varias conversaciones activas a la vez no se cambia la guardada hasta que quede una.
- Un id que empiece por `-`, lleve caracteres de control o pase de 4096 caracteres no se guarda
  (`conversation-ids.ts`).
- Antes de lanzar un agente se espera a que terminen los procesos de las pestañas cerradas.
- A una conversación anterior se vuelve desde el propio agente, con su `/resume`. Así se puede entrar en una
  abierta en otra pestaña: Nitu no puede impedirlo.
