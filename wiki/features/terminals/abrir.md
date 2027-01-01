---
description: "Abrir terminales, menú «+», comandos rápidos, cerrar y reabrir."
---

# Abrir terminales, menú «+», comandos rápidos, cerrar y reabrir

Shells y agentes dentro de Nitu, en pestañas junto a las de archivos ([pestañas](../editor/pestanas.md#pestañas)).
Cada proyecto tiene las suyas, sin ruta propia. Los agentes se usan por su CLI; verlos como chat queda para más
adelante.

## Abrir

- `Ctrl + T` abre la shell de la persona en la carpeta del proyecto, en la
  [zona activa](../projects/espacio-de-trabajo.md#zonas). En Linux es la de su cuenta (`getpwuid_r`) y, de reserva,
  `$SHELL` y `/bin/sh`; en macOS, `$SHELL`, la de su cuenta y `/bin/zsh`, como de inicio de sesión; en Windows, PowerShell 7 (`pwsh`) si está y, si no, la 5.1, con su ruta completa. El «+» de la barra abre el [menú](#menú-), donde en Windows
  también se puede elegir [CMD](#cmd-en-windows).
- La pestaña de una shell lleva su nombre; la de un agente, el del agente y su logo, con el título de la
  conversación al pasar el ratón. Con varias iguales en un proyecto, un número según su orden.
  Un [nombre elegido](../editor/ordenar-y-fijar.md#cambiar-el-nombre) sustituye a ese.
- Si en una shell se escribe [un agente](catalogo.md#escritos-en-una-shell), su pestaña toma su nombre y su logo hasta
  que se sale. Se mira el programa en primer plano cuando la terminal escribe algo. Solo cambia la pestaña: no tiene estado, avisos
  ni se retoma.
- Si no se puede abrir, la vista dice por qué. Al salir de la shell se cierra su pestaña, sin preguntar.
- Si un agente no se puede abrir, su pestaña pasa a ser una shell y lo dice. Con una conversación empezada sigue siendo
  del agente, con el motivo escrito, y lo vuelve a intentar al entrar otra vez en ella.
- El aviso de un fallo al escribir o al abrir un enlace se quita al volver a escribir.
- Siguen vivas, con su texto, al cambiar de pestaña o de proyecto.

## La carpeta de una shell en Windows

Windows no da la carpeta de otro proceso. Al abrir la shell, Nitu le pasa con `-NoExit -Command` un añadido que envuelve
su `prompt`, después del perfil de la persona, y escribe la carpeta con una secuencia invisible (OSC 9;9) en cada línea
(`windows/terminals/shell.rs`). Conserva lo que el `prompt` sabía de si falló la orden anterior. Sirve para reabrir la shell ahí y
para saber si está dentro de un worktree que se borra. Con esto PowerShell ya no enseña su cabecera al abrirse.

## CMD en Windows

- Solo se abre desde el menú «+». `Ctrl + T`, los comandos rápidos y el resto siguen abriendo PowerShell, y no hay
  ajuste para cambiarlo. En Linux no existe.
- La pestaña se llama «cmd», con número si hay varias. Sigue siendo CMD al reabrir y al reintentar, y al dividir desde
  ella sale otra CMD, en la carpeta del proyecto.
- La carpeta se sigue como en PowerShell: la secuencia OSC 9;9 va en su `PROMPT`, delante del que tenga la persona, o
  de `$P$G`.
- `Shift + Intro` en CMD actúa como `Intro` y ejecuta la línea: CMD no puede bajar de línea sin ejecutar. Un programa
  con pegado con corchetes abierto dentro sigue recibiendo el salto de línea.

## Menú «+»

Está junto a las pestañas, también sin ninguna; sin proyecto, desactivado.

| Opción | Qué hace |
| --- | --- |
| «Nueva terminal» (icono, en Linux) | Abre una shell |
| «PowerShell» y «CMD» (iconos, en Windows) | Abren esa shell; «PowerShell» sale seleccionada. El de CMD va dentro de un recuadro |
| «Nuevo archivo» (icono) | Crea `sin-titulo.md` (o `sin-titulo-2.md`…; en inglés, `untitled.md`) en la carpeta del proyecto y lo abre |
| «Ajustes de agentes» (icono) y «Ajustes de agentes…» | Abren [Ajustes](../settings/agentes-y-lenguajes.md#agentes) en «Agentes» |
| [Los agentes](catalogo.md) | Abren uno en una pestaña. Solo salen los habilitados e instalados; mientras no se sabe cuáles lo están, todos los habilitados |

- Se usa con las flechas, `Intro` o espacio y `Esc`. También se cierra con `Tab`, al pulsar fuera o al salir de la
  ventana. Si el foco estaba dentro, vuelve a donde estaba.
- Qué agentes se habilitan se pregunta [la primera vez](../settings/primera-apertura.md#primera-apertura) y se cambia en
  Ajustes.

En Linux, lo que se compone con una tecla muerta (tildes, diéresis) lo envía Nitu (`terminal-composition.ts`): con
WebKitGTK, xterm repetía las letras anteriores.

`Shift + Intro` baja de línea sin enviar (manda `Esc` `Intro`, como `Alt + Intro`).

`Ctrl + Retroceso` borra la palabra anterior (manda `Ctrl + W` al programa).

`Alt + F4` no llega al programa: hace lo mismo que la ✕ de la ventana.

## Comandos rápidos

Al final de cada barra de pestañas (`nt-quick-commands`): «▶» con la etiqueta del último usado y una flecha con la
lista. Sin ninguno, solo «▶», que abre la lista.

- En la lista, cada comando se ejecuta, duplica, edita o borra (sin preguntar), y «Agregar comando…» abre la
  ventana: etiqueta, comando de una o varias líneas, si sale solo en el proyecto (por defecto) o en
  todos, y «Agregar Enter». Se guarda con «Guardar» o con `Ctrl + Enter`, que se ve en el botón.
- Se ejecuta siempre en una terminal nueva, en la carpeta del proyecto o worktree activo y en la zona activa. La pestaña lleva la
  etiqueta.
- El texto se pega cuando la shell lleva 300 ms sin escribir (5 s como mucho). Sin «Agregar Enter» queda escrito sin
  ejecutar.
- Al reabrir, la pestaña vuelve como una shell limpia: el comando no se repite.
- Se guardan en `quickCommands` y el último usado en `lastQuickCommand` (`data/terminals/session/quick-commands.ts`).
- Los de un proyecto valen en todos sus [worktrees](../projects/datos.md#worktrees).
- No hay acción de agente.

## Cerrar

Pestañas, shells, agentes, proyectos y la ventana se cierran sin preguntar: se corta lo que haya en marcha.
Solo preguntan los [textos sin guardar](../editor/guardado.md#textos-sin-guardar), cerrar una
[pestaña fijada](../editor/ordenar-y-fijar.md#fijar), quitar un proyecto y
[borrar un worktree](../projects/worktrees.md#borrar).

- En Linux, al cerrar se manda `SIGHUP` a toda la sesión de la shell y, si no basta, `SIGKILL`. En Windows se cierra
  la consola y su [Job Object](../../rust/windows.md#procesos): muere todo lo lanzado desde la pestaña, también lo que
  quedaba en segundo plano. También al salir de la app y al recargarse la página.

## Al reabrir

- Las pestañas vuelven a su sitio, y cada shell o agente arranca cuando se ve la suya: al reabrir, la activa de
  cada zona.
- Las shells arrancan limpias, en la carpeta en la que estaban; si ya no existe, en la del proyecto.
- La carpeta de una shell se guarda al dejar la pestaña y al cerrar la ventana. Si Nitu muere de golpe, puede
  ser una anterior.
- Los agentes [con estado](agentes.md) retoman su conversación ([cómo](conexion.md#retomar)); los demás empiezan de
  nuevo.

## Datos

Una pestaña de terminal va en `projects[].tabs` ([datos](../projects/datos.md#datos)) como
`{ "kind": "terminal", "id", "cwd" }`, con `shell: "cmd"` si es CMD, `label` si la abrió un comando rápido, `name` si se le ha cambiado el nombre y `pinned` si está
fijada; la de un agente añade `agent` y, si el
agente retoma, `conversation`, `hasMessages` y `title`. `conversation` está desde que se abre si el id lo pone Nitu
(Claude, OpenCode y GitHub Copilot) y, en los demás, desde que ellos lo dan. En Pi es una ruta.
El texto y los procesos no se guardan.

- `agents`, por agente: `hidden` y `args`; `agentsChosen`, si ya se ha contestado a la pregunta inicial
  ([Ajustes](../settings/agentes-y-lenguajes.md#agentes)).
- `terminal`: `font` y `fontSize`, solo lo que difiere del valor inicial
  ([Ajustes](../settings/editor-y-terminales.md#terminales)).
- `alerts`, solo lo que difiere del valor inicial ([Ajustes](../settings/notificaciones-y-proyectos.md#notificaciones)): `sound`
  (`false`), `volume`, `sameSound` (`true`), `doneSound`, `askingSound`, `doneNotification` (`false`) y
  `askingNotification` (`false`). Un `notification: false` guardado antes se lee como las dos notificaciones
  apagadas. Un valor no válido se descarta sin perder el resto (`data/settings/alerts/alert-settings.ts`).
