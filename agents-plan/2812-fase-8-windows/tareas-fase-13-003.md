---
description: Claude y OpenCode probados de principio a fin en Windows, los avisos de los otros trece agentes con el simulador y «Enviar al agente».
---

# Fase 3 · Agentes

Deja Claude y OpenCode funcionando en Windows como en Linux, y los avisos de los otros trece revisados. Antes de empezar se leen `wiki/features/terminals/` (`agentes.md`, `conexion.md`, `enviar.md`, `catalogo.md`) y `wiki/rust/terminales.md`.

- [ ] **El mensajero en Windows.** Los hooks que ejecutan un programa llaman a `nitu.exe --nitu-hook` (`main.rs:1-7`, `hook_messenger.rs`), que en la versión compilada no tiene consola. Comprobar, con una compilación sin depuración, que desde `cmd`, PowerShell 5.1, PowerShell 7 (si está) y Git Bash recibe la entrada estándar entera, con tildes, y que quien lo llama espera a que acabe. Arreglar lo que falle, con test.

- [ ] **Con qué consola ejecuta sus hooks cada agente.** Averiguar en la documentación o el código de Claude, Codex, Copilot, Cursor, Gemini, Antigravity, Grok, Qwen Code, Kimi, ZCode y Muse si en Windows usan `cmd`, PowerShell o Git Bash, y qué carpeta de configuración usan. Dejarlo en `agents-plan/2812-fase-8-windows/tareas-fase-13/hooks-en-windows.md`, con cabecera `description`: una tabla con el agente, la consola, la carpeta, la fuente y si coincide con lo que hace Nitu (`launch_hooks.rs`, `codex_hooks.rs`, `agent_folder.rs`). Lo que no se encuentre se dice; no se supone.

- [ ] **Corregir los avisos.** Con la tabla anterior, cambiar las órdenes que no coincidan, y el simulador (`tests/agents/simulator.mjs`) para que ejecute cada una con su consola real. Además:
  - El hook `SessionStart` de Claude (`agent_hooks.rs:105`) usa `"$NITU_HOOK_PROGRAM" --nitu-hook`, que solo entiende `sh`. Sin él no se guarda la conversación tras `/resume`.
  - Codex instalado con npm es un `.cmd` y hoy se abre sin avisos ni retomar (`launch_hooks.rs:161-163`): pasarle los avisos igual, si se puede hacer sin que `cmd` rompa las comillas.
  - Está hecho cuando los tests simulados pasan en Windows con rutas con espacios.

- [ ] **Argumentos de un `.cmd`.** Un argumento extra con `&`, `|`, `^`, `%` o comillas, o una carpeta de usuario con `&`, llega entero al agente y nunca ejecuta otra cosa (`windows/scripts.rs`; `portable-pty` solo entrecomilla si hay espacios). Si algo no se puede pasar con seguridad, se rechaza diciendo por qué. Con tests.

- [ ] **Estados por OSC 7501.** Con Claude real, comprobar si en Windows llegan sus estados después de contestar a su `?`, y si la respuesta le llega entera (la fase 2 ya no la pierde). Lo mismo con OpenCode.
  - Si falta la CLI de OpenCode, instalarla como dice su web: la persona ha dado permiso. Si pide una cuenta o una clave, no se crea ninguna: se prueba lo que se pueda y se dice.
  - Apuntar qué llega y qué no en `hooks-en-windows.md`. Si tiene arreglo en Nitu, arreglarlo.

- [ ] **Enviar al agente.** Hoy, sin ningún estado por OSC 7501, `hasSettled()` (`terminal-session.ts:419-430`) no los da nunca por listos. Si siguen sin llegar: solo en Windows, y para Claude y OpenCode, están listos cuando tienen `bracketedPasteMode` y su salida lleva quieta el mismo tiempo que hoy se exige. No se pega con una pregunta o un permiso abiertos que Nitu conozca.
  - Al conceder un permiso a Claude, sin OSC 7501 «Tiene una pregunta» se quita con el siguiente hook. Escribirlo en la wiki si queda así.
  - Está hecho cuando `Ctrl + L`, enviar un error, «Abrir agente» de una issue y empezar una issue en un worktree pegan el texto en el agente sin enviarlo. Con tests.

- [ ] **Pegar imágenes.** Con Claude en Windows, `Ctrl + V` sin texto en el portapapeles manda `Alt + V` (`\x1bv`) en vez de `\x16` (`terminal-clipboard.ts:62-64`). En OpenCode, lo que entienda, comprobado. En las shells no cambia nada. Con tests.

- [ ] **Claude y OpenCode de principio a fin.** En Nitu Beta, en una carpeta de prueba: abrir, trabajar, pregunta de permiso (concedido y denegado), terminar, interrumpir con `Esc`, `/clear`, `/resume`, cerrar la pestaña, reabrir Nitu y retomar.
  - El título de la conversación no puede ser la ruta de un `.exe` (`conversation-titles.ts`).
  - Si en OpenCode no llegan los estados, no hay conversación guardada ni título: buscar si se puede saber de otra forma ya usada en Nitu; si no, se escribe qué se pierde.
  - Seleccionar con el ratón cuando el agente lo captura, y los hooks propios de la persona, siguen funcionando.
  - No quedan procesos al cerrar.

- [ ] **Los otros trece.** Que Nitu los encuentra si están (`.exe` y `.cmd`), que el menú y Ajustes dicen bien cuáles faltan, y que ocultar un agente quita lo que Nitu escribió en su carpeta, con tests en carpetas temporales. No se instala ninguno ni se toca la carpeta real de ninguno. En la wiki quedan como «probado solo con el simulador».

- [ ] **Comprobar la fase 3.** Todo lo de «Comprobar» del [plan](tareas-fase-13.md#tareas) pasa en Windows. En Nitu Beta, un Claude y un OpenCode a la vez en dos proyectos: los avisos llegan al que toca, y tras reabrir cada uno retoma lo suyo.
