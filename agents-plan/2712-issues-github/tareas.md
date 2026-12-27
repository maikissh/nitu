---
description: Fase 5 del roadmap. Issues de GitHub con gh, en el panel derecho. Tablero por proyecto, lista, crear, empezar con un agente y terminar.
sources:
  - resource: ../2712-errores-typescript/tareas.md
  - resource: /raw/roadmap.md
  - resource: /wiki/features/projects/index.md
  - resource: /wiki/features/terminals/index.md
  - resource: /wiki/features/settings/index.md
  - resource: /wiki/features/errors/index.md
---

# Fase 5 · Issues de GitHub

Ver las issues del proyecto sin salir de Nitu, crearlas, empezarlas con un agente que ya las tiene escritas y
terminarlas. Todo con `gh` y la sesión de cada persona.

## Intención

Hoy, para trabajar en una issue hay que ir a GitHub, moverla en el tablero, abrir un agente y copiarle el texto a mano; y
al acabar, volver a moverla y cerrarla. El roadmap pide que eso se haga desde Nitu, y nada más: «Solo crear, empezar y
terminar. Nitu no hace commits, merges ni push al hacerlo».

Al acabar, del «tengo que hacer esto» al agente trabajando hay un par de clics. Las issues son opcionales: sin
configurarlas, Nitu funciona igual y no consulta nada a GitHub.

Ante un imprevisto: lo más simple que respete las decisiones de abajo. Si cambia lo que se nota al usar la app, preguntar.

## Contexto

Comprobado el 27/12/2026 leyendo el código y consultando GitHub solo en lectura. **No se ha creado, movido ni cerrado
ninguna issue, ni creado ni enlazado ningún tablero.**

**GitHub y `gh`** (versión probada: 2.108.0)

- `gh auth status --json hosts` da por cuenta `state`, `active`, `login` y `scopes`. Con eso se distingue sin sesión y sin
  permiso `project`. Puede haber varias cuentas; `gh` usa la activa. **No** pasar `--show-token` ni registrar tokens.
- El permiso se añade con `gh auth refresh -s project`; la sesión, con `gh auth login`.
- `ProjectV2.items` admite `query: "repo:dueño/nombre"` y filtra bien por repositorio (probado). `repository.projectsV2` da
  los tableros enlazados. La consulta de prueba costó 1 punto del límite de la API.
- El estado es el campo `Status`, de selección única. El tablero de prueba tiene las opciones `Todo`, `In Progress` y `Done`,
  las que GitHub pone de serie.
- `gh project create --owner --title`, `gh project link <n> --owner --repo`, `gh project item-add --url` y
  `gh project item-edit` cubren lo demás. `gh project create` no tiene opción de visibilidad.
- `schema/git/scripts/github.mjs` hace ya crear, mover y cerrar para el propio repositorio de Nitu. Sirve de referencia:
  busca una issue igual antes de crear otra y añade al tablero antes de cambiar el estado. No se modifica ni se usa desde
  la app.

**Rust** (`src-tauri/src/`)

- No hay nada de `gh` ni nada que lea el remoto de git. Comandos en `lib.rs`; un módulo plano por dominio.
- `programs.rs`: `find` y `user_path()` (arranca la shell de la persona, hasta 3 s, sin caché). `type_errors.rs`:
  `in_background`, `in_own_group` y `kill_tree`, y guarda el resultado de buscar Node.
- `git()` en `changes.rs` es el modelo para lanzar un programa y esperar, pero sin tiempo límite.
- Los casos esperables son enums con etiqueta (`ChangeList`, `TypeSetup`); los fallos, `Result<T, String>` en español.
- Los tests inyectan el nombre del programa (`change_list("nitu-missing-git", …)`) o usan scripts `sh`.

**Interfaz** (`src/app/`)

- Panel derecho: vistas en `features/projects/logic/panel-view.ts`; botones y vistas apiladas en
  `features/projects/pages/workspace/workspace.html`; `PANEL_TITLES`, `refreshers` y `focusPanel` en `workspace.ts`. Puede
  estrecharse hasta 176 px. No hay icono de issue en `shared/icon/`.
- Atajos en `shared/shortcuts/shortcuts.ts`; los del panel pasan por `onPanelShortcut` (`workspace.ts`).
- Un campo nuevo de un proyecto va en `data/models.ts` y **tiene que leerse en `parseProject`**
  (`data/storage/stored-data.ts`) o se pierde al guardar. Si es opcional, no hace falta subir la versión.
- Ajustes: hueco «Tablero de issues» en `settings-dialog.html`, comprobado en `settings-dialog.spec.ts`. Los ajustes por
  proyecto están en `project-settings-list/` y no se guardan hasta Aplicar o Aceptar.
- Formulario modelo: `features/terminals/components/quick-command-form/`. Ventanas con `dialog[ntDialog]`. No hay
  componente de selector ni de aviso: se usan `c-select` y `c-notice`.
- Enlaces con `openWebLink` (`data/terminals/web-links.ts`). La CSP no deja cargar imágenes de internet.
- `TerminalSessions.openAgent(project, agent)` abre la pestaña, pero no devuelve su id. `AgentSending.send` pega sin pulsar
  Intro y espera hasta 30 s a que el agente esté listo, pero elige él el destino. El agente no arranca hasta que se ve su
  pestaña.
- Al reabrir Nitu, un agente sin mensajes empieza otra conversación: una issue escrita y no enviada se pierde.

**Al aplicar**

- Las pruebas que arrancan la app van de una en una, con tope de memoria, un vigilante y aviso previo a la persona.
- Crear, mover y cerrar issues, y crear o enlazar tableros, **escribe en GitHub**. Antes de la primera prueba real, pedir
  permiso a la persona y acordar repositorio y tablero de prueba. Los tests automáticos usan un `gh` simulado.
- Las tres fases son partes de la misma fase del roadmap, así que se aplican seguidas.
- Commits y push, solo si la persona los pide.

## Fases

**Un subagente por fase**, que hace todas sus tareas, en vez de uno por tarea. Una sola prueba de la app por fase, y los
tests dentro de cada una. Lo ha elegido la persona para gastar menos cuota y manda sobre lo que hace `/do-plan-apply` por
defecto.

1. [Conexión, tablero y lista](tareas-001.md): avisos de `gh`, tablero por proyecto y las issues en el panel derecho.
2. [Crear issues](tareas-002.md): ventana con título, tipo y descripción.
3. [Empezar y terminar](tareas-003.md): mover en el tablero, abrir el agente con la issue escrita y cerrarla.

## Decisiones

Todas las ha tomado o confirmado la persona el 27/12/2026.

**Conexión**

- Se usa `gh` con la cuenta activa de cada persona. Nitu no guarda ni pide credenciales. **Candidata a ADR** en
  `wiki/features/issues/index.md`.
- Si falta la sesión o el permiso, se explica y un botón abre una terminal con la orden escrita, sin pulsar Intro. Si falta
  `gh`, un enlace a su web.
- Las issues son las del remoto `origin`, también en un fork. El nombre del repositorio se ve en la vista. **Candidata a
  ADR**.

**Tablero**

- Uno por proyecto. La primera vez se elige desde la vista; se cambia o se quita en Ajustes > Proyectos.
- Se ofrecen los tableros abiertos del dueño del repositorio, con los enlazados primero. Al elegir uno sin enlazar, se
  enlaza.
- Al crear uno solo se pide el nombre, que viene con el del repositorio. Privado, del dueño del repositorio y con `Todo`,
  `In Progress` y `Done`.
- Las columnas de GitHub se reconocen solas; con otras, la persona dice cuál es cada una con tres selectores.

**Lista**

- En el panel derecho, con un icono más, sin número, y `Ctrl + Shift + U`.
- Solo las issues de este repositorio que están en el tablero, sean de quien sean.
- Grupos: Por hacer, Haciendo, Otras (otras columnas, con su nombre, o sin columna) y Hecho. Dentro, el orden del tablero.
- «Hecho» sale plegado, con las 20 terminadas más recientes. Una issue cerrada va siempre ahí, aunque su columna sea otra.
- Pulsar una issue despliega su descripción como texto tal cual, con sus botones y «Ver en GitHub».
- Se pone al día al abrir la vista, al volver a la ventana con la vista abierta, tras cada acción y con «Actualizar».

**Crear**

- En una ventana. Título y tipo obligatorios; descripción opcional. Asignada a quien la crea y en «Por hacer».
- `feature` se guarda en GitHub como `enhancement`; `bug`, como `bug`. Si falta la etiqueta en el repositorio, se crea.
- Si se crea pero no llega al tablero, se dice y se puede reintentar sin duplicarla.

**Empezar y terminar**

- Empezar: pasa a «Haciendo», se asigna a la persona solo si no tiene a nadie, y se abre un agente nuevo. Con un solo
  agente disponible, directo; con varios, un menú para elegir.
- Si GitHub falla al empezar, se avisa y no se abre el agente.
- El agente recibe número, título, enlace y descripción. **Nunca se pulsa Intro**.
- En «Haciendo» se puede terminar o volver a abrir un agente con la issue, sin cambiar nada en GitHub.
- Terminar pregunta antes y recuerda que Nitu no sube los cambios. Pasa a «Hecho» y cierra la issue. También se puede desde
  «Por hacer» y «Otras».

**Código**

- Carpeta de datos nueva, `data/issues/`. La persona ha autorizado el cambio en `schema/arch/frontend.md` y
  `schema/arch/recipes.md`.

## Documentación

**Al acabar la fase 1**

- `wiki/features/issues/index.md` (nueva): requisitos, avisos, tablero, columnas, lista, cuándo se actualiza, datos,
  mensajes y límites. Con las decisiones:
  - **2026-12-27** · Las issues van con `gh` y su sesión; Nitu no pide ni guarda credenciales.
    *Por qué:* es la herramienta oficial, y así no hay tokens que proteger en Nitu.
  - **2026-12-27** · Son las del remoto `origin`, no las del repositorio que elija `gh`.
    *Por qué:* en un fork, `gh` puede preferir el original, donde quizá no haya permiso.
  - **2026-12-27** · Solo se consulta GitHub con la vista abierta o tras una acción.
    *Por qué:* las issues son opcionales y no deben gastar nada a quien no las mira.
- `schema/arch/frontend.md` (fila «Dominios») y `DOMINIOS` en `schema/arch/recipes.md`: añadir `issues`. Autorizado.
- `wiki/features/projects/index.md`: el dato nuevo del proyecto y la cuarta vista del panel.
- `wiki/features/settings/index.md`: el tablero deja de estar en «lo que llegará», y el atajo nuevo.
- `wiki/index.md`, `wiki/overview.md` y `wiki/design-system.md`.

**Al acabar la fase 2**

- `wiki/features/issues/index.md`: crear, etiquetas y qué pasa si falla a medias. `wiki/overview.md`.

**Al acabar la fase 3**

- `wiki/features/issues/index.md`: empezar, terminar y el texto que recibe el agente.
- `wiki/features/terminals/index.md`: abrir un agente con un texto escrito.
- `wiki/overview.md`.

En cada fase, una entrada en `wiki/log.md`. `raw/roadmap.md` es de la persona: sus casillas solo se marcan si lo pide.

## Dudas pendientes

Ninguna impide empezar.

- **`Ctrl + Shift + U` en Linux:** IBus y GTK lo usan para escribir símbolos Unicode y puede no llegar a la app. Se prueba
  en la fase 1; si choca, se para y se pregunta otra combinación.
- **Privacidad del tablero nuevo:** se espera que GitHub lo cree privado, pero no se ha probado. Comprobarlo al crear el
  primero y, si no lo fuera, ponerlo privado.
- **Automatismos del tablero:** GitHub puede mover solo una issue a `Done` al cerrarla. Que ya esté en su columna no es un
  error.
- **Diálogo de arranque del agente** (confiar en la carpeta): no se detecta como pregunta. Comprobar en la fase 3 que el
  texto no se pega ahí.

## Descartado

- **Tablero de columnas en una pestaña del centro:** ocupa el sitio de las terminales. También tener las dos cosas.
- **Enseñar solo las propias o todas las abiertas del repositorio:** la primera esconde el trabajo del equipo; la segunda
  mezcla las que no están en el tablero.
- **Enviar la issue sola al agente:** rompe la regla de no pulsar Intro, y llegaría texto de otra persona sin leerlo.
- **Pasar la issue como argumento al lanzar el agente:** probablemente la envía, y se ve en la lista de procesos.
- **Agente fijo en Ajustes o el último usado:** una opción más que mantener, o abrir el que no se quería.
- **Mandar también los comentarios, o solo el enlace:** muy largo, o el agente tiene que ir a leerla.
- **Aceptar solo tableros con las columnas de GitHub:** deja fuera los de equipo.
- **Consultar GitHub cada minuto y número en el icono:** obligan a consultar aunque no se mire.
- **Descripción con formato o en una pestaña:** más trabajo; para eso está «Ver en GitHub».
- **Etiqueta `feature` en GitHub:** no viene de serie y habría que crearla casi siempre.
- **Devolver una issue a «Por hacer»:** se ofreció y la persona no lo eligió. Se hace en GitHub.
- **Llamadas en `data/files/`:** mezcla GitHub con los archivos.

## Fuera de alcance

- Commits, ramas, push y PR.
- Editar, comentar, reabrir, borrar o reasignar issues, y otras etiquetas, hitos o prioridades.
- Cambiar de cuenta de `gh` desde Nitu, GitLab y otros servicios.
- Adaptar y probar en Windows (fase 8 del roadmap). Aquí solo se evita dar por hecho Linux.
