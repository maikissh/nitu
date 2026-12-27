---
description: Fase 3 del roadmap. Lista de archivos modificados, diff de solo lectura, enviar líneas del diff al agente y editor que se pone al día solo.
sources:
  - resource: /raw/roadmap.md
  - resource: /wiki/features/editor/index.md
  - resource: /wiki/features/files/index.md
  - resource: /wiki/features/terminals/index.md
---

# Fase 3 · Cambios

Ver qué ha cambiado en el proyecto desde el último commit, señalarle al agente líneas de ese diff y que los
archivos abiertos se pongan al día solos cuando un agente los toca, sin pisar lo que no está guardado.

## Intención

Nitu sirve para trabajar con agentes en terminales, pero hoy no enseña lo que hacen. El árbol marca con M y U lo
modificado y lo nuevo, y ahí acaba: para ver qué líneas ha tocado un agente hay que salir a otra herramienta o usar
`git diff` en una shell.

Además, el editor solo relee del disco cuando la ventana recupera el foco. Las terminales están dentro de Nitu, así
que un agente que trabaja en ellas no quita ese foco y **el archivo abierto se queda viejo a la vista de la
persona**.

Al acabar, la persona revisa lo que ha hecho un agente sin salir de Nitu, le devuelve las líneas que no le gustan y
se fía de que lo que ve en el editor es lo que hay en el disco.

La persona ha dicho que esta es la fase que menos entiende y que se fía del criterio del agente. Ante un imprevisto:
elegir lo más simple que respete las decisiones de abajo y contárselo en palabras sencillas; si cambia lo que se
nota al usar la app, preguntar.

## Contexto

Comprobado leyendo el código el 26/12/2026, sin ejecutar la app.

**Git**

- `src-tauri/src/changes.rs`: `git_changes` ejecuta `git status --porcelain=v1 -z --untracked-files=normal` con
  `core.fsmonitor=false` y `--no-optional-locks`, y en Windows sin ventana de consola. Devuelve
  `{ path absoluta, kind: new | modified | deleted }`.
- Le falta para una lista: descarta el nombre antiguo de un renombrado, una carpeta nueva es una sola entrada, no
  cuenta líneas, y en un proyecto que es subcarpeta de un repositorio incluye lo de fuera. `AD` (nuevo preparado y
  luego borrado) sale como nuevo.
- `file-tree.ts` guarda `changes` en una señal privada, lo relee cada 2 s con la ventana delante, al recuperar el foco
  y al guardar, y convierte cualquier error en lista vacía (`.catch(() => [])`).
- No hay ningún comando que dé un diff.

**Editor** (`src/app/features/editor/logic/editor-documents.ts`)

- `refresh()` relee en serie los documentos cargados; `reread` salta los que tienen cambios sin guardar y cierra la
  pestaña si el archivo ya no existe. La llama `editor-questions.ts` al recuperar el foco y el botón «Actualizar».
- `replace()` crea un `EditorState` nuevo y por eso vacía el deshacer.
- `findTextChange` (`text-change.ts`) da un único bloque: con dos ediciones separadas, incluye todo lo de en medio.
- Para imágenes y PDF, `apply` sube `revision` en cada relectura: releer cada 2 s sin mirar antes si han cambiado
  los haría parpadear.
- Con cambios sin guardar no se avisa de que el disco ha cambiado hasta `Ctrl + S`.
- La huella obliga a leer el archivo entero. No se usa la fecha en ningún sitio.

**Pestañas**

- `Tab = string | TerminalTab` (`src/app/data/models.ts`). `isTerminalTab` es `typeof tab !== 'string'`: un tipo nuevo
  se tomaría por terminal.
- La clave de una pestaña es la ruta del archivo o el `id` de la terminal, y está calculada en dos sitios (`tabKey` en
  `tabs.ts` y `keyOf` en `zones.ts`).

**Enviar al agente**

- `AgentSending.send(project, message)` sirve tal cual. `formatAgentMessage` (`agent-message.ts`) es para el editor y no
  sabe de `+` y `−`.

**Panel derecho**

- Está escrito en `workspace.html`: buscador de archivos, título «Archivos» con «Actualizar» y `nt-file-tree`.
- `changes` ya figura entre las features previstas en `schema/arch/frontend.md`: el código nuevo va en
  `src/app/features/changes/`.

**Al aplicar**

- Las pruebas que arrancan la app van de una en una, con tope de memoria, un vigilante y aviso previo a la persona.
- `CLAUDE.md` pide revisión de la persona entre fases del **roadmap**. Las tres fases de este plan son partes de la
  misma, así que se aplican seguidas.
- Commits y push, solo si la persona los pide.

## Fases

**Un subagente por fase**, que hace todas sus tareas, en vez de uno por tarea. Una sola prueba de la app por fase. Los
tests se escriben dentro de cada fase, no al final. Lo ha elegido la persona para gastar menos cuota y manda sobre lo
que hace `/do-plan-apply` por defecto.

1. [Lista de cambios](tareas-001.md): el icono cambia el árbol por la lista de archivos modificados, con sus líneas y
   su letra.
2. [Diff y enviar al agente](tareas-002.md): pulsar un archivo de la lista abre su diff, y sus líneas se envían al
   agente.
3. [El editor se pone al día](tareas-003.md): los archivos abiertos se actualizan solos y avisan si chocan con algo sin
   guardar.

## Decisiones

Todas las ha tomado o confirmado la persona el 26/12/2026.

**Lista**

- Cuenta como cambio todo lo distinto desde el último commit, en una sola lista, sin separar lo preparado.
  *Por qué:* coincide con las letras del árbol, y Nitu no hace commits. **Candidata a ADR** en
  `wiki/features/changes/index.md`.
- Se ve con un icono junto a «Actualizar» que sustituye el árbol por los cambios; el mismo icono vuelve al árbol.
  Idea de la persona, en vez de pestañas o de una sección debajo del árbol.
- También con `Ctrl + Shift + G`. Con el foco en una terminal no actúa: la tecla es del programa.
- El icono lleva el número de cambios. Al abrir Nitu se empieza siempre en el árbol.
- Lista seguida, una fila por archivo: icono, nombre, carpeta en gris, `+8 −2` y letra M, U o D.
- Si el proyecto es una subcarpeta de un repositorio, solo salen sus archivos. Una carpeta nueva sale archivo por
  archivo. Lo que no es texto sale en la lista, pero sin diff.

**Diff**

- En una columna y de solo lectura, con un botón «Abrir archivo».
  *Por qué:* así un archivo no se edita en dos sitios. **Candidata a ADR** en `wiki/features/changes/index.md`.
- Una sola pestaña de diff por proyecto, que se reutiliza. Vuelve al reabrir la app.
- Lo que no cambia va plegado, con 3 líneas alrededor de cada cambio, y se despliega con un clic.
- git calcula el diff y se pinta en CodeMirror, sin `@codemirror/merge`.
  *Por qué:* esa librería pinta lo borrado fuera del texto en una columna, y no se podría marcar para enviarlo.
  **Candidata a ADR** en `wiki/features/changes/index.md`.
- Se envía como en el editor: marcar y `Ctrl + L`, o clic derecho. Sin nada marcado, el bloque de cambios donde está el
  cursor. Lo plegado llega como `…`.

**Editor**

- Se comprueba cada 2 s con la ventana delante, sin vigilar el disco. **Candidata a ADR** en
  `wiki/features/editor/index.md`.
- Con cambios sin guardar no se toca nada y sale una franja con «Cargar el del disco» y «Seguir con el mío». Esta
  última solo quita la franja: `Ctrl + S` sigue preguntando antes de pisar.
- `Ctrl + Z` deshace solo lo de la persona, nunca lo del agente. **Candidata a ADR** en
  `wiki/features/editor/index.md`.
- Si el archivo se borra y no hay cambios sin guardar, su pestaña se cierra tras comprobarlo dos veces seguidas.

## Documentación

**Al acabar la fase 1**

- `wiki/features/changes/index.md` (nueva): qué enseña la lista, icono, atajo, letras, límites y los mensajes sin git o
  sin repositorio. Con la decisión:
  - **2026-12-26** · Un cambio es todo lo distinto desde el último commit, en una sola lista.
    *Por qué:* Nitu no hace commits, así que separar lo preparado no aporta nada, y así coincide con el árbol.
- `wiki/features/files/index.md`: «Cambios sin commit» ya no dice que no hay lista; el origen de los datos es común.
- `wiki/index.md`, `wiki/overview.md` (lo que hace hoy) y `wiki/design-system.md` (bloques nuevos).

**Al acabar la fase 2**

- `wiki/features/changes/index.md`: el diff, los plegados, el envío y las decisiones:
  - **2026-12-26** · El diff es de solo lectura.
    *Por qué:* un archivo no se edita en dos sitios a la vez.
  - **2026-12-26** · git calcula el diff y se pinta en CodeMirror, sin `@codemirror/merge`.
    *Por qué:* en una columna, esa librería pinta lo borrado fuera del texto y no se puede marcar ni enviar.
- `wiki/features/terminals/index.md`: «Enviar al agente», también desde el diff, con su formato.
- `wiki/features/editor/index.md` y `wiki/features/projects/index.md`: la pestaña de diff y cómo se guarda.
- `wiki/overview.md` (datos: pestañas) y `wiki/design-system.md`.

**Al acabar la fase 3**

- `wiki/features/editor/index.md`: «Al volver a la ventana» pasa a contar la comprobación cada 2 s; la franja de aviso;
  releer ya no vacía el deshacer en el editor de código. Con las decisiones:
  - **2026-12-26** · Los archivos abiertos se comprueban cada 2 s por fecha y tamaño, y solo se releen si cambian. No se
    vigila el disco.
    *Por qué:* no pide otra dependencia y es lo que ya hace el árbol.
  - **2026-12-26** · Lo que llega del disco no entra en el deshacer.
    *Por qué:* un `Ctrl + Z` de más y un guardado borrarían el trabajo del agente.
- `wiki/overview.md`.

En cada fase, una entrada en `wiki/log.md`. `raw/roadmap.md` es de la persona: sus casillas solo se marcan si lo pide.

## Dudas pendientes

Ninguna que impida empezar. Por comprobar al programar: qué da `git diff` en un archivo con conflicto de merge sin
resolver.

## Descartado

- **Separar lo preparado de lo no preparado:** Nitu no hace commits, así que aporta poco.
- **Comparar con la rama principal:** mezcla lo viejo con lo que el agente acaba de hacer.
- **Pestañas «Archivos» y «Cambios», o cambios debajo del árbol (maqueta):** la persona prefiere un icono.
- **Lista en árbol de carpetas:** ocupa más y pide más clics.
- **Diff en dos columnas, solo o con un botón:** necesita mucho ancho y duplica lo que hay que probar.
- **Editar dentro del diff:** el mismo archivo se editaría en dos sitios.
- **Una pestaña de diff por archivo:** la barra se llena enseguida.
- **Un botón de enviar en cada bloque:** ruido en pantalla.
- **`@codemirror/merge`:** ver Decisiones.
- **Archivo entero sin plegar:** en archivos largos hay que buscar los cambios.
- **Vigilar el disco con `notify`:** dependencia nueva para algo que ya resuelve mirar cada 2 s.
- **Refrescar solo según el estado del agente:** no cubre las shells ni otros programas, y «Ha terminado» se pierde si
  la pestaña está a la vista.
- **Que `Ctrl + Z` deshaga lo del agente, o que se siga vaciando:** ver Decisiones.
- **Avisar del choque solo al guardar:** se puede pasar mucho rato escribiendo sobre una versión vieja.
- **Dejar abierta la pestaña de un archivo borrado:** se cierra, como hasta ahora.

## Fuera de alcance

- Descartar cambios, preparar, commits, push o PR desde la interfaz (el roadmap lo deja fuera).
- Comparar con otras ramas o commits, e historial de un archivo.
- Diff de imágenes.
- Actualizar el panel y el editor con la ventana sin foco.
- Conservar el cursor y el deshacer en Markdown con formato al releer: se pierden, como hoy.
- Adaptar y probar en Windows: después de la fase 4. Aquí solo se evita dar por hecho Linux.
