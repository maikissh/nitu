---
description: Shell, carpeta de cada terminal, cierre de procesos, enviar al agente, imágenes, emojis y pruebas con Claude y OpenCode en Windows.
---

# Fase 2 · Terminales y agentes

Deja las terminales, Claude y OpenCode funcionando en Windows como en Linux, sin procesos sueltos al cerrar. Antes de empezar se lee entera `wiki/features/terminals/index.md`.

- [ ] **Abrir sin quedarse en blanco.** (?) `portable-pty` abre la terminal de Windows pidiendo la posición del cursor (`ESC[6n`) y espera la respuesta; xterm contesta, pero `send()` la descarta si `this.process` aún es `null` (`terminal-session.ts:327`). Comprobarlo abriendo varias shells y, aunque no falle a la vista, no perder lo que xterm responda antes de que el proceso esté listo: se envía al estarlo, en orden, como ya hace la respuesta `?` de OSC 7501 (`:340`). Con test.

- [ ] **Shell.** `user_shell()` (`pty.rs:140`) da `pwsh.exe` si está en el PATH y, si no, `powershell.exe`. La pestaña lleva el nombre de la que se abre. Con test que no dependa de lo que haya instalado.

- [ ] **Carpeta de cada shell.** Al abrir PowerShell, pasarle con `-NoExit -Command` un añadido que envuelve su `prompt`, después de cargar el perfil, y escribe la carpeta con una secuencia invisible (OSC 9;9 u OSC 7). Nitu la lee y la usa donde en Linux usa `/proc` (`terminal-sessions.ts:303-311`), así que la shell se reabre ahí.
  - No cambia lo que se ve ni el `prompt` propio de la persona, no escribe en su perfil y funciona con la ejecución de scripts restringida.
  - Se ignoran carpetas que no son del sistema de archivos (`HKLM:\`) y las que ya no existen. Vale con espacios, tildes y `'`.
  - Vale para las dos versiones de PowerShell. También para la shell que queda al salir de un agente.
  - Con test de lo que lee la secuencia y del añadido.

- [ ] **Cerrar los procesos con sus hijos.** En `src-tauri/src/windows/`, un Job Object con `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`. Cada terminal, cada servidor de lenguaje (`Server::spawn`, `language_server.rs:130`) y cada proceso que hoy se cierra con `kill_tree` va en el suyo. Cerrarlo termina todo el árbol, y si Nitu muere de golpe lo hace Windows.
  - Al cerrar una terminal se sigue avisando primero (soltar la consola, 2 s) y después se cierra el trabajo. También cuando el programa sale solo y deja hijos, como en Linux.
  - El programa que abre la persona con «Abrir en el explorador» o un enlace no va dentro.
  - Tests en Windows: un hijo en segundo plano muere al cerrar, al salir solo el programa y con un `.cmd` por medio.

- [ ] **Tests de la terminal en Windows.** Los equivalentes a los de `pty.rs:580` que tengan sentido: toda la salida antes del código de salida, escribir y cambiar el tamaño, retener la salida sin confirmar y cerrar un programa que no quiere cerrarse. Sin duplicar los auxiliares: solo cambia la orden que se lanza. El test responde a la consulta del cursor si hace falta.

- [ ] **Ajustar la terminal a Windows.** Pasar a xterm `windowsPty: { backend: 'conpty', buildNumber }` (`terminal-session.ts:89`), con el número de Windows que da Rust, y comprobar con PowerShell y Claude: emojis simples y compuestos, `ñ` y tildes, y cambiar el tamaño con texto largo. Si con `windowsPty` y el ancho Unicode no se arreglan los emojis, se deja la mejor opción y se escribe como límite. No se incluye el motor de Microsoft.

- [ ] **Teclas y pegado.** Con Claude en Windows, `Ctrl + V` sin texto en el portapapeles manda `Alt + V` (`\x1bv`) en vez de `\x16` (`terminal-clipboard.ts:57`); en las shells y en OpenCode, lo que cada uno entienda, comprobado. Revisar `Shift + Intro`, `Ctrl + Retroceso`, `Ctrl + C` con y sin selección, y un comando rápido de varias líneas en PowerShell: sin «Agregar Enter» no debe ejecutarse solo. (?) Si PowerShell 5.1 lo ejecuta línea a línea y no tiene arreglo limpio, se escribe como límite. Con tests de lo que cambie.

- [ ] **Estado de Claude y enviar al agente.** Comprobar con Claude real si en Windows llegan sus estados por OSC 7501 después de contestar a su `?`, y si la respuesta llega entera. Si tiene arreglo en Nitu, arreglarlo.
  - Si no llegan: solo en Windows y solo para Claude, `hasSettled()` (`terminal-session.ts:357`) lo da por listo cuando tiene `bracketedPasteMode` y su salida lleva quieta el mismo tiempo que hoy se exige. No se pega con una pregunta o un permiso abiertos que Nitu conozca por los hooks.
  - Al conceder un permiso el estado no debe quedarse en «Tiene una pregunta» más de lo necesario: sin OSC 7501 se quita con el siguiente hook. Escribirlo si queda así.
  - Está hecho cuando `Ctrl + L`, enviar un error y «Abrir agente» de una issue pegan el texto en Claude, sin enviarlo. Con tests.

- [ ] **Claude y OpenCode de principio a fin.** En Nitu Dev, en una carpeta de prueba: abrir, trabajar, pregunta de permiso, terminar, interrumpir con `Esc`, `/clear`, cerrar la pestaña, reabrir Nitu y retomar. Mirar el título (Windows puede poner la ruta del `.exe`: no debe quedar como título) y que no queden procesos.
  - OpenCode depende entero de OSC 7501 (`terminal-sessions.ts:253-276`). Si está instalado con npm es un `.cmd`: probar argumentos extra con espacios y con `&`, `%` y `^`. Si en Windows no llegan sus estados, se escribe qué se pierde.
  - Si OpenCode no está instalado, no se instala: se dice y se deja como sin probar. No es un fallo de la tarea.
  - Lo que no se pueda comprobar sin ver la pantalla va a la lista de la parte 5.

- [ ] **Letras, avisos y bandeja.** La lista de letras de ancho fijo sale con las de Windows y cambiarla funciona. Al terminar un agente, suena el aviso y sale la notificación. El sonido de reserva (`agent-alerts.ts:19`) usa un nombre de Linux: en Windows, uno que exista. La bandeja abre y cierra, y abrir la app dos veces trae la ventana. En desarrollo, la notificación puede salir a nombre de otra app: se vuelve a mirar en la parte 5.

- [ ] **Comprobar la parte 2.** Todo lo de «Comprobar» del [plan](tareas.md#tareas) pasa en Windows. En Nitu Dev, abierta desde PowerShell: tres shells y un Claude, dividir la pantalla, cerrar pestañas, recargar la página, salir desde la bandeja y terminar Nitu de golpe por su PID; después no queda ningún proceso de los que abrió.
