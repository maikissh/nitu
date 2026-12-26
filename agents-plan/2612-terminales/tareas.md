---
description: "Fase 2 del roadmap: Nitu de diario separada de la de pruebas, terminales en pestañas, menú «+», Claude y OpenCode, estado y avisos, zonas y enviar líneas al agente."
sources:
  - resource: /wiki/overview.md
  - resource: /wiki/features/terminals/index.md
  - resource: /wiki/features/projects/index.md
  - resource: /wiki/features/editor/index.md
  - resource: /wiki/features/settings/index.md
---

# Fase 2 · Terminales

Trabajar con agentes dentro de Nitu: abrir terminales y agentes en pestañas, saber cómo va cada uno, verlos junto a los archivos y encontrarlos al volver.

## Intención

Nitu ya abre proyectos y edita archivos, pero los agentes siguen en una terminal aparte, y la app existe para tenerlos juntos. Esta fase añade lo que le da nombre: *Native IDE for Terminal Users*.

**La meta del roadmap:** hacer el primer cambio de la fase 3 desde dentro de Nitu. Para eso no basta con que haya terminales. La persona tiene que poder usar Nitu a diario mientras Nitu se está cambiando, así que:

- **La app de diario no depende del repositorio.** Compilar, cambiar de rama o romper algo no le afecta.
- **No se pierde trabajo.** No se corta a un agente a medias sin preguntar, no se abre una conversación en dos sitios y se conservan los proyectos, las pestañas y los textos sin guardar que ya hay.
- **Se sabe quién te necesita** sin ir mirando pestaña por pestaña.
- **Solo lo que se usa.** Los agentes se usan por su CLI, sin chat.

Si algo no sale como dice el plan, se elige lo que mejor respete estos puntos. Si cambia lo que ve la persona, se le pregunta.

## Contexto

### Cómo está el código (26/12/2026)

- **Una pestaña es solo una ruta.** `Project { tabs: string[]; activeTab: string | null }` (`src/app/data/models.ts`). Lo dan por hecho:
  - `data/projects/tabs.ts` (`openTab` exige que la ruta esté dentro del proyecto) y `data/storage/stored-data.ts` (descarta lo que no sea texto; `isEveryTabRead` compara cantidades);
  - `data/data-store.ts` (borradores huérfanos, con `hasTab`);
  - `features/editor/logic/` (`editor-documents.ts`, `tab-closing.ts`, `document-saving.ts`) y `features/editor/components/` (`editor-tabs`, `editor-view`, `code-editor`, `editor-questions`);
  - `features/files/components/file-tree/file-tree.ts` (archivo activo, renombrar y borrar);
  - quitar un proyecto: `data/projects/projects.ts` y `project-list.ts`, que solo preguntan por borradores.
- **`data.json`** se lee campo a campo: lo desconocido se descarta y desaparece al guardar. Si `version` no es 1, se aparta el archivo entero. No hay migraciones.
- **El centro** (`features/projects/pages/workspace/workspace.html`) monta el editor dentro de un `@if (hasTabs())`: al pasar a un proyecto sin pestañas se destruye. Una terminal no puede vivir ahí dentro.
- **Atajos:** `shared/shortcuts/shortcuts.ts`. Pestañas y búsquedas los capturan en `window` antes que nadie; el zoom, no. Los de pestañas solo existen si hay pestañas. Un `dialog[open]` los bloquea.
- **Reutilizable:** `shared/context-menu/`, `shared/dialog/`, `shared/resize-handle/`, `shared/icon/`, el buscador de `features/files/components/file-search/`, y `data/search/` (`listProjectFiles`, `sortFilesByQuery`).
- **Rust** (`src-tauri/src/`): comandos `#[tauri::command(async)] -> Result<_, String>`, con el mensaje en español. No hay eventos ni `Channel` todavía. La app arranca con `.run(generate_context!())`, sin `RunEvent`.
- **Datos:** `app_data_dir()`, según el identificador. Hoy desarrollo y compilada comparten carpeta. El puerto de desarrollo es fijo, el 1420.
- Existe `~/.local/share/applications/nitu.desktop`, oculto (`NoDisplay=true`), que apunta a `src-tauri/target/release/nitu`.

### El prototipo de la fase 0

Está en el historial: `git show 2c678c8:prototype/<ruta>`. No se continúa, pero esto ya está resuelto y se reaprovecha adaptado a las reglas:

| Qué | Fichero | Qué se aprovecha |
| --- | --- | --- |
| PTY | `src-tauri/src/pty.rs` | Salida en bytes por `Channel`, freno con 1 MiB sin confirmar, cierre de toda la sesión (SIGHUP y SIGCONT; a los 2 s, SIGKILL) y espera a que muera |
| Terminal | `src/app/terminal.ts` | Ajuste al hueco, WebGL con vuelta al dibujo normal, y las carreras ya resueltas (salida antes que el id, resize al abrir) |
| Portapapeles | `src/app/terminal-clipboard.ts` | `Ctrl + C`, `Ctrl + V` e imágenes |
| Hooks de Claude | `src-tauri/src/claude.rs` | Servidor en `127.0.0.1`, clave por ejecución, archivo de `--settings` privado |
| Estados de Claude | `src/app/claude.ts` | Traducción de eventos a estados y respuesta a OSC 7501 |

Era de una sola terminal, no tenía tests y no guardaba nada en disco. Mandaba lo tecleado como lista de números en JSON.

### Agentes

| En el menú | Orden | En esta fase | En el equipo |
| --- | --- | --- | --- |
| Claude | `claude` | Funciona | 2.1.358 |
| OpenCode | `opencode` | Funciona | 2.6.7 |
| ChatGPT | `codex` | «Próximamente» | No |
| Copilot | `copilot` | «Próximamente» | No |
| GLM | `zcode` (la que usa Orca; sin confirmar con Z.AI) | «Próximamente» | No |

**Claude.** Comprobado en la fase 0:

- `--session-id <uuid>` fija la conversación nueva y `--resume <id>` la retoma, en la misma carpeta y pasando otra vez `--settings`.
- Solo hay algo que retomar tras el primer mensaje.
- `SessionStart` no admite hooks HTTP. Un `session_id` distinto en un hook posterior (tras `/clear` o `/resume`) es la conversación nueva.
- Ningún hook avisa de un permiso concedido: se sabe por OSC 7501, al pasar de `blocked` a `working`.

**OpenCode 2.** Leído en su [código](https://github.com/anomalyco/opencode/tree/v2.6.7), **sin probar**:

- `--session <id>` continúa esa conversación o la crea con ese id si no existe. El id empieza por `ses`.
- Informa por OSC 7501 con un registro general, sin `id`, y uno por conversación en marcha, cuyo `id` es el de la conversación si tiene como mucho 32 caracteres de `[A-Za-z0-9_.+-]`.
- El registro general dice `idle`, `working` o `blocked`. `done` y `error` son un experimento desactivado: «terminado» se deduce de `working` a `idle`.
- Usa un servicio común en segundo plano que no hereda el entorno de cada terminal. No afecta: no hace falta ni plugin ni variables.

**OSC 7501** ([especificación](https://www.superlogical.com/rex/docs/build/program-status)): `ESC ] 7501 ; clave=valor:clave=valor` y fin de secuencia. `state` es `idle`, `working`, `done`, `blocked`, `error` o `clear`; `kind`, `permission`, `question` o `auth`; `msg` y `title` van en base64. El programa pregunta con `7501;?` y la terminal contesta; sin respuesta no informa. Los pares no llegan en un orden fijo.

### El menú «+» de Orca

La persona ha dado una captura. De arriba abajo: un buscador; una fila de iconos (terminal, navegador, archivo nuevo, móvil y, a la derecha, el engranaje); los agentes, cada uno con su icono; y «Ajustes de Agents…». En Orca el «historial» es el del navegador integrado y la flecha `>` elige entre chat y terminal. Nitu no tiene ni lo uno ni lo otro.

Su código es MIT ([create-menu](https://github.com/stablyai/orca/tree/main/src/renderer/src/components/tab-bar/create-menu)). Sirve la idea; si se copia un trozo reconocible, se conserva su licencia en un fichero.

### Dependencias nuevas, aprobadas

| Paquete | Versión | Para qué |
| --- | --- | --- |
| `@xterm/addon-web-links` | 0.12.0 | Enlaces |
| `@xterm/addon-unicode-graphemes` | 0.4.0 | Ancho de los emojis |
| `tauri-plugin-opener` y su paquete JS | 2.7.3 | Abrir el navegador |
| `tauri-plugin-notification` y su paquete JS | 2.8.1 | Notificaciones |
| `tauri-plugin-single-instance` | 2.5.5 | Una sola Nitu de cada tipo |

Ya decididas en `stack.md` y sin instalar: `portable-pty` 0.9.0, `@xterm/xterm` 6.0.0, `addon-fit` 0.11.0 y `addon-webgl` 0.19.0. Cualquier otra se pregunta.

## Qué se construye

### Las dos apps

| | Nitu | Nitu Dev |
| --- | --- | --- |
| Para | El día a día | Probar cambios |
| Dónde | `~/.local/share/nitu-app/`, con su acceso en el menú de aplicaciones | El repositorio |
| Datos | `io.github.ilymaiki.nitu`, los que ya hay | `io.github.ilymaiki.nitu.dev` |
| Cómo se pone al día | `npm run install:local`, que al acabar dice dónde está | `npm run tauri dev` |

Pueden estar las dos abiertas. Abrir otra vez la misma trae su ventana al frente.

### Pestañas

- Archivos, terminales y agentes comparten la barra. Cada proyecto tiene las suyas.
- `Ctrl + T` abre directamente una shell en la carpeta del proyecto. El botón «+» abre el menú.
- Cambiar de pestaña o de proyecto no detiene ni reinicia ninguna terminal.

| Qué se cierra | Qué pasa |
| --- | --- |
| Pestaña con un agente | Pregunta siempre |
| Terminal ejecutando algo | Pregunta |
| Terminal sin nada en marcha | Se cierra |
| Quitar un proyecto con terminales | Pregunta en los mismos casos |
| La ventana de Nitu | Pregunta solo si un agente está trabajando o una terminal ejecuta algo, y dice cuáles |
| Escribir `exit` en una shell | Se cierra su pestaña |
| Salir de un agente (`/exit` o un fallo) | Queda una shell en la misma pestaña, con lo que hubiera en pantalla |

### Al reabrir

- Las terminales vuelven a su sitio con una shell limpia en la carpeta en la que estaban. Su texto no se guarda.
- Los agentes retoman su conversación la primera vez que se entra en su pestaña. Hasta entonces no arranca nada.

### Menú «+»

- **Buscador:** pestañas abiertas, historial y archivos del proyecto activo.
- **Iconos:** nueva terminal, nuevo archivo y, a la derecha, ajustes.
- **Agentes:** pulsar uno lo abre. Sin instalar, en gris con «No instalado»; sin hacer, en gris con «Próximamente».
- **«Ajustes de agentes».** Abre Ajustes en su apartado.
- **Historial:** las 20 últimas pestañas cerradas de cada proyecto, tanto archivos como conversaciones de Claude y OpenCode abiertas desde Nitu.

### Estado y avisos

| Estado | Icono | Cuándo |
| --- | --- | --- |
| Trabajando | Girando | El agente está en ello |
| Tiene una pregunta | Ámbar | Pregunta algo o pide un permiso |
| Ha terminado | Verde, hasta que se mira | Ha acabado su turno |

- Se ve en la pestaña y en la tarjeta del proyecto; con la tarjeta plegada, junto al nombre. Con varios agentes, el proyecto enseña el más urgente: pregunta, terminado, trabajando.
- Sonido y notificación del sistema cuando termina o pregunta, solo si no se está viendo: Nitu sin el foco, o el agente en una pestaña que no se ve. Se apagan por separado en Ajustes.

### Zonas

- El centro se divide hasta en cuatro zonas, cada una con su barra de pestañas y su pestaña activa.
- Un botón divide a la derecha o abajo. Las pestañas se arrastran entre zonas y el tamaño se ajusta.
- `Ctrl + T`, `Ctrl + W` y los demás actúan en la zona activa.

### Enviar al agente

- `Ctrl + Shift + E`, o clic derecho y «Enviar al agente», sobre lo marcado en el editor. Sin nada marcado, la línea del cursor.
- Escribe la ruta con sus líneas (`src/app/login.ts:12-20`) y debajo el texto. No lo envía: la persona añade su mensaje.
- Va al último agente usado en el proyecto, y su pestaña pasa a verse. Si no hay ninguno, se avisa.

### Teclado con el foco en una terminal

| Se los queda Nitu | Llegan al programa |
| --- | --- |
| `Ctrl + T`, `Ctrl + W`, `Alt + número`, `Ctrl + Shift + F` y el zoom | Todo lo demás, incluidos `Ctrl + P` y `Ctrl + S` |

`Ctrl + C` copia si hay selección, y la quita, e interrumpe si no. Los enlaces se abren con `Ctrl + clic`.

### Datos

`version` sigue siendo 1 y los campos nuevos son opcionales: el `data.json` actual se abre sin perder nada. La forma orientativa:

- Una pestaña es una ruta, como ahora, o un objeto con `kind: 'terminal'`, un `id`, su carpeta y, si es de un agente, cuál, el id de su conversación y si ya tiene mensajes. `activeTab` guarda la ruta o el `id`.
- Por proyecto, además, el historial y las zonas. En Ajustes, agentes y avisos.
- Nunca se guarda lo que sale por pantalla ni lo que se teclea en una terminal.

## Reglas para todas las tareas

1. **Estilos.** Leer `schema/arch/styles.md` antes de tocar un `.html` o un `.scss`. Nada de estilos en `src/app/`; valores solo de tokens. Los colores y la letra de xterm se leen de los tokens y se vuelven a leer al cambiar de tema. El CSS de xterm va en `src/styles/s02_vendor/`. Al terminar, decir qué piezas son nuevas para el catálogo.
2. **Arquitectura.** Leer `frontend.md`, `naming.md` y `recipes.md`. Un solo estado (`DataStore`) para lo que se guarda; lógica en funciones puras con test; sin comentarios en `src/`; `invoke` solo en `data/`. La feature es `features/terminals/` y el dominio, `data/terminals/`. Los nombres dicen para qué sirve algo: `TerminalSessions`, no `XtermService`.
3. **Rust, el mínimo:** procesos, archivos, git y el servidor de los hooks. Errores en español, devueltos y enseñados.
4. **Sin dar por hecho Linux.** Lo que sea propio de un sistema va con `cfg` y se dice qué falta en Windows. Rutas de los dos en los tests.
5. **Seguridad.** El servidor de hooks solo escucha en `127.0.0.1`, exige su clave y nunca aprueba ni deniega nada. Los argumentos se pasan como lista, no por una shell. No se tocan los ajustes de Claude ni de OpenCode de la persona, ni se saltan sus permisos.
6. **Comprobaciones:** `npm run build`, `npx ng test --watch=false`, `cargo test` y `cargo clippy` con `--manifest-path src-tauri/Cargo.toml`, `node scripts/check-styles.mjs` y la lista de revisión de `recipes.md` con `DOMINIOS='projects|files|search|settings|terminals'`.
7. **Arrancar la app con cuidado.** Una a la vez y avisando antes a la persona:
   - con tope: `systemd-run --user --scope -p MemoryMax=1500M -p MemorySwapMax=0 -p CPUWeight=20`, y un vigilante que cierre el scope al pasar de 1300 MB. Se compila antes, fuera del tope;
   - los agentes cuentan dentro del tope: se abren de uno en uno;
   - siempre Nitu Dev, con carpeta de datos y proyectos temporales, y con `dbus-run-session` para no chocar con la que tenga abierta la persona;
   - nunca se cierra ni se toca la Nitu de diario, ni se prueba en proyectos reales.
8. **Gasto de los agentes.** Probar con Claude u OpenCode usa la cuenta de la persona: mensajes mínimos y solo los necesarios.
9. **Sin commits ni push.** Solo cuando la persona lo pida.

## Fases

Se aplican seguidas, en este orden:

1. [Las dos apps](tareas-001.md): la Nitu de diario, instalada fuera del repositorio, convive con Nitu Dev sin compartir datos.
2. [Terminales en pestañas](tareas-002.md): se trabaja con varias shells dentro de Nitu y vuelven al reabrir.
3. [Menú «+» y agentes](tareas-003.md): se lanzan Claude y OpenCode, y se retoman sus conversaciones.
4. [Estado y avisos](tareas-004.md): se sabe qué agente trabaja, pregunta o ha terminado.
5. [Zonas](tareas-005.md): se ven a la vez varias terminales y archivos.
6. [Enviar al agente y cierre](tareas-006.md): se manda código al agente y se comprueba la fase entera.

Después, la persona prueba en su sesión. Marcar las casillas de `raw/roadmap.md` y pasar a la fase 3 dependen de su visto bueno.

## Decisiones

Tomadas con la persona:

- **La fase 2 entera, en seis fases.** Separar las apps va primero para que las pruebas no toquen sus datos.
- **Cinco agentes: Claude, ChatGPT, OpenCode, Copilot y GLM.** Funcionan los dos que tiene instalados. El resto sale en gris con «Próximamente» y se estudia cuando llegue el momento.
- **`Ctrl + T` abre una shell; el «+», el menú de Orca** sin navegador, móvil ni flecha.
- **Historial: lo cerrado en Nitu**, 20 por proyecto.
- **Ajustes de agentes:** si está instalado, si sale en el menú y argumentos extra.
- **Los agentes usan la configuración y los permisos normales de la persona.** *Candidata a ADR* de `terminals`.
- **Al reabrir, los agentes retoman al entrar en su pestaña**, para no arrancar varios de golpe. *Candidata a ADR* de `terminals`.
- **Las shells vuelven limpias, sin guardar su texto**, que puede llevar contraseñas. *Candidata a ADR* de `terminals`.
- **Al salir de un agente queda una shell** en su pestaña.
- **Se pregunta al cerrar un agente, siempre; una terminal o la app, solo si hay algo en marcha.**
- **El estado que pide atención se llama «Tiene una pregunta»**, también para los permisos. Un icono por proyecto, el más urgente.
- **Sonido y notificación solo si no se está viendo al agente.**
- **El centro se divide en zonas**, hasta cuatro, y no las terminales por dentro: permite ver un archivo junto al agente. *Candidata a ADR* de `projects`.
- **Enviar la referencia y el texto, sin mandarlo**, al último agente usado: así va también lo que está sin guardar. *Candidata a ADR* de `terminals`.
- **En la terminal, Nitu se queda solo los atajos de pestañas, `Ctrl + Shift + F` y el zoom.** *Candidata a ADR* de `terminals`.
- **`Ctrl + clic` para los enlaces.**
- **Nitu fuera del repositorio y «Nitu Dev» con datos aparte.** *Candidata a ADR* global, en `overview.md`.
- **Una sola instancia de cada app.** *Candidata a ADR* global.
- **Las cinco dependencias nuevas.**

Técnicas, explicadas a la persona antes de guardar el plan:

- **El estado de OpenCode se lee de la terminal (OSC 7501), sin plugin.** *Candidata a ADR* de `terminals`.
- **`version` sigue en 1**, para no apartar los datos actuales.

## Documentación

Tras cada fase, según `schema/update.md`, con su entrada en `wiki/log.md` y `wiki/index.md` al día. Lo de `schema/`, `raw/` y `docs/` lo hacen las tareas; lo de `wiki/`, `/do-plan-apply`.

| Fase | Páginas |
| --- | --- |
| 1 | `wiki/overview.md`: las dos apps, dónde está cada una, sus datos y la instancia única (hoy dice que no hay) |
| 2 | `wiki/features/terminals/index.md`: deja de decir que no hay código. `projects`: qué puede ser una pestaña y sus datos. `editor`: atajos y pestañas compartidas. `overview.md`: el emoji repetido, según se resuelva. Catálogo |
| 3 | `terminals`: menú, agentes, historial y retomar. `settings`: apartado «Agentes». `projects`: campos nuevos. Catálogo |
| 4 | `terminals`: estados y de dónde sale cada uno. `projects`: la tarjeta; quitarlo de «Pendiente». `settings`: apartado «Avisos». Catálogo |
| 5 | `projects`: zonas y sus datos. `editor`: varias zonas. Catálogo |
| 6 | `terminals` y `editor`: enviar al agente. `overview.md`: medidas y estado de las pruebas |

ADR propuestos (con la fecha en que se apliquen). Los cuatro que ya tiene `terminals` siguen valiendo:

- `terminals` · Los agentes se lanzan con la configuración y los permisos de la persona. Nitu no los salta ni cambia sus ajustes. *Por qué:* decide la persona qué puede hacer cada agente.
- `terminals` · Al reabrir, un agente retoma su conversación al entrar en su pestaña, no al arrancar la app. *Por qué:* cada uno gasta su memoria, y abrir varios de golpe frena el arranque.
- `terminals` · No se guarda en el disco el texto de las terminales. *Por qué:* puede llevar contraseñas.
- `terminals` · El estado de OpenCode se sabe por OSC 7501, sin plugin. *Por qué:* lo da el propio programa, y un plugin habría que instalarlo en su configuración y rehacerlo con cada versión.
- `terminals` · Con el foco en una terminal, Nitu solo se queda los atajos de pestañas, `Ctrl + Shift + F` y el zoom. *Por qué:* las shells y los agentes usan `Ctrl + P` y `Ctrl + S`.
- `terminals` · Al agente se le envía la referencia y el texto, sin mandar el mensaje. *Por qué:* así ve lo que está sin guardar, y la persona añade qué quiere.
- `projects` · Se divide el centro en zonas con sus pestañas, no una terminal por dentro. *Por qué:* deja ver un archivo junto al agente.
- `overview` · La app de diario se instala fuera del repositorio, y la de pruebas es Nitu Dev, con sus datos. *Por qué:* Nitu se cambia desde Nitu, y una compilación no puede pisar la que se está usando.
- `overview` · Solo hay una instancia de cada app. *Por qué:* dos se pisan los datos y podrían abrir la misma conversación.

## Dudas pendientes

Ninguna impide empezar. Se resuelven comprobándolas, en la tarea que se dice:

- Si OpenCode se comporta en la terminal de Nitu como dice su código (3.3 y 4.1).
- Si la vista web de Linux reproduce el sonido (4.3).
- El emoji que repite texto, visto solo en pantalla virtual (2.4).

## Discrepancias con los planes anteriores

Con la fase 1 (`agents-plan/2412-archivos-y-editor/`), de la que este plan no continúa:

- Allí una pestaña era siempre un archivo; aquí puede ser también una terminal.
- Allí se cerraba la app sin preguntar; ahora se pregunta si hay algo en marcha. Los textos sin guardar siguen sin preguntar.

Con `raw/roadmap.md`, por decisión de la persona:

- `Ctrl + T` abre una shell, no el menú «+».
- Son cinco agentes en total, no Claude, Codex, OpenCode y entre 5 y 10 más. Los avisos y retomar, de momento, solo en Claude y OpenCode.

## Descartado

- **Dividir una terminal por dentro**, como tmux: no deja ver un archivo junto al agente.
- **Zonas sin límite:** quedan demasiado pequeñas.
- **Arrancar todos los agentes al abrir Nitu, o retomarlos con un botón.**
- **Guardar el texto de las terminales:** puede llevar contraseñas y pide otra dependencia.
- **Un proceso aparte que mantenga vivas las terminales al cerrar Nitu**, como Orca: es otra pieza que instalar y vigilar.
- **Historial con las conversaciones hechas fuera de Nitu:** hay que leer archivos de Claude con formato sin documentar.
- **Plugin de OpenCode para el estado, y lanzarlo con `--standalone`:** informa solo.
- **Que los agentes sin hacer se abran igualmente en una terminal:** quedarían sin probar.
- **Preguntar a qué agente enviar cada vez, y un botón flotante junto a lo marcado:** un paso más, y tapa código.
- **Abrir enlaces con un clic:** es fácil abrir el navegador al seleccionar.
- **Usar la app de diario desde `target/`:** una compilación la pisaría.
- **Separar los datos con `cfg!(debug_assertions)` o `XDG_DATA_HOME`:** lo primero no separa los de la vista web; lo segundo lo heredan las terminales.
- **Subir `version` a 2:** una Nitu anterior apartaría todos los datos.

## Fuera de alcance

- Hacer funcionar ChatGPT, Copilot y GLM.
- Ver un agente como chat.
- Cambiar la letra o el tamaño en las terminales. Pasa a las ideas del roadmap.
- Lista de cambios, diffs y actualizar el editor al momento cuando un agente toca un archivo (fase 3).
- Worktrees, color e icono por proyecto.
- Adaptar y probar en Windows: después de la fase 4 del roadmap.
- Instaladores y actualizaciones para los demás (fase 8). `install:local` es solo para este equipo.
