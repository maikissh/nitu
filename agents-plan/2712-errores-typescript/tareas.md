---
description: Fase 4 del roadmap. Errores de TypeScript y JavaScript en el editor, en una lista del proyecto, en el árbol y en las pestañas, y envío de un error al agente.
sources:
  - resource: ../2612-cambios/tareas.md
  - resource: /raw/roadmap.md
  - resource: /wiki/features/editor/index.md
  - resource: /wiki/features/files/index.md
  - resource: /wiki/features/changes/index.md
  - resource: /wiki/features/terminals/index.md
  - resource: /wiki/features/settings/index.md
---

# Fase 4 · Errores en TypeScript y JavaScript

Ver los errores de TypeScript y JavaScript sin salir de Nitu: el archivo en rojo, el error subrayado dentro, una lista
con todos los del proyecto y una forma de enviárselos al agente.

## Intención

Cuando un agente deja código que no compila, hoy Nitu no lo dice: hay que lanzar la compilación en una terminal y buscar
el archivo a mano. El roadmap promete lo contrario: «Los errores se ven dentro del mismo sitio donde trabajan los
agentes».

La idea de la persona, con sus palabras: «si hay algún código erróneo, que se marque el fichero en rojo como hace VS
Code, y ya dentro aparece marcado el error y si pones el ratón ahí, ves el error». Cómo se averigua por debajo le da
igual mientras funcione así. Ante un imprevisto: lo más simple que respete eso y las decisiones de abajo, contado en
palabras sencillas. Si cambia lo que se nota al usar la app, preguntar.

Con esta fase, según el roadmap, Nitu «ya debería servir para el día a día».

## Contexto

Comprobado el 27/12/2026 leyendo el código y las fuentes. **No se ha arrancado ningún servidor de lenguaje.**

**De dónde salen los errores**

- El servidor de TypeScript 7 (`tsc --lsp --stdio`, nativo) solo da los errores de los archivos que se le piden: anuncia
  `DiagnosticProvider` sin errores de todo el proyecto (`internal/lsp/server.go` de `microsoft/typescript-go`). Por eso
  la lista sale de `tsc --noEmit`.
- Ese servidor, en Linux, no vigila el disco: necesita que el cliente admita el registro dinámico de
  `workspace/didChangeWatchedFiles` y le avise.
- TypeScript 7.1.2 es la versión estable en npm. Rechaza opciones como `baseUrl`, `target: es5` o
  `moduleResolution: node`, y
  [su anuncio](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) dice que Angular seguirá con la 6
  para el editor. Nitu usa la 6.0.3 porque Angular 22 pide `<6.1`.
- `typescript-language-server` 6.1.0 (2,5 MB, sin dependencias, pide Node `>=22.22.2`) es la capa LSP sobre el `tsserver`
  de TypeScript 6 y anteriores. Acepta `initializationOptions.tsserver.path` y `disableAutomaticTypingAcquisition`.
- `tsc` en este repositorio: el `tsconfig.json` de la raíz tiene `files: []` y `references`, y con él solo `tsc` no
  comprueba nada (0,1 s, sin errores). Hay que lanzar los referenciados: `tsconfig.app.json`, 1,6 s y 379 MB;
  `tsconfig.spec.json`, 2,0 s y 424 MB.

**Rust** (`src-tauri/src/`)

- No hay ningún proceso hijo de larga vida con entrada y salida por tuberías; el más parecido es `git`, en `changes.rs`.
  `portable-pty` no sirve para esto.
- `programs.rs`: `user_path()` lee el PATH de la shell de la persona, sin caché (hasta 3 s), y `find` busca ejecutables
  en él, solo por nombre.
- `search.rs` ya recorre el proyecto respetando `.gitignore` con `ignore::WalkBuilder`.
- Lo que Rust manda sin que se le pida va por `tauri::ipc::Channel` (`terminals.rs`, `terminal-processes.ts`). Los
  comandos devuelven `Result<T, String>` en español, y los casos esperables son enums (`ChangeList::NoGit`).
- Al salir, `RunEvent::Exit` cierra las terminales (`lib.rs`); al recargar la página, `close_all_in_background`.
- `tokio` no es dependencia directa: se usan hilos.

**Interfaz** (`src/app/`)

- `features/editor/logic/editor-documents.ts` guarda un `EditorState` por archivo ya mostrado, con o sin vista. Sus
  extensiones se montan ahí, con un `updateListener`. `relocate` y `carry` se ocupan de mover y renombrar; `writes` sube
  al guardar.
- El lenguaje sale de `editor-languages.ts`: `typescript`, `tsx`, `javascript` y `jsx`.
- Abrir en una línea: `store.openTab` y `EditorReveal.request({ project, path, position: { line, column } })`, con la
  línea desde 1 y la columna desde 0. Ejemplo: `search-window.ts`.
- Panel derecho, en `features/projects/pages/workspace/workspace.html`: el árbol y los cambios están montados a la vez y
  uno se esconde con `l-stack__area--hidden`. El booleano `listOpen` de `features/changes/logic/project-changes.ts`
  decide cuál.
- `changes-list` es el modelo para la lista: virtualizada con `shared/list-window`, teclado y mensajes.
- `project-changes.ts` ya relee git cada 2 s con la ventana delante, y `stat_files` da fecha y tamaño de varios archivos.
- `AgentSending.send(project, message)` sirve tal cual. El formato del texto está en `data/terminals/agent-message.ts`.
- `schema/arch/frontend.md` ya prevé la feature `errors`. Las llamadas a Rust van en `data/files/`, como las de los
  cambios: un dominio nuevo en `data/` sería un cambio de `schema/`.
- `@codemirror/lint` 6.9.8 ya está en `node_modules`, porque lo usa `@codemirror/lang-javascript`.

**Al aplicar**

- Las pruebas que arrancan la app van de una en una, con tope de memoria, un vigilante y aviso previo a la persona.
- Las tres fases son partes de la misma fase del roadmap, así que se aplican seguidas.
- Commits y push, solo si la persona los pide.

## Fases

**Un subagente por fase**, que hace todas sus tareas, en vez de uno por tarea. Una sola prueba de la app por fase, y los
tests dentro de cada una. Lo ha elegido la persona para gastar menos cuota y manda sobre lo que hace `/do-plan-apply` por
defecto.

1. [Errores del proyecto](tareas-001.md): permiso por proyecto, lista de errores, y archivos, carpetas y pestañas en rojo.
2. [Errores en el editor](tareas-002.md): subrayados mientras se escribe, con su texto al pasar el ratón.
3. [Enviar un error al agente](tareas-003.md): desde la lista y desde el cuadro del editor.

## Decisiones

Todas las ha tomado o confirmado la persona el 27/12/2026.

**Cómo se buscan**

- Los errores salen mientras se escribe, no solo al guardar.
- Dos piezas: un servidor de lenguaje para los archivos abiertos y `tsc --noEmit` para todo el proyecto. En un archivo
  abierto manda el servidor. **Candidata a ADR** en `wiki/features/errors/index.md`.
- Se usa el TypeScript de cada proyecto, para que los errores sean los de compilar. Con la 7, su propio servidor; con la 6
  o anteriores, `typescript-language-server`, que va dentro de Nitu. **Candidata a ADR** en
  `wiki/features/errors/index.md`.
- `tsc` se lanza, termina y se cierra; no se queda vigilando. *Por qué:* no ocupa memoria en reposo. **Candidata a ADR**
  en `wiki/features/errors/index.md`.
- Se relanza al abrir el proyecto, al guardar, al volver a la ventana, con «Actualizar» y cuando cambia algún archivo de
  los que git da por cambiados, mirado cada 2 s. Sin git, este último caso no se detecta.
- Se buscan `tsconfig.json` también en subcarpetas, sin lo que git ignora.
- Los `.js` se revisan solo si la configuración del proyecto lo pide.
- Solo el proyecto activo tiene servidor. Al volver a otro se ven sus últimos errores mientras se comprueba de nuevo.
- El servidor no descarga tipos de internet por su cuenta.

**Permiso**

- Se pregunta una vez por proyecto y se recuerda. *Por qué:* se ejecuta el TypeScript que hay dentro de la carpeta, que en
  un repositorio ajeno puede ser código de otro. **Candidata a ADR** en `wiki/features/errors/index.md`.
- Se cambia después con «Buscar errores», en los ajustes de cada proyecto.

**Qué se ve**

- Solo errores, sin sugerencias ni avisos.
- En el árbol, el nombre en rojo con su número de errores, y sus carpetas en rojo. El rojo gana al ámbar y al verde, y la
  letra M o U se mantiene. La pestaña, también en rojo.
- La lista se abre con otro icono junto al de los cambios, con el número de errores, o con `Ctrl + Shift + M`. Con el foco
  en una terminal no actúa.
- Va agrupada por archivo, con grupos que se pliegan. Pulsar un error abre el archivo en su línea.
- Con cambios sin guardar, la lista, el árbol y la pestaña cuentan lo mismo que se ve subrayado.
- Si falta TypeScript o Node se dice. Una lista vacía dice «No hay errores de TypeScript».
- Subrayado y cuadro con `@codemirror/lint`, declarada como dependencia.

**Enviar**

- Desde la lista, con clic derecho o `Ctrl + L`, y con un botón en el cuadro del editor. Se manda un error cada vez.
- Llega `src/app/login.ts:12`, debajo `Error TS2322: …` y la línea de código. Nunca pulsa Intro.

## Documentación

**Al acabar la fase 1**

- `wiki/features/errors/index.md` (nueva): permiso, de dónde salen los errores, cuándo se rehacen, la lista, los colores,
  mensajes y límites (las plantillas de Angular no se revisan). Con las decisiones:
  - **2026-12-27** · Se usa el TypeScript de cada proyecto, no uno de Nitu.
    *Por qué:* con otra versión saldrían errores que al compilar no existen.
  - **2026-12-27** · La lista sale de `tsc --noEmit`, que se cierra al terminar.
    *Por qué:* los servidores de lenguaje no dan los errores de todo el proyecto, y vigilando ocuparía cientos de MB.
  - **2026-12-27** · Antes de buscar errores se pide permiso, una vez por proyecto.
    *Por qué:* se ejecuta código que está dentro de la carpeta del proyecto.
- `wiki/features/files/index.md`: el rojo en el árbol y su prioridad.
- `wiki/features/editor/index.md`: las pestañas en rojo.
- `wiki/features/changes/index.md`: el panel tiene ya tres vistas.
- `wiki/features/settings/index.md` y `wiki/features/projects/index.md`: «Buscar errores» y su dato.
- `wiki/index.md`, `wiki/overview.md` (lo que hace hoy y datos) y `wiki/design-system.md`.

**Al acabar la fase 2**

- `wiki/features/errors/index.md`: el servidor de lenguaje, su ciclo de vida y la memoria medida. Con la decisión:
  - **2026-12-27** · Para lo abierto, un servidor de lenguaje: el de TypeScript 7 si el proyecto lo usa, y si no
    `typescript-language-server`, incluido en Nitu. Lo que diga manda sobre `tsc` en ese archivo.
    *Por qué:* TypeScript 6 y anteriores no hablan LSP, y el editor y la lista no pueden contradecirse.
- `wiki/features/editor/index.md`: subrayado, cuadro y teclas.
- `schema/arch/stack.md`: `@codemirror/lint` y `typescript-language-server`, ya aprobadas.
- `wiki/overview.md`, `wiki/design-system.md` (estilos de terceros) y, si cambia algo al instalar, `docs/`.

**Al acabar la fase 3**

- `wiki/features/terminals/index.md`: «Enviar al agente», también un error, con su formato.
- `wiki/features/errors/index.md` y `wiki/overview.md`.

En cada fase, una entrada en `wiki/log.md`. `raw/roadmap.md` es de la persona: sus casillas solo se marcan si lo pide.

## Dudas pendientes

Ninguna impide empezar la fase 1. No se han hablado con la persona; si lo propuesto no encaja al programar, preguntar.

- **Archivo `.ts` que no entra en ningún `tsconfig.json`:** el servidor da errores y `tsc` no lo mira. Propuesta: se ven
  mientras está abierto.
- **`jsconfig.json`:** propuesta, tratarlo como un `tsconfig.json` si no hay uno en su carpeta.
- **Proyectos con `composite`:** no se sabe si `tsc` acepta quitarles `incremental` desde la orden. Lo que no puede pasar
  es que se escriba un `.tsbuildinfo` en el proyecto.
- **Servidores:** ninguno se ha probado. La fase 2 empieza por ahí, y si uno falla se para y se cuenta.

## Descartado

- **Solo `tsc`, con los errores al guardar:** era lo más simple y ligero, pero la persona los quiere mientras escribe.
- **TypeScript 7 dentro de Nitu:** 30 MB más y errores falsos en proyectos con versiones u opciones anteriores.
- **`tsc --watch`:** ocupa siempre unos 400 MB por configuración.
- **Buscar solo en la raíz:** no sirve con `frontend/` y `backend/` en la misma carpeta.
- **Empezar sin preguntar:** ejecutaría código de un repositorio ajeno.
- **Lista en un panel debajo del centro o en una pestaña:** quita sitio a las terminales o llena la barra.
- **Lista seguida, sin agrupar:** repite el nombre del archivo en cada fila.
- **Marcar solo el archivo:** con la carpeta plegada no se ve.
- **Revisar siempre los `.js`:** muchos avisos falsos en proyectos sin tipos.
- **Enseñar las sugerencias atenuadas:** no son errores.
- **Enviar juntos todos los errores de un archivo:** se ofreció y la persona no lo eligió.
- **Mantener un servidor por cada proyecto abierto:** cientos de MB cada uno.
- **Hacer a mano el subrayado y el cuadro:** más código propio que mantener.

## Fuera de alcance

- Adaptar y probar en Windows lo de las fases 1 a 4: en su propio plan, después de este. Aquí solo se evita dar por hecho
  Linux.
- Errores en plantillas de Angular (fase 6 del roadmap) y en Java (fase 7).
- Autocompletado, ir a la definición, información de tipos, arreglos automáticos y ESLint.
- Ver solo los errores nuevos que ha metido un agente (idea para más adelante en el roadmap).
