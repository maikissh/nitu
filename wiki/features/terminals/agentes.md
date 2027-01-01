---
description: "Estado y avisos de los agentes, y uso de Claude."
---

# Estado, avisos y uso de Claude

Los [15 agentes](catalogo.md) tienen estado. Cómo llega cada aviso y cómo se retoma, en [conexion.md](conexion.md).

## Estado y avisos

El estado de cada agente se ve en su [pestaña](../editor/pestanas.md#pestañas) y en la
[tarjeta de su proyecto o worktree](../projects/panel.md#tarjetas). Plegado el proyecto, junto al nombre sale el
más urgente, en el orden de la tabla. La marca es `nt-agent-status-mark`: se distingue por la forma además del
color, y el texto sale al pasar el ratón y se dice a los lectores de pantalla.

Lo tiene la pestaña de un agente y también una terminal normal en la que se haya escrito `claude`
([cómo](conexion.md#claude-escrito-a-mano)).

| Estado | Icono |
| --- | --- |
| Tiene una pregunta | `message-question` |
| Ha terminado | `circle-check` |
| Ha fallado | `circle-alert` |
| Trabajando | `loader`, girando |

Están de más a menos urgente. Trabaja con un mensaje enviado o una herramienta en marcha; lo demás lo dice así cada
uno:

| Agente | Tiene una pregunta | Ha terminado | Ha fallado |
| --- | --- | --- | --- |
| Claude | Permiso, pregunta (`AskUserQuestion`, `ExitPlanMode`) o `Elicitation` | `Stop` | `StopFailure` |
| Codex | `PermissionRequest` | `Stop` | No lo avisa |
| OpenCode | `blocked` | `idle` o `done` después de `working` | `error` después de `working` |
| GitHub Copilot | Permiso o pregunta (`Notification`) | `Stop` | Error no recuperable |
| Cursor | No lo avisa | `stop` | `stop` con `status: error` |
| Gemini | Permiso (`Notification` de tipo `ToolPermission`) o pregunta | `AfterAgent` | No lo avisa |
| Pi | Un cuadro suyo abierto (`ui_prompt_start`) | `agent_settled` | La respuesta acaba en error |
| Antigravity | Permiso (OSC 9;4) o pregunta (`ask_question`) | `Stop` | `Stop` por un error |
| Grok | Permiso (`Notification`) o pregunta | `Stop` | `StopFailure` |
| Qwen Code | Permiso o pregunta | `Stop` | `StopFailure` |
| Kimi | `PermissionRequest` o pregunta | `Stop` | `StopFailure` |
| DeepSeek Harness | Se para a esperar a la persona (`agent/paused`) | El turno acaba | El turno acaba en error |
| ZCode | `PermissionRequest` o pregunta | `Stop` | No lo avisa |
| Muse | Permiso o pregunta (también por `Notification`) | `Stop` | `StopFailure` |
| OpenCode 2 | Permiso o formulario | La ejecución acaba bien | La ejecución falla |

- Sin nada que decir (recién abierto, retomado o interrumpido) no hay marca. Al salir del agente desaparece. No
  se guarda.
- Claude sigue «Trabajando» si al parar quedan subagentes en marcha (`background_tasks`). Sus comandos de shell en
  segundo plano no cuentan.
- En Claude, que se ha concedido un permiso lo dice OSC 7501. La pregunta `?` se contesta en el acto. En Kimi lo
  dice `PermissionResult`, y en Antigravity, OSC 9;4.
- En Codex, GitHub Copilot, Gemini, Grok, Qwen Code, ZCode y Muse, tras conceder un permiso sigue «Tiene una pregunta» hasta que
  acaba la herramienta.
- Cursor no avisa de que espera un permiso: sigue «Trabajando», y no hay sonido ni notificación.
- Antigravity puede decir «Ha terminado» antes de tiempo si quedan subagentes en marcha: Nitu no mira
  `fullyIdle: false`.
- En Grok, la marca puede tardar en quitarse tras una interrupción (`StopCancelled` llega tarde).
- Los avisos de los subagentes de Codex, GitHub Copilot, Antigravity, Grok, Qwen Code, Kimi,
  DeepSeek Harness, Muse y OpenCode 2 no cambian el estado. Cursor y ZCode no permiten distinguirlos.
- Gemini, Qwen Code, GitHub Copilot, ZCode y Muse no avisan de todas las interrupciones: `Esc` o `Ctrl + C` mientras
  trabajan o preguntan quitan la marca.
- En OpenCode no hay «Ha terminado» si en los 5 s anteriores hubo `Esc` o `Ctrl + C`.
- «Ha terminado» y «Ha fallado» se quitan al ver la pestaña con Nitu en primer plano.
- Además del icono, la rama de su tarjeta (o el nombre del proyecto, si está plegado) se tiñe: acento
  al terminar, `warning` con una pregunta y `danger` al fallar. Un fallo avisa como «Ha terminado».

Al pasar a «Tiene una pregunta» o «Ha terminado» sin estar mirando (mirar es tener Nitu con el foco y esa pestaña como activa
de cualquier [zona](../projects/espacio-de-trabajo.md#zonas) del proyecto activo), suena un aviso corto (Web Audio) y sale una notificación del sistema con el agente, el
proyecto y qué pasa, sin nada de la conversación. En un worktree, dice el proyecto y la rama («proyecto, rama X»). Cada caso, «Ha terminado» y «Tiene una pregunta», usa su sonido y
su notificación.

- El mismo aviso de una pestaña no se repite en 10 s.
- Los cinco sonidos son notas descritas en `data/terminals/alerts/alert-sounds.ts`.
- Si el sonido propio tenía que sonar y no puede, se pide el de la notificación. No se pide con «Ninguno», con el
  sonido apagado ni con el volumen a 0.
- Los sonidos, el volumen y las notificaciones se eligen en [Ajustes](../settings/notificaciones-y-proyectos.md#notificaciones).
- De las notificaciones, la ventana solo tiene permiso para consultarlo, pedirlo y avisar
  (`src-tauri/capabilities/default.json`).

## Uso de Claude

**No se enseña por ahora** (2026-12-28): la pieza se guarda para más adelante y no está puesta en ninguna pantalla.

Puesta abajo del panel de proyectos, enseña «Usado» y el porcentaje del límite de 5 horas (`nt-agent-usage`). Al pulsarlo se ven
el de 5 horas y el semanal, cuándo se reinician, de cuándo es el dato y el cambio entre «Usado» y «Restante».

- Claude Code entrega las cifras a su línea de estado. Nitu pasa la suya con `--settings`, que copia lo recibido a
  `hooks/usage.json` y ejecuta después la de la persona, si tiene (`claude_usage.rs`).
- Solo se actualiza mientras Claude trabaja en Nitu. El último dato se guarda (`claudeUsage`, `usageRemaining`).
- Sin botón de actualizar, ni plan de la cuenta, ni otros agentes. En Windows no está hecho.
