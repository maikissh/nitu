---
description: "Fase 0: prototipo desechable en Tauri con terminal, Claude, editor y chat mínimo, más el stack y las guías de Windows y Linux."
---

# Fase 0 · Prueba rápida

Construir en `prototype/` una app mínima que responda, en Linux y en Windows, a las cuatro preguntas de la fase 0 de `raw/roadmap.md`. De paso, dejar escrito el stack y cómo instalar y ejecutar en cada sistema.

## Intención

Todavía no hay código. Antes de construir Nitu hay que saber si la base elegida aguanta, porque cambiarla después sería caro:

- Tauri usa la vista web del sistema (WebView2 en Windows, WebKitGTK en Linux). No sabemos si una terminal y un editor van fluidos en las dos.
- La fase 2 necesita saber cuándo un agente ha terminado o está esperando.
- La fase 6 necesita pasar de CLI a chat sin perder la conversación.

Al acabar tiene que haber una respuesta con datos para cada pregunta. **El objetivo son las respuestas, no el código**: el prototipo se borra al cerrar la fase. Una respuesta negativa bien comprobada también vale.

La persona prueba en Windows después, en otro equipo, clonando el repositorio y compilando allí. No sabe cómo se hace, así que necesita unas guías claras.

## Contexto

### El repositorio

- No hay `src/` ni wiki, solo `wiki/.gitkeep`.
- `.gitignore` ignora `src-tauri/target/` solo en la raíz: no cubre `prototype/src-tauri/target/`. `node_modules/`, `dist/` y `.angular/` sí valen a cualquier nivel.
- `scripts/check-styles.mjs` solo mira `src/` de la raíz, así que no revisa el prototipo.
- El stack está hoy repartido: una tabla «Stack» en `schema/arch/frontend.md` (Angular, SASS y Vitest) y la norma de `schema/update.md` de escribirlo en `wiki/overview.md`.

### El equipo Linux (23/12/2026)

CachyOS (Arch), Wayland, gráficos Intel y NVIDIA RTX 3050. Node 24.22.3, npm 12.2.3, Rust 1.100.1, `webkit2gtk-4.1` 2.54.5, Claude Code 2.1.357. La shell de la persona es fish.

### Versiones consultadas

| Paquete | Versión | Nota |
| --- | --- | --- |
| `tauri` | 2.13.1 | La 3 está en alfa: no se usa. Pide Rust 1.92 o posterior |
| `@tauri-apps/cli`, `@tauri-apps/api` | 2.13.1, 2.13.0 | |
| `@angular/core` | 22.3.4 | Pide Node `^22.22.3`, `^24.15.0` o `>=26` |
| `@xterm/xterm` | 6.0.0 | Con `addon-fit` 0.11.0 y `addon-webgl` 0.19.0 |
| `codemirror` | 6.0.2 | Más el lenguaje de TypeScript de CodeMirror |
| `portable-pty` | 0.9.0 | Terminales en Linux y Windows |

### Claude Code: lo documentado

Fuentes: [hooks](https://code.claude.com/docs/en/hooks.md), [sesiones](https://code.claude.com/docs/en/sessions.md), [modo sin interfaz](https://code.claude.com/docs/en/headless.md), [terminal](https://code.claude.com/docs/en/terminal-config.md) y [CLI](https://code.claude.com/docs/en/cli-reference.md).

- `--session-id <uuid>` fija el id de la conversación y `--resume <id>` la continúa.
- `--settings <fichero o JSON>` se aplica solo a esa sesión. Al reanudar no se restaura: hay que volver a pasarlo.
- Hay hooks de tipo `http`: Claude envía el JSON del evento por POST. `SessionStart` no los admite.
- `Stop` salta al acabar un turno, pero no si se interrumpe. En ese caso salta `Interrupt` (desde la 2.1.335).
- La notificación `idle_prompt` tarda unos 60 s, y las de permiso solo salen cuando parece que no estás en la terminal. No sirven como aviso inmediato; `PermissionRequest` es anterior.
- OSC 7501 (desde la 2.1.295) comunica a la terminal si la sesión trabaja, espera o ha terminado, sin configurar nada. Claude comprueba antes si la terminal lo admite. **No se ha encontrado la especificación.**
- Si dos procesos abren la misma sesión a la vez, ambos escriben en el mismo historial y se pueden perder mensajes.
- Con `claude -p`, lo que pide permiso se deniega si nadie responde.

### Sin confirmar: se comprueba al aplicar

- Que los hooks de `--settings` se suman a los del usuario y no los sustituyen.
- Que el id no cambia al ir de la CLI al chat y volver.
- Qué evento salta cuando Claude hace una pregunta con opciones.

### Riesgos

- **WebKitGTK con NVIDIA:** Tauri avisa de ventanas en blanco, errores en Wayland y WebGL lento ([Linux Graphics Issues](https://v2.tauri.app/develop/debug/linux-graphics/)). Por eso se mide con WebGL y sin él.
- **Claude en Windows:** puede estar instalado como `.exe` o como `.cmd`, y un `.cmd` no se abre directamente como un ejecutable.

## Qué se construye

### Pantalla

- **Barra superior:** carpeta de trabajo (campo de texto con la ruta), botones «Shell», «Claude», «Pasar a chat» / «Volver a la CLI» y «Archivo grande», interruptor de WebGL, estado de Claude y medidas.
- **Izquierda:** la terminal o el chat.
- **Derecha:** el editor.

Izquierda y derecha se ven a la vez. Sin marca, temas ni pestañas. Textos en español.

### Teclas en la terminal

Iguales en Linux y Windows:

| Tecla | Qué hace |
| --- | --- |
| `Ctrl + C` con selección | Copia |
| `Ctrl + C` sin selección | Interrumpe |
| `Ctrl + V` | Pega |
| `Ctrl + Shift + C` y `Ctrl + Shift + V` | Copian y pegan |

### Estado de Claude

| Texto | Evento |
| --- | --- |
| Trabajando | `UserPromptSubmit`, `PreToolUse`, `PostToolUse` |
| Esperando | `PermissionRequest` y las preguntas de Claude (evento por comprobar) |
| Terminado | `Stop`, `StopFailure`, `Interrupt` |
| Cerrado | El proceso acaba |

Rust abre un puerto libre solo en `127.0.0.1`, con la biblioteca estándar, y exige una clave aleatoria por ejecución. Solo escucha y responde vacío: nunca aprueba ni deniega nada.

### Medidas

| Prueba | Se da por bueno |
| --- | --- |
| Abrir un TypeScript generado de 50.000 líneas (unos 2 MB) | Menos de 1 s |
| Recorrerlo de arriba abajo | Sin tirones; se apuntan los FPS |
| Escribir mientras la terminal saca 100.000 líneas | Sin retraso visible; se apuntan tiempo y FPS |

La decisión final es la impresión de la persona, con estas cifras como apoyo.

## Tareas

El prototipo no tiene que cumplir `schema/arch/` (estilos, carpetas, tests), pero sí funcionar en Linux y Windows: rutas y shells sin dar por hecho el sistema. Se usa `npm`. No se añaden más dependencias que las de este plan. No se hacen commits.

- [✅] **1. Stack en un solo sitio.** Crear `schema/arch/stack.md` con cada tecnología, su versión, para qué se usa y su estado.
  - Decididos: Tauri 2, Angular 22, SASS y Vitest. En prueba: xterm.js (con `fit` y `webgl`), CodeMirror 6 y `portable-pty`.
  - En `schema/arch/frontend.md`, cambiar la tabla «Stack» por un enlace, conservando las dos normas que tiene debajo (sin librería de UI y dependencias con permiso).
  - En `schema/update.md`, la tabla «Un dato, un sitio» y la descripción de `overview.md` dicen que el stack está en `schema/arch/stack.md`. Ajustar también la mención de `schema/read.md`.
  - En `CLAUDE.md`, añadir `docs/` a «Estructura» y `stack.md` a «Qué leer».
  - Hecho cuando el stack solo está detallado en `stack.md` y los enlaces funcionan.
- [✅] **2. Proyecto base.** Crear en `prototype/` una app de Tauri 2 con Angular 22 y la pantalla descrita, con los botones aún sin función. Incluir `prototype/.gitignore` con `src-tauri/target/`.
  - Hecho cuando `npm run tauri dev` abre la ventana, `npm run tauri build -- --no-bundle` genera el ejecutable y `git status` no muestra archivos compilados.
- [✅] **3. Terminal.** Con `portable-pty` y xterm.js, el botón «Shell» abre la shell del usuario en la carpeta de trabajo: `$SHELL` en Linux y PowerShell en Windows.
  - Escribir, recibir texto, cambiar de tamaño y cerrar el proceso al cerrar la terminal o la app.
  - La salida viaja en bloques de bytes sin romper caracteres como tildes o emojis.
  - Hecho cuando funcionan la shell y un programa de pantalla completa, se adapta al redimensionar y no quedan procesos al cerrar.
- [✅] **4. Copiar, pegar y WebGL.** Aplicar la tabla de teclas y el interruptor de WebGL. Si WebGL falla, seguir sin él y mostrarlo.
  - Usar el portapapeles del navegador; solo si falla, añadir el plugin oficial de Tauri (`tauri-plugin-clipboard-manager` 2.x) y anotarlo en `stack.md`.
  - Al pegar varias líneas no se ejecutan una a una si la shell admite pegado protegido.
  - Hecho cuando se cumple cada fila de la tabla, también con otra aplicación.
- [✅] **5. Editor y medidas.** CodeMirror 6 con TypeScript. «Archivo grande» genera las 50.000 líneas en memoria, sin leer ni guardar nada en disco. Mostrar el tiempo de apertura y los FPS, y añadir un botón que recorra el archivo y otro que saque 100.000 líneas en la terminal, midiendo ambos.
  - Hecho cuando se obtienen todas las cifras de «Medidas», con WebGL y sin él en la terminal.
- [✅] **6. Claude y su estado.** El botón «Claude» lo abre directamente en la terminal, con un `--session-id` nuevo y los hooks HTTP en un fichero temporal pasado con `--settings`. Nunca se tocan los ajustes del usuario.
  - Localizar `claude` en el `PATH`; en Windows, admitir `.exe` y `.cmd`. Si no está, decirlo en pantalla.
  - Mostrar el estado según la tabla y un registro de eventos con su hora.
  - Registrar las secuencias OSC 7501 que lleguen. Si se ve cómo pregunta Claude por la compatibilidad, probar a responder. Si no se aclara pronto, anotarlo y seguir: no bloquea la tarea.
  - Hecho cuando el estado es correcto en un turno normal, un permiso, una pregunta con opciones y una interrupción con `Esc`, y se sabe si los hooks propios del usuario siguen funcionando.
- [✅] **7. De CLI a chat y vuelta.** «Pasar a chat» cierra la CLI, **espera a que el proceso termine** y continúa la misma sesión con `claude -p --resume <id> --input-format stream-json --output-format stream-json --verbose`. «Volver a la CLI» hace lo contrario con `claude --resume <id>` y vuelve a pasar `--settings`.
  - Chat: lista de mensajes de texto, con los anteriores, y un campo para escribir. Sin formato. Lo que pida permiso se deniega y se muestra.
  - El botón está desactivado mientras Claude trabaja y hasta que haya un primer mensaje.
  - Hecho cuando un dato dicho en la CLI se recuerda en el chat, otro dicho en el chat se recuerda al volver, el id es el mismo y nunca hay dos procesos con la sesión.
- [✅] **8. Guías y hoja de pruebas.** Escribir en español claro y conciso, con los comandos listos para copiar:
  - `docs/Windows.md` y `docs/Linux.md`: qué instalar, comprobar la instalación, clonar, arrancar, generar el ejecutable y dónde queda, y problemas frecuentes. Seguir los [requisitos de Tauri](https://v2.tauri.app/start/prerequisites/).
  - Windows: Build Tools con «Desktop development with C++», Rust con `winget install --id Rustlang.Rustup` y `rustup default stable-msvc`, Node, Git, Claude Code y WebView2, que ya viene en Windows actuales.
  - Linux: Arch, Debian/Ubuntu y Fedora. Comprobar los nombres de los paquetes de Arch: `libappindicator-gtk3` no está instalado en este equipo y puede no hacer falta. Incluir los fallos gráficos con NVIDIA.
  - `prototype/Pruebas.md`: pasos de cada prueba con su resultado esperado y una tabla con columnas para Linux y Windows. Incluir pegar una imagen en Claude, tildes, `ñ` y emojis.
  - Hecho cuando los comandos de Linux se han ejecutado, salvo instalar paquetes, y lo no comprobado en Windows está señalado.
- [✅] **9. Comprobación final en Linux.** Compilar el ejecutable y pasar `prototype/Pruebas.md` con él. Rellenar la columna de Linux con cifras y fallos, y dejar marcado lo que tenga que mirar la persona.
  - Ejecutar `node scripts/check-styles.mjs` desde la raíz.
  - Hecho cuando el ejecutable arranca, cada prueba tiene resultado o consta como pendiente de la persona, y lo que falla está descrito.

## Después de aplicar

No son tareas de `/do-plan-apply`: dependen de la persona.

1. **Probar en Linux** lo que quede pendiente en `prototype/Pruebas.md`.
2. **Commit y push**, cuando la persona lo pida, para poder clonar en Windows.
3. **Probar en Windows** con `docs/Windows.md` y rellenar su columna. Si algo falla, se corrige y se repite.
4. **Cerrar la fase**, cuando la persona la apruebe: lo indicado en «Documentación» y borrar `prototype/`.

## Decisiones

- **Prototipo desechable en `prototype/`, dentro de `develop`, que se borra al cerrar.** Da respuestas pronto y se puede clonar en Windows. Queda en el historial de git.
- **Windows se prueba compilando en un equipo real.** Es lo más fiable y permite corregir sobre la marcha.
- **Solo Claude.** Es el único que nombra la fase 0.
- **CodeMirror 6.** Es ligero y solo dibuja lo visible.
- **`portable-pty` con Rust propio.** Pocas líneas más que un plugin y sin depender de terceros poco maduros.
- **Shell normal y botón «Claude».** Se prueba la terminal como tal, y Nitu controla el id y los hooks.
- **Hooks por HTTP local, y mirar OSC 7501.** No dependen de ninguna shell. *Candidata a ADR* de `terminals`, si la prueba lo confirma.
- **Una sesión, un solo proceso.** Evita perder mensajes al cambiar entre CLI y chat. *Candidata a ADR* de `terminals`.
- **`Ctrl + C` según selección, igual en los dos sistemas.** *Candidata a ADR* de `terminals`, si resulta cómodo.
- **Chat mínimo, sin aprobar permisos.** Basta para saber si es viable.
- **Archivo generado en memoria.** Abrir y guardar es de la fase 1.
- **Stack en `schema/arch/stack.md`.** Un solo sitio; lo no confirmado va «en prueba».
- **Una guía por sistema en `docs/`.** Con nombres legibles, sin seguir las normas de nombres del código.
- **La wiki empieza al cerrar la fase.** Antes describiría algo que se va a borrar.

## Documentación

**Al aplicar las tareas:** la wiki no se toca, por decisión de la persona. Los resultados van en `prototype/Pruebas.md`.

**Al cerrar la fase:**

- `wiki/index.md` y `wiki/log.md`: se crean.
- `wiki/overview.md`: qué es Nitu, enlace al stack y conclusiones de la fase 0 en Linux y Windows.
- `wiki/features/terminals/index.md`: se crea con los ADR que la prueba confirme. Texto propuesto:
  - **(fecha de cierre)** · El estado de Claude se sabe por hooks HTTP pasados con `--settings`. *Por qué:* no tocan los ajustes del usuario ni dependen de la shell, y `idle_prompt` tarda unos 60 s.
  - **(fecha de cierre)** · Una sesión de Claude nunca se abre en dos procesos a la vez. *Por qué:* comparten historial y se pierden mensajes.
  - **(fecha de cierre)** · `Ctrl + C` copia si hay selección e interrumpe si no, en Linux y en Windows. *Por qué:* un solo comportamiento en los dos sistemas.
- `schema/arch/stack.md`: lo que estaba «en prueba» pasa a decidido o se cambia.
- `raw/roadmap.md`: marcar la fase 0, con permiso de la persona.
- `docs/`: quitar las rutas de `prototype/` y añadir las correcciones encontradas en Windows.

## Dudas pendientes

Ninguna que impida empezar. Las cuestiones técnicas abiertas están en «Sin confirmar» y las resuelve la propia prueba.

## Descartado

- **Aprovechar el código como base de la fase 1:** la persona prefiere un prototipo aparte.
- **Prototipo sin Angular:** no probaría el conjunto real.
- **Monaco, o comparar ambos editores:** Monaco pesa más y comparar alarga la fase.
- **`tauri-plugin-pty`:** es de terceros y va por la versión 0.3.
- **Tauri 3:** está en alfa.
- **Hooks que escriben en un fichero:** en Windows dependen de la shell instalada.
- **Avisar con `idle_prompt`:** llega unos 60 s tarde.
- **Máquina virtual de Windows:** su fluidez no es representativa.
- **Generar el `.exe` en GitHub Actions:** cada corrección tardaría más.
- **Archivo de 500.000 líneas:** es un caso raro en el uso diario.

## Fuera de alcance

- Codex y OpenCode.
- Aprobar permisos desde el chat y darle formato (fase 6).
- Abrir y guardar archivos, árbol, pestañas, marca y temas (fase 1).
- Avisos con sonido o notificación del sistema (fase 2).
- Instaladores (fase 9).
- La puesta en marcha del proyecto real en la raíz (fase 1).
