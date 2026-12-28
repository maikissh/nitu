---
description: "Agentes, estado, avisos, retomar y uso de Claude."
---

# Agentes, estado, avisos, retomar y uso de Claude

## Agentes

La lista es `AGENTS` (`data/terminals/agents/agents.ts`). Funcionan Claude y OpenCode, cada uno con su logo
(`shared/icon/LICENSE`); ChatGPT, Copilot y GLM están en la lista, pero no salen en la app.

- El programa se busca en el `PATH` de la shell de la persona, con 3 s de límite; si falla, en el de la app (en
  Windows, siempre en el de la app). Se vuelve a mirar al abrir el menú, el apartado de Ajustes y la pregunta inicial.
- Usan la configuración y los permisos normales de la persona, más los
  [argumentos extra](../settings/agentes-y-lenguajes.md#agentes).
- Si Nitu se ha abierto desde un Claude Code, las terminales no heredan las variables de esa sesión.
- Al salir del agente, la pestaña pasa a ser una shell en su carpeta, con lo que había en pantalla. Si no se
  puede abrir, además lo dice en rojo.

| | Claude | OpenCode |
| --- | --- | --- |
| Conversación nueva | `--session-id <uuid>` | `--session <ses_…>`, id de 32 caracteres |
| Retomar | `--resume <id>` | `--session <id>` |
| Se sabe que hay mensajes, y el id | Por sus hooks | Por OSC 7501, al estar trabajando o esperando |
| Título | El de la terminal | El que manda por OSC 7501 |

- Los hooks van a un servidor local con clave, por un archivo de ajustes pasado con `--settings`. El archivo es
  privado, está en `hooks/`, en la carpeta de datos, y se borra al acabar el agente, al salir de la app y, si
  quedó alguno, al arrancar. Lo que llegue de un lanzamiento terminado se ignora.
- Si la conversación cambia (en Claude, con `/clear` o `/resume`), se guarda la nueva.
- En OpenCode, con varias conversaciones activas a la vez no se cambia la guardada hasta que quede una.
- La pregunta `?` de OSC 7501 solo se contesta en las pestañas de agentes.

## Estado y avisos

El estado de cada agente se ve en su [pestaña](../editor/pestanas.md#pestañas) y en la
[tarjeta de su proyecto](../projects/panel.md#panel-de-proyectos) (plegada, junto al nombre). El proyecto enseña el
más urgente, en el orden de la tabla. La marca es `nt-agent-status-mark`: se distingue por la forma además del
color, y el texto sale al pasar el ratón y se dice a los lectores de pantalla.

| Estado | Icono | Claude (hooks) | OpenCode (OSC 7501) |
| --- | --- | --- | --- |
| Tiene una pregunta | `message-question` | Permiso, pregunta (`AskUserQuestion`, `ExitPlanMode`) o `Elicitation` | `blocked` |
| Ha terminado | `circle-check` | `Stop` | `idle` o `done` después de `working` |
| Ha fallado | `circle-alert` | `StopFailure` | `error` después de `working` |
| Trabajando | `loader`, girando | Mensaje enviado o herramienta en marcha | `working` |

- Sin nada que decir (recién abierto, retomado o interrumpido) no hay marca. Al salir del agente desaparece. No
  se guarda.
- Claude sigue «Trabajando» si al parar quedan subagentes en marcha (`background_tasks`). Sus comandos de shell en
  segundo plano no cuentan.
- Que se ha concedido un permiso lo dice OSC 7501. La pregunta `?` se contesta en el acto.
- En OpenCode no hay «Ha terminado» si en los 5 s anteriores hubo `Esc` o `Ctrl + C`.
- «Ha terminado» y «Ha fallado» se quitan al ver la pestaña con Nitu en primer plano.
- Además del icono, el nombre de la rama en la lista de proyectos (o el del proyecto, si está plegado) se tiñe: acento
  al terminar, `warning` con una pregunta y `danger` al fallar. Un fallo avisa como «Ha terminado».

Al pasar a «Tiene una pregunta» o «Ha terminado» sin estar mirando (mirar es tener Nitu con el foco y esa pestaña como activa
de cualquier [zona](../projects/espacio-de-trabajo.md#zonas) del proyecto activo), suena un aviso corto (Web Audio) y sale una notificación del sistema con el agente, el
proyecto y qué pasa, sin nada de la conversación. Cada caso, «Ha terminado» y «Tiene una pregunta», usa su sonido y
su notificación.

- El mismo aviso de una pestaña no se repite en 10 s.
- Los cinco sonidos son notas descritas en `data/terminals/alerts/alert-sounds.ts`.
- Si el sonido propio tenía que sonar y no puede, se pide el de la notificación. No se pide con «Ninguno», con el
  sonido apagado ni con el volumen a 0.
- Los sonidos, el volumen y las notificaciones se eligen en [Ajustes](../settings/notificaciones-y-proyectos.md#notificaciones).
- De las notificaciones, la ventana solo tiene permiso para consultarlo, pedirlo y avisar
  (`src-tauri/capabilities/default.json`).

## Retomar

- Sin mensajes todavía, al reabrir empieza una conversación nueva.
- Antes de lanzar un agente se espera a que terminen los procesos de las pestañas cerradas.
- A una conversación anterior se vuelve desde el propio agente, con su `/resume`. Así se puede entrar en una
  abierta en otra pestaña: Nitu no puede impedirlo.

## Uso de Claude

**No se enseña por ahora** (2026-12-28): la pieza se guarda para más adelante y no está puesta en ninguna pantalla.

Puesta abajo del panel de proyectos, enseña «Usado» y el porcentaje del límite de 5 horas (`nt-agent-usage`). Al pulsarlo se ven
el de 5 horas y el semanal, cuándo se reinician, de cuándo es el dato y el cambio entre «Usado» y «Restante».

- Claude Code entrega las cifras a su línea de estado. Nitu pasa la suya con `--settings`, que copia lo recibido a
  `hooks/usage.json` y ejecuta después la de la persona, si tiene (`claude_usage.rs`).
- Solo se actualiza mientras Claude trabaja en Nitu. El último dato se guarda (`claudeUsage`, `usageRemaining`).
- Sin botón de actualizar, ni plan de la cuenta, ni otros agentes. En Windows no está hecho.
