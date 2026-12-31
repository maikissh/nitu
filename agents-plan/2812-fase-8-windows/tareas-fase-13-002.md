---
description: Shell, carpeta de cada terminal, cierre de procesos con sus hijos, nombre del agente escrito a mano, emojis, teclas, avisos y bandeja en Windows.
---

# Fase 2 · Terminales y procesos

Deja las terminales de Windows como las de Linux, sin procesos sueltos al cerrar. Antes de empezar se leen `wiki/features/terminals/` (`abrir.md`, `carpetas.md`, `pantalla.md`) y `wiki/rust/terminales.md`.

- [ ] **Abrir sin quedarse en blanco.** (?) `portable-pty` abre la terminal pidiendo la posición del cursor (`ESC[6n`) y xterm contesta, pero `send()` descarta la respuesta si `process` aún es `null` (`terminal-session.ts:379-386`). Comprobarlo abriendo varias shells y, aunque no se vea el fallo, no perder lo que xterm responda antes de que el proceso esté listo: se envía al estarlo, en orden, como ya hace la respuesta `?` de OSC 7501 (`:392-398`). Con test.

- [ ] **Cerrar los procesos con sus hijos.** En `src-tauri/src/windows/`, un Job Object con `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`. Van cada uno en el suyo: cada terminal, cada servidor (`Server::spawn`, `language_server.rs:139`) y cada proceso que hoy se cierra con `kill_tree` (`github_cli.rs`, `type_errors.rs`, `language_packages.rs`). Cerrarlo termina todo el árbol, y si Nitu muere de golpe lo hace Windows.
  - Al cerrar una terminal se avisa primero (soltar la consola, 2 s) y después se cierra el trabajo. También cuando el programa sale solo y deja hijos, como en Linux.
  - No va dentro lo que debe seguir vivo sin Nitu: el explorador, un enlace abierto en el navegador y el instalador de una actualización.
  - Tests en Windows: un hijo en segundo plano muere al cerrar, al salir solo el programa y con un `.cmd` por medio.

- [ ] **Procesos de una terminal.** En `src-tauri/src/windows/`, la lista de procesos del sistema con su padre (`CreateToolhelp32Snapshot`), para dar lo que en Linux sale de `/proc`: `tree` y `kill` de `folder_use.rs` (`:135-138`, `:186-187`) y `busy` y `program` de `pty.rs:444-451`. Cuidado con los PID reutilizados: un hijo no puede ser más antiguo que su padre. Con tests.

- [ ] **Agente escrito a mano.** Al escribir `claude` u otro agente en PowerShell, la pestaña toma su nombre y su logo hasta que se sale, con la tarea anterior. `agentRunning` (`agents.ts:284-291`) tiene que reconocer `claude.exe`, `node.exe` y los `.cmd` de npm, y no confundir otro `node` con un agente. Igual que en Linux: solo cambia la pestaña. Con tests.

- [ ] **Shell.** `user_shell()` (`pty.rs:149-155`) da `pwsh.exe` si está instalado y, si no, `powershell.exe`. `portable-pty` toma el `PATH` del registro y no el de la app: usar la ruta completa encontrada. La pestaña lleva el nombre de la que se abre. Con test que no dependa de lo que haya instalado.

- [ ] **Carpeta de cada shell.** Al abrir PowerShell, pasarle con `-NoExit -Command` un añadido que envuelve su `prompt`, después de cargar el perfil, y escribe la carpeta con una secuencia invisible. Nitu la lee y la usa donde en Linux usa `/proc`: reabrir la shell ahí (`terminal-sessions.ts:446-454`) y saber si una terminal está dentro de un worktree que se borra (`folder_use.rs:144-150`).
  - Si es OSC 9;9, convive con el progreso `9;4`, que ya usa el mismo manejador (`terminal-session.ts:411-417`).
  - No cambia lo que se ve ni el `prompt` de la persona, no escribe en su perfil y funciona con la ejecución de scripts restringida, en las dos versiones de PowerShell y en la shell que queda al salir de un agente.
  - Se ignoran las carpetas que no son del sistema de archivos (`HKLM:\`) y las que ya no existen. Vale con espacios, tildes y `'`.
  - Con test de la secuencia y del añadido.

- [ ] **Tests de la terminal en Windows.** Los equivalentes a los de `pty.rs:617`, `closing.rs:34` y `folder_use.rs:189` que tengan sentido: toda la salida antes del código de salida, escribir y cambiar el tamaño, retener la salida sin confirmar y cerrar un programa que no quiere cerrarse. Sin duplicar los auxiliares: solo cambia la orden que se lanza. El test responde a la consulta del cursor si hace falta.

- [ ] **Emojis y tamaño.** Pasar a xterm `windowsPty: { backend: 'conpty', buildNumber }` (`terminal-session.ts:109-120`), con el número de Windows que da Rust, y comprobar con PowerShell: emojis simples y compuestos, `ñ` y tildes, y cambiar el tamaño con texto largo. Si no se arreglan, se deja la mejor opción y se escribe como límite. No se incluye el motor de Microsoft.

- [ ] **Teclas y pegado en la shell.** Comprobar y arreglar `Shift + Intro`, `Ctrl + Retroceso` ((?) PowerShell puede no entender el `Ctrl + W` que manda Nitu), `Ctrl + C` con y sin selección, tildes, `AltGr` (`@`, `#`, `€`, `\`) y un comando rápido de varias líneas: sin «Agregar Enter» no debe ejecutarse solo. (?) Si PowerShell 5.1 lo ejecuta línea a línea y no tiene arreglo limpio, se escribe como límite. Con tests de lo que cambie.

- [ ] **Sonido, avisos y letras.** El sonido de reserva es `message-new-instant` (`agent-alerts.ts:18`), un nombre de Linux: en Windows deja la notificación muda. Usar uno que exista (`Default`, `IM`, `Mail`, `Reminder` o `SMS`). Al terminar un agente, suena el aviso y sale la notificación; en desarrollo puede salir a nombre de PowerShell, y se vuelve a mirar en la fase 6. La lista de letras de ancho fijo sale con las de Windows y cambiarla funciona.

- [ ] **Bandeja y ventana.** En Windows, clic izquierdo en la bandeja abre Nitu y clic derecho, el menú (`tray.rs:92`); en Linux no cambia nada. El menú sale en el idioma elegido y sus tres opciones funcionan. Abrir la app dos veces trae la ventana. (?) Al minimizar estando maximizada, `window_size.rs:45` puede guardar que no lo estaba: al reabrir debe salir maximizada. Con test de lo que cambie.

- [ ] **Comprobar la fase 2.** Todo lo de «Comprobar» del [plan](tareas-fase-13.md#tareas) pasa en Windows. En Nitu Beta, abierta desde PowerShell: tres shells, una con un servidor en segundo plano; dividir la pantalla, cerrar pestañas, recargar la página, salir desde la bandeja y terminar Nitu de golpe por su PID. Después no queda ningún proceso de los que abrió, y al reabrir cada shell está en su carpeta.
