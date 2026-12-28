---
description: "Terminales y agentes: shells, menú «+», Claude y OpenCode, estado y avisos, retomar, enviar líneas y errores al agente, abrirlo con el texto de una issue, letra y tamaño, teclado, cierre, recuperación y decisiones."
---

# Terminales

Shells y agentes dentro de Nitu, en pestañas junto a las de archivos ([pestañas](../editor/index.md#pestañas)).
Cada proyecto tiene las suyas, sin ruta propia. Los agentes se usan por su CLI; verlos como chat queda para más
adelante.

| Qué | Código |
| --- | --- |
| Vista y menú «+» | `src/app/features/terminals/components/`: `nt-terminal-view` y `nt-new-tab-menu` |
| Sesiones, agentes instalados, envío, portapapeles, colores y cierre | `src/app/features/terminals/logic/` |
| Catálogo de agentes, argumentos, OSC 7501, estados, avisos, procesos y enlaces | `src/app/data/terminals/` |
| Procesos en Rust (`portable-pty`) | `src-tauri/src/pty.rs` y `terminals.rs` |
| Lista de letras de ancho fijo instaladas | `src-tauri/src/fonts.rs` |
| Buscar los programas y hooks de Claude | `src-tauri/src/programs.rs` y `claude_hooks.rs` |

## Abrir

- `Ctrl + T` abre la shell de la persona en la carpeta del proyecto, en la
  [zona activa](../projects/index.md#zonas). En Linux es la de su cuenta (`getpwuid_r`) y, de reserva,
  `$SHELL` y `/bin/sh`; en Windows, `powershell.exe`. El «+» de la barra abre el [menú](#menú-).
- La pestaña de una shell lleva su nombre; la de un agente, el del agente y su logo, con el título de la
  conversación al pasar el ratón. Con varias iguales en un proyecto, un número según su orden.
- Si no se puede abrir, la vista dice por qué. Al salir de la shell se cierra su pestaña.
- Siguen vivas, con su texto, al cambiar de pestaña o de proyecto.

## Menú «+»

Está junto a las pestañas, también sin ninguna; sin proyecto, desactivado.

| Opción | Qué hace |
| --- | --- |
| «Nueva terminal» (icono) | Abre una shell |
| «Nuevo archivo» (icono) | Crea `sin-titulo.md` (o `sin-titulo-2.md`…) en la carpeta del proyecto y lo abre |
| «Ajustes de agentes» (icono) y «Ajustes de agentes…» | Abren [Ajustes](../settings/index.md#agentes) en «Agentes» |
| Los agentes | Abren uno en una pestaña. Solo salen los habilitados e instalados |

- Se usa con las flechas, `Intro` o espacio y `Esc`. También se cierra con `Tab`, al pulsar fuera o al salir de la
  ventana. Si el foco estaba dentro, vuelve a donde estaba.
- Qué agentes se habilitan se pregunta [la primera vez](../settings/index.md#primera-apertura) y se cambia en
  Ajustes.

En Linux, lo que se compone con una tecla muerta (tildes, diéresis) lo envía Nitu (`terminal-composition.ts`): con
WebKitGTK, xterm repetía las letras anteriores.

`Shift + Intro` baja de línea sin enviar (manda `Esc` `Intro`, como `Alt + Intro`).

`Ctrl + Retroceso` borra la palabra anterior (manda `Ctrl + W` al programa).

## Comandos rápidos

Al final de cada barra de pestañas (`nt-quick-commands`): «▶» con la etiqueta del último usado y una flecha con la
lista. Sin ninguno, solo «▶», que abre la lista.

- En la lista, cada comando se ejecuta, duplica, edita o borra (sin preguntar), y «Agregar comando…» abre la
  ventana: etiqueta, comando de una o varias líneas, «Agregar Enter» y, en «Avanzado», si es del proyecto (por
  defecto) o de todos. `Ctrl + Enter` guarda.
- Se ejecuta siempre en una terminal nueva, en la carpeta del proyecto y en la zona activa. La pestaña lleva la
  etiqueta.
- El texto se pega cuando la shell lleva 300 ms sin escribir (5 s como mucho). Sin «Agregar Enter» queda escrito sin
  ejecutar.
- Al reabrir, la pestaña vuelve como una shell limpia: el comando no se repite.
- Se guardan en `quickCommands` y el último usado en `lastQuickCommand` (`data/terminals/quick-commands.ts`).
- No hay acción de agente.

## Uso de Claude

**No se enseña por ahora** (2026-12-28): la pieza se guarda para más adelante y no está puesta en ninguna pantalla.

Puesta abajo del panel de proyectos, enseña «Usado» y el porcentaje del límite de 5 horas (`nt-agent-usage`). Al pulsarlo se ven
el de 5 horas y el semanal, cuándo se reinician, de cuándo es el dato y el cambio entre «Usado» y «Restante».

- Claude Code entrega las cifras a su línea de estado. Nitu pasa la suya con `--settings`, que copia lo recibido a
  `hooks/usage.json` y ejecuta después la de la persona, si tiene (`claude_usage.rs`).
- Solo se actualiza mientras Claude trabaja en Nitu. El último dato se guarda (`claudeUsage`, `usageRemaining`).
- Sin botón de actualizar, ni plan de la cuenta, ni otros agentes. En Windows no está hecho.

## Agentes

La lista es `AGENTS` (`data/terminals/agents.ts`). Funcionan Claude y OpenCode, cada uno con su logo
(`shared/icon/LICENSE`); ChatGPT, Copilot y GLM están en la lista, pero no salen en la app.

- El programa se busca en el `PATH` de la shell de la persona, con 3 s de límite; si falla, en el de la app (en
  Windows, siempre en el de la app). Se vuelve a mirar al abrir el menú, el apartado de Ajustes y la pregunta inicial.
- Usan la configuración y los permisos normales de la persona, más los
  [argumentos extra](../settings/index.md#agentes).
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

El estado de cada agente se ve en su [pestaña](../editor/index.md#pestañas) y en la
[tarjeta de su proyecto](../projects/index.md#panel-de-proyectos) (plegada, junto al nombre). El proyecto enseña el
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
de cualquier [zona](../projects/index.md#zonas) del proyecto activo), suena un aviso corto (Web Audio) y sale una notificación del sistema con el agente, el
proyecto y qué pasa, sin nada de la conversación. Cada caso, «Ha terminado» y «Tiene una pregunta», usa su sonido y
su notificación.

- El mismo aviso de una pestaña no se repite en 10 s.
- Los cinco sonidos son notas descritas en `data/terminals/alert-sounds.ts`.
- Si el sonido propio tenía que sonar y no puede, se pide el de la notificación. No se pide con «Ninguno», con el
  sonido apagado ni con el volumen a 0.
- Los sonidos, el volumen y las notificaciones se eligen en [Ajustes](../settings/index.md#notificaciones).
- De las notificaciones, la ventana solo tiene permiso para consultarlo, pedirlo y avisar
  (`src-tauri/capabilities/default.json`).

## Retomar

- Sin mensajes todavía, al reabrir empieza una conversación nueva.
- Antes de lanzar un agente se espera a que terminen los procesos de las pestañas cerradas.
- A una conversación anterior se vuelve desde el propio agente, con su `/resume`. Así se puede entrar en una
  abierta en otra pestaña: Nitu no puede impedirlo.

## Enviar al agente

`Ctrl + L`, o clic derecho y «Enviar al agente», en el [editor de código](../editor/index.md#menú-del-clic-derecho) y
en el [diff](../changes/index.md#diff). Un error se envía
[desde la lista o desde su cuadro](../errors/index.md#enviar-al-agente).

- Desde el editor pega la ruta desde la carpeta del proyecto con sus líneas (`src/app/login.ts:12-20`, o `:12`) y debajo el
  texto en un bloque de código. Sin selección, la línea del cursor. Se quitan los caracteres de control salvo
  saltos y tabuladores (`data/terminals/agent-message.ts`).
- Desde el diff pega `src/app/login.ts:12-20 (diff)` y debajo un bloque `diff` con cada línea precedida de `+`,
  `-` o un espacio. Los números son los del archivo de ahora. Si solo hay líneas quitadas, son los de antes:
  `src/app/login.ts (diff, líneas borradas 12-14)`, o `(diff, línea borrada 12)`. Lo plegado que quede dentro de lo
  marcado va como una línea `…`.
- Un error pega `src/app/login.ts:12`, debajo `Error TS2322: ` con el mensaje entero y sus líneas de detalle, y debajo
  la línea de código en un bloque. Un aviso dice «Aviso» en vez de «Error», y sin código queda `Aviso: ` o `Error: `. Si ocupa varias líneas, `:12-20` y van todas. Si no se puede leer el archivo o ya no
  llega a esas líneas, va sin bloque. También el mensaje va sin caracteres de control.
- Es un pegado normal (`xterm.paste`): nunca manda el mensaje.
- Va al último agente cuya terminal ha tenido el foco (`recentAgents`) y, si ninguno, a la última pestaña de
  agente. Su pestaña pasa a verse, con el foco.
- Si el agente no ha arrancado, arranca y se pega cuando está listo, con 30 s de límite.
- No pega, y lo avisa, si no hay ningún agente, si tiene una pregunta o un permiso abiertos (podría
  responderlos), si se cierra o si no está listo a tiempo.

## Abrir un agente con un texto escrito

Lo usan [«Empezar» y «Abrir agente»](../issues/index.md#empezar-y-abrir-agente) de las issues: se abre una pestaña
nueva y el texto se pega en ella, con `AgentSending.sendToTab`. Va siempre a esa pestaña, no al último agente, y nunca
se pulsa `Intro`.

- Se pega cuando el agente está listo. Los 30 s de límite cuentan desde que se ve la pestaña: si es de otro proyecto,
  espera a que se entre en él.
- Con una pregunta o un permiso abiertos, espera sin pegar y pega al contestar. Si a los 30 s sigue abierta, se deja.
- Si la pestaña se cierra, el agente termina o no está listo a tiempo, no se pega en otro sitio. Un aviso dice por qué
  y lleva «Copiar el texto».
- Ese aviso no se quita solo: se va al copiar o al cerrarlo. Con varios, salen de uno en uno, y un aviso de «Enviar al
  agente» pasa delante mientras dura.
- Cada texto va a su pestaña, así que dos seguidos no se pisan. Lo que esté esperando no se guarda al salir de la app.

| Cuándo | Aviso |
| --- | --- |
| Pestaña cerrada o agente terminado | «Claude ya no está abierto y no se ha pegado el texto.» |
| La pregunta sigue abierta | «Claude tiene una pregunta o un permiso abierto y no se ha pegado el texto.» |
| No está listo | «Claude no está listo y no se ha pegado el texto.» |
| No se puede copiar | «No se ha podido copiar el texto.» |

## Pantalla

- xterm.js, con 10.000 líneas de historial y colores de los tokens, en los dos temas
  ([catálogo](../../design-system.md#funciones-de-color)).
- Se ajusta al hueco, también con el zoom. WebGL solo en las que se ven; si falla, dibujo normal.
- Los emojis y las tildes se miden con `addon-unicode-graphemes`
  ([lo que queda](../../overview.md#lo-que-hay-que-tener-en-cuenta)).
- Al cambiar de proyecto con el ratón, el foco se queda en la tarjeta.

## Letra y tamaño

Se eligen en [Ajustes](../settings/index.md#terminales), para todas las terminales. Al empezar, JetBrains Mono
a 14 px.

- Al aplicarlos cambian también en las abiertas, sin perder el texto ni el proceso: se espera a que la letra esté
  cargada, se ajustan las columnas y filas y el programa se entera del tamaño nuevo. Las ocultas se ajustan al
  volver a verse.
- JetBrains Mono va siempre detrás como alternativa: si la elegida ya no está instalada, se usa ella y la
  elección se conserva.
- La lista la da `list_monospace_fonts`, con `fontdb`: solo las familias que la propia letra marca como de ancho
  fijo, así que no coincide del todo con `fc-list`.

## Teclado y portapapeles

Con el foco en una terminal, Nitu solo se queda `Ctrl + T`, `Ctrl + W`, ir a una pestaña (`Alt + 1…9`; en
Windows, `Ctrl`) o a un [proyecto](../projects/index.md#panel-de-proyectos) (`Ctrl + 1…9`; en Windows, `Alt`),
`Ctrl + Shift + F` y el zoom. El resto va a la shell, también `Ctrl + P` y `Ctrl + S`.
`Ctrl + Shift + -` se lo queda el zoom.

| Con | Qué hace |
| --- | --- |
| `Ctrl + C` | Con selección, copia y la quita; sin ella, interrumpe |
| `Ctrl + Shift + C` | Copia la selección |
| `Ctrl + V`, `Ctrl + Shift + V` | Pega el texto |
| `Ctrl + V` sin texto en el portapapeles | Se envía al programa, para que pegue él una imagen |

## Enlaces

Se abren con `Ctrl + clic` en el navegador predeterminado, solo `http` y `https`, también los que marca el
programa (OSC 8). Al pasar por encima se dice cómo abrirlo y a dónde va. El permiso de la ventana solo deja
abrir esas direcciones.

## Cerrar

Pestañas, shells, agentes, proyectos y la ventana se cierran sin preguntar: se corta lo que haya en marcha.
Solo preguntan los [textos sin guardar](../editor/index.md#textos-sin-guardar).

- Al cerrar se manda `SIGHUP` a toda la sesión de la shell y, si no basta, `SIGKILL`. También al salir de la
  app y al recargarse la página.

## Al reabrir

- Las pestañas vuelven a su sitio, y cada shell o agente arranca cuando se ve la suya: al reabrir, la activa de
  cada zona.
- Las shells arrancan limpias, en la carpeta en la que estaban; si ya no existe, en la del proyecto.
- La carpeta de una shell se guarda al dejar la pestaña y al cerrar la ventana. Si Nitu muere de golpe, puede
  ser una anterior.
- Los agentes retoman su conversación ([cómo](#retomar)).

## Datos

Una pestaña de terminal va en `projects[].tabs` ([datos](../projects/index.md#datos)) como
`{ "kind": "terminal", "id", "cwd" }`, con `label` si la abrió un comando rápido; la de un agente añade `agent`, `conversation`, `hasMessages` y `title`.
El texto y los procesos no se guardan.

- `agents`, por agente: `hidden` y `args`; `agentsChosen`, si ya se ha contestado a la pregunta inicial
  ([Ajustes](../settings/index.md#agentes)).
- `terminal`: `font` y `fontSize`, solo lo que difiere del valor inicial
  ([Ajustes](../settings/index.md#terminales)).
- `alerts`, solo lo que difiere del valor inicial ([Ajustes](../settings/index.md#notificaciones)): `sound`
  (`false`), `volume`, `sameSound` (`true`), `doneSound`, `askingSound`, `doneNotification` (`false`) y
  `askingNotification` (`false`). Un `notification: false` guardado antes se lee como las dos notificaciones
  apagadas. Un valor no válido se descarta sin perder el resto (`data/settings/alert-settings.ts`).

## Medidas y pruebas

- Memoria del cgroup, en pantalla virtual (Xvfb): 263–331 MB recién abierta, 322–383 MB con tres terminales y
  449–535 MB con Claude. Con OpenCode, en una medida anterior, 905 MB (pico de 963 MB).
- Con Claude real se han probado retomar y enviar. Con OpenCode 2.6.7 real, abrir y enviar; sus estados, avisos
  y retomar, sin probar.
- Al recargar la página no quedan procesos.
- Probado con `vim`, no con `htop`. Sin confirmar que WebGL funcione en Xvfb.
- En Windows no se sabe en qué carpeta está una shell, así que no se guarda.
- Sin comprobar: los avisos con un agente real, la notificación real en KDE, el sonido de reserva del sistema,
  `ExitPlanMode`, `Elicitation`, `/clear`, varios subagentes a
  la vez y las marcas con un lector de pantalla.
- Sin probar: quitar un proyecto con agentes, `/resume`, el servidor de hooks sin clave, con clave mala o con un
  cuerpo demasiado grande, el menú con lector de pantalla y abrir Nitu Beta desde el menú de aplicaciones.
- Nada de los agentes está probado en Windows.
- La lista de letras, el cambio de letra y tamaño y los avisos, sin probar en Windows.

## Decisiones

- **2026-12-27** · Un texto para un agente recién abierto espera a que se conteste su pregunta, y si no se puede pegar,
  el aviso se queda, con «Copiar el texto». «Enviar al agente», en cambio, no pega y avisa en el acto.
  *Por qué:* al arrancar puede preguntar algo, y el texto de una issue no se puede volver a marcar y enviar como unas
  líneas del editor.

- **2026-12-26** · La letra de las terminales se elige de una lista, solo con las de ancho fijo, que Rust lee con
  `fontdb`. Ni se escribe a mano ni se usa `fc-list`.
  *Por qué:* las demás descuadran la terminal, y `fc-list` no existe en Windows.
- **2026-12-26** · Los sonidos de los avisos los crea la app, con notas. Ni archivos propios ni incluidos.
  *Por qué:* los propios habría que leerlos desde Rust, y los incluidos piden una licencia compatible.
- **2026-12-26** · El uso de Claude sale de su línea de estado, no de la consulta de la cuenta que usa Orca.
  *Por qué:* esta pide leer la credencial de la persona y no está documentada.
- **2026-12-26** · Cerrar no pide confirmación; solo los textos sin guardar preguntan.
  *Por qué:* quien cierra quiere cerrar, y es difícil hacerlo sin querer.
- **2026-12-26** · Al agente se le envía la referencia y el texto, sin mandar el mensaje, y va al último usado,
  sin preguntar cuál ni botón flotante sobre lo marcado.
  *Por qué:* así ve también lo que está sin guardar y la persona añade qué quiere; preguntar es un paso más y
  el botón tapa código.
- **2026-12-26** · El texto de las terminales no se guarda en el disco.
  *Por qué:* puede llevar contraseñas.
- **2026-12-26** · Con el foco en una terminal, Nitu solo se queda los atajos de pestañas y de proyectos,
  `Ctrl + Shift + F` y el zoom.
  *Por qué:* las shells y los agentes usan `Ctrl + P` y `Ctrl + S`.
- **2026-12-26** · Los agentes se lanzan con la configuración y los permisos de la persona. Nitu no los salta ni
  cambia sus ajustes.
  *Por qué:* decide la persona qué puede hacer cada agente.
- **2026-12-26** · Al reabrir, un agente retoma su conversación al entrar en su pestaña, no al arrancar la app.
  Tampoco con un botón.
  *Por qué:* cada uno gasta su memoria, y abrir varios de golpe frena el arranque.
- **2026-12-26** · La conversación y el estado de OpenCode se saben por OSC 7501, sin plugin ni `--standalone`.
  *Por qué:* lo da el propio programa; un plugin habría que instalarlo en su configuración y mantenerlo.
- **2026-12-26** · No hay historial de lo cerrado ni buscador en el menú «+».
  *Por qué:* a una conversación se vuelve con el `/resume` del agente, y no hace falta.
- **2026-12-26** · Un agente sin soporte no sale en la app; no se abre igualmente en una terminal.
  *Por qué:* quedaría sin probar.
- **2026-12-24** · El estado de Claude se sabe por hooks HTTP pasados con `--settings`.
  *Por qué:* no tocan los ajustes del usuario ni dependen de la shell, y `idle_prompt` tarda unos 60 s.
- **2026-12-24** · Que se ha concedido un permiso se sabe por OSC 7501: ningún hook lo avisa.
  *Por qué:* sin esto el estado sigue en «Esperando» hasta que acaba la herramienta. En Windows no llegan los
  estados por OSC 7501 y está sin resolver.
- **2026-12-24** · Una conversación de un agente nunca se abre en dos procesos a la vez.
  *Por qué:* comparten historial y se pierden mensajes.
- **2026-12-24** · `Ctrl + C` copia si hay selección, y la quita, e interrumpe si no.
  *Por qué:* un solo comportamiento en Linux y en Windows.

## Pendiente

- Saber por qué en Windows Claude pregunta por OSC 7501 pero no manda estados.
- Un agente que no se puede abrir deja una shell y pierde el `id` de su conversación.
- Tras `/resume` o `/clear` sin mandar nada después, al volver la conversación empieza vacía.
- El error de una terminal se queda fijo en su pestaña.
