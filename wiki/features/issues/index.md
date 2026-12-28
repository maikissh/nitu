---
description: "Issues: las de GitHub del proyecto, con gh; avisos, tablero por proyecto, columnas, lista en el bloque derecho, crear, empezar con un agente y terminar, cuándo se actualiza, límites y decisiones."
---

# Issues

Las issues de GitHub del proyecto activo que están en su tablero (un proyecto de GitHub), en el bloque derecho del
[espacio de trabajo](../projects/index.md#espacio-de-trabajo). Son opcionales. Desde Nitu se ven, se
[crean](#crear), se [empiezan](#empezar-y-abrir-agente) con un agente y se [terminan](#terminar). Nitu no hace commits,
ramas ni push al hacerlo. No tiene ruta propia.

| Qué | Código |
| --- | --- |
| Lista | `src/app/features/issues/components/issues-list/` (`nt-issues-list`) |
| Ventana «Nueva issue» | `src/app/features/issues/components/issue-form/` |
| Ventana del tablero | `src/app/features/issues/components/issue-board-dialog/` |
| Avisos de `gh` | `src/app/features/issues/components/github-access/` |
| Empezar, abrir el agente y terminar | `src/app/features/issues/logic/issue-actions.ts` |
| Texto que recibe el agente | `src/app/data/terminals/agent-message.ts` |
| Cuándo se consulta y qué se guarda en memoria | `src/app/features/issues/logic/project-issues.ts` |
| Grupos | `src/app/features/issues/logic/issue-groups.ts` |
| Tipos, llamadas a Rust y reglas del tablero | `src/app/data/issues/` |
| Tablero en el borrador de Ajustes | `src/app/features/settings/logic/issue-board-draft.ts` |
| Repositorio, tableros, lista, creación, mover, asignar y cerrar | `src-tauri/src/issues.rs` |
| Buscar y ejecutar `gh` | `src-tauri/src/github_cli.rs` |

## Requisitos

- Que el proyecto sea un repositorio de git con el remoto `origin` en GitHub. Las issues son las de ese remoto,
  también en un fork.
- [`gh`](https://cli.github.com), la herramienta de GitHub, con una sesión iniciada en github.com y el permiso
  `project`. Con varias cuentas vale la activa. Si el token no dice sus permisos, se intenta igualmente.

## Avisos

Cuando falta algo, la lista dice qué y tiene «Volver a comprobar».

| Qué falta | Qué dice | Además |
| --- | --- | --- |
| Repositorio de git | «Esta carpeta no es un repositorio de git. Las issues necesitan uno con el remoto «origin» en GitHub.» | |
| `origin` en GitHub | «Este repositorio no tiene un remoto «origin» en GitHub. Añádelo con «git remote add origin <dirección>».» | |
| `gh` | «No se encuentra gh, la herramienta de GitHub. Instálala y vuelve a comprobar.» | Enlace a `cli.github.com` |
| Sesión | «No hay ninguna sesión de GitHub iniciada en gh.» | La orden `gh auth login` |
| Permiso | «A tu sesión de gh le falta el permiso «project», el de los tableros.» | La orden `gh auth refresh -s project` |

- En la lista, «Abrir terminal con la orden» abre una terminal del proyecto con la orden escrita, sin pulsar `Intro`.
- En la [ventana del tablero](#tablero) y en la de [crear](#crear) salen la orden, sin ese botón.

## Tablero

Uno por proyecto. Se elige en la ventana «Tablero de issues», que se abre desde la lista («Elegir tablero») o desde
[Ajustes](../settings/index.md#proyectos).

**Qué se ofrece**

- Los tableros abiertos del dueño del repositorio, sea persona u organización, con los enlazados a él primero. Cada
  uno dice «Enlazado» o «Sin enlazar».
- Al elegir uno sin enlazar, se enlaza con el repositorio («Enlazar y elegir»).
- No se pueden elegir los que la cuenta no puede editar, los que no tienen el campo `Status` ni los que tienen menos de
  tres columnas; se dice el motivo.
- «Crear uno nuevo» (marcado si no hay ninguno) pide solo el nombre, con el del repositorio ya escrito. Se crea
  privado, del dueño del repositorio, con las columnas que GitHub pone de serie, y se enlaza.

**Si algo falla a medias al crear**

- Sin enlazar: se dice y el botón pasa a «Reintentar el enlace», sin crear otro.
- Si GitHub lo crea público y no deja hacerlo privado, se dice que sigue público y que se cambie allí.

**Columnas**

Nitu usa tres: «Por hacer», «Haciendo» y «Hecho». Si el tablero tiene `Todo`, `In Progress` y `Done` (sin distinguir
mayúsculas) no pregunta. Si no, hay tres listas para decir cuál es cada una, sin repetir. Se guardan sus
identificadores, así que renombrarlas en GitHub no rompe nada.

Crear y enlazar ocurre en GitHub al confirmarlo en la ventana. Desde la lista, el tablero elegido se guarda al momento;
desde Ajustes, con «Aplicar» o «Aceptar». Nitu no borra ni desenlaza tableros.

## La lista

**Abrirla**

- En el título del panel, el botón «Issues» alterna entre el árbol y las issues. No lleva número.
- `Ctrl + Shift + Y` («Mostrar las issues») solo las muestra. Enseña el bloque derecho si está escondido, pone el
  foco en la lista y vacía el buscador de archivos. No actúa con un diálogo abierto ni con el foco en una terminal.

**Qué enseña**

- Arriba, `dueño/nombre` del repositorio y el tablero.
- Solo las issues de ese repositorio que están en el tablero, sean de quien sean. Sin PR, borradores ni elementos
  archivados.
- En grupos, con su número:

| Grupo | Qué tiene |
| --- | --- |
| «Por hacer» y «Haciendo» | Las abiertas de esa columna. Salen aunque estén vacíos |
| «Otras» | Las abiertas de otra columna o sin columna, cada una con su nombre o «Sin columna». Solo si tiene |
| «Hecho» | Las cerradas, estén en la columna que estén, y las abiertas de la columna «Hecho» |

- Dentro de cada grupo, el orden del tablero. «Hecho» sale plegado y enseña como mucho 20: las abiertas primero y
  luego las cerradas más recientes. Su número es el de las que enseña.
- De cada issue: número y título. Pulsarla, o `Intro`, despliega la descripción como texto tal cual (o «Sin
  descripción»), a quién está asignada («Sin asignar») y sus botones:

| Grupo | Botones |
| --- | --- |
| «Por hacer» y «Otras» | [«Empezar»](#empezar-y-abrir-agente), [«Terminar»](#terminar) y «Ver en GitHub», que abre el navegador |
| «Haciendo» | [«Abrir agente»](#empezar-y-abrir-agente), «Terminar» y «Ver en GitHub» |
| «Hecho» | «Ver en GitHub» |

- «Empezar» y «Terminar» solo salen con el tablero listo, como «Nueva issue» ([crear](#crear)).
- `↑` `↓` `Inicio` `Fin` mueven la selección. `←` pliega o sube al grupo; `→` despliega o entra en el grupo.
- Al actualizarse conserva la posición, la fila elegida, lo desplegado y lo plegado. Nada de eso se guarda al cerrar.

## Crear

El botón «Nueva issue», encima de la lista, abre una ventana. Solo sale con el tablero listo: elegido, leído y con sus
columnas, y sin [avisos](#avisos).

| Campo | Reglas |
| --- | --- |
| Título | Obligatorio, de 1 a 256 caracteres sin contar los espacios de los extremos |
| Tipo | `feature` (marcado al abrir) o `bug` |
| Descripción | Opcional |

- «Crear» o `Ctrl + Intro`. Mientras crea no se puede repetir ni cerrar.
- La issue se crea en el repositorio de `origin`, asignada a quien la crea, y se pone en el tablero, en «Por hacer».
- La ventana usa el proyecto y el tablero que había al abrirla, aunque después cambien.
- Cerrar con título o descripción escritos pregunta dentro de la ventana: «Si cierras, se pierde lo que has escrito.»,
  con «Seguir escribiendo» y «Descartar».

**Etiquetas**

`feature` se guarda en GitHub como `enhancement`, y `bug` como `bug`. Si el repositorio no tiene la etiqueta, Nitu la
crea antes que la issue; si la tiene, no la cambia.

**Al crearla**

La ventana se cierra, la lista se actualiza y la issue queda elegida y a la vista, con «Por hacer» desplegado. Si GitHub
tarda en devolverla, mientras se enseña al final del grupo, sin duplicarla al llegar. Si entre tanto ha cambiado el
proyecto o el tablero, no se elige.

**Si algo falla**

| Qué pasa | Qué hace la ventana |
| --- | --- |
| No se crea | Sigue abierta, con lo escrito y el motivo |
| No se sabe si se ha creado (tiempo vencido, sin conexión o GitHub caído) | Se busca en el momento y, si aparece, cuenta como creada. Si no, lo dice y, al volver a crear, se busca antes de crear otra |
| Creada, pero no ha llegado al tablero o a su columna | Lo dice, con su número y el motivo, deja los campos sin editar y ofrece «Reintentar», que solo repite lo que falta, y «Ver en GitHub». No se puede crear otra desde esa ventana |

- Se da por la misma una issue abierta, creada por la cuenta, con la misma etiqueta, el mismo título y la misma
  descripción. Se mira entre las 50 más recientes.
- La duda se recuerda solo mientras la ventana sigue abierta.
- En «creada, pero no ha llegado», «Cerrar» no avisa y se pierde el «Reintentar»: la issue queda en GitHub como esté. Si
  llegó al tablero sin columna, sale en «Otras»; si no llegó, no sale en la lista.

## Empezar y abrir agente

«Empezar» mueve la issue en GitHub y abre un agente con ella escrita. «Abrir agente», en «Haciendo», solo abre el
agente: no cambia nada en GitHub.

**Qué agente**

- Los habilitados e instalados, los mismos del [menú «+»](../terminals/index.md#menú-). Con uno, directo; con varios,
  un menú para elegir.
- Sin ninguno, lo dice antes de tocar GitHub y ofrece «Ajustes de agentes».

**En GitHub, al empezar**

1. Se lee la issue. Si está cerrada o ya no existe, se dice y no se hace nada más.
2. Pasa a «Haciendo»; si no estaba en el tablero, se añade.
3. Si no tiene a nadie asignado, se asigna a la persona. Si ya tiene a alguien, no se cambia.

- Primero GitHub y después el agente. Si no se puede leer o mover, se avisa y no se abre ningún agente.
- Si se mueve pero no se puede asignar, cuenta como empezada: se abre el agente y se avisa.
- El agente se abre en una pestaña nueva del proyecto de la issue. Si entre tanto se ha cambiado de proyecto, no se
  salta a él.

**El texto que recibe**

```text
Issue #12: título
enlace de la issue en GitHub

descripción
```

- Sin descripción, solo las dos primeras líneas. Sin comentarios.
- Se le quitan los caracteres de control salvo saltos y tabuladores, así que el texto de otra persona no puede pulsar
  `Intro` ni salirse del pegado.
- Queda escrito, sin enviar. Cuándo se pega y qué pasa si no se puede, en
  [terminales](../terminals/index.md#abrir-un-agente-con-un-texto-escrito).

**Mientras tanto**

- Solo hay una acción a la vez: los botones de las demás no hacen nada, y el de la issue dice «Un momento…».
- Después de «Empezar», aunque falle, la lista se actualiza.
- Los avisos salen encima de la lista, en la de su proyecto, con «Cerrar». Si la lista ya enseña el mismo motivo, no se
  repite. Se quitan también al pedir otra acción.

## Terminar

Pregunta antes, en una ventana: «¿Terminar la issue #12?», su título y «Se cerrará en GitHub. Nitu no sube tus
cambios.», con «Terminar» y «Cancelar».

- La issue pasa a «Hecho» (si no estaba en el tablero, se añade) y después se cierra. Lo que ya esté hecho no se
  repite ni falla.
- Mientras trabaja («Terminando…») la ventana sigue abierta y no se puede cancelar.
- Si falla, sigue abierta con el motivo y se puede repetir. Si se movió pero no se cerró, repetir solo la cierra.
- Al acabar se cierra y la lista se actualiza. La pestaña del agente no se cierra.

## Cuándo se consulta

Solo con la vista de issues a la vista (no con el bloque derecho escondido) o al abrir la ventana del tablero:

- Al abrir la vista y, con ella abierta, al cambiar de proyecto o de tablero.
- Al volver a la ventana.
- Con «Actualizar» o «Volver a comprobar».
- Al elegir el tablero.
- Al crear una issue o cerrar su ventana.
- Al empezar o terminar una.

No hay temporizador. Sin tablero solo se comprueban los [requisitos](#requisitos). Mientras carga, o si falla, siguen a
la vista las anteriores; las de cada proyecto se guardan en memoria hasta cerrar la app.

## Cómo se ejecuta `gh`

- Se busca en el `PATH` de la shell de la persona y se recuerda dónde está. Si no estaba, «Volver a comprobar» lo busca
  de nuevo.
- Sin preguntas (`GH_PROMPT_DISABLED=1`), sin shell por medio y con 30 s de tiempo límite por llamada; al vencer se
  cierra con sus hijos.
- La interfaz solo pide operaciones concretas, no argumentos para `gh`. Lo que escribe la persona va como variable de
  GraphQL.
- Nitu no lee ni guarda tokens, y los tapa en los mensajes de error.

## Datos

`projects[].issueBoard`, en `data.json` ([datos de los proyectos](../projects/index.md#datos)): `id` y `title` del
tablero, y `todo`, `doing` y `done`, los identificadores de sus columnas. Si no vale, el proyecto queda sin tablero.
Las issues no se guardan.

## Mensajes

| Cuándo | Texto |
| --- | --- |
| Consultando, sin nada que enseñar | «Cargando…»; en la ventana, «Buscando tableros…» |
| Sin tablero | «Este proyecto todavía no tiene tablero de issues.» |
| El tablero guardado se ha borrado | «El tablero guardado ya no existe.», con «Elegir otra vez» |
| Falta una columna guardada | «Una columna guardada del tablero ya no existe.», con «Elegir otra vez». La lista sigue |
| El tablero no se puede guardar | «No se ha podido guardar el tablero.» |
| Sin conexión | «No se puede conectar con GitHub. Comprueba la conexión.» |
| Tarda demasiado | «GitHub no ha respondido a tiempo.» |
| Límite de la API agotado | «Se ha agotado el límite de consultas de GitHub. Vuelve a intentarlo más tarde.» |
| GitHub caído | «GitHub no está disponible ahora mismo. Vuelve a intentarlo más tarde.» |
| Sin acceso al repositorio | «No se puede abrir dueño/nombre: no existe o tu cuenta no tiene acceso.» |
| Issues desactivadas | «dueño/nombre tiene las issues desactivadas.» |
| `gh` antiguo | «Tu versión de gh es antigua. Actualízala para ver las issues.» |
| Otro fallo | «GitHub ha respondido con un error: » y lo que diga |
| Crear: título vacío o largo | «Escribe un título.» o «El título no puede pasar de 256 caracteres.» |
| Crear: no se sabe si se ha creado | El motivo y «No se sabe si la issue se ha creado: al volver a crear, se comprueba antes.» |
| Crear: creada sin llegar | «La issue #N se ha creado, pero no ha llegado al tablero.» (o «a la columna «Por hacer».») y el motivo |
| Crear: la etiqueta falta y no se puede crear | El error de GitHub o «No se ha podido crear la etiqueta «…».» |
| Empezar: sin agentes | «No hay ningún agente habilitado e instalado.» |
| Empezar: ya cerrada o borrada | «La issue #N ya está cerrada.» o «La issue #N ya no existe.» |
| Empezar o terminar: falta algo de `gh` o del repositorio | «No se ha podido empezar la issue #N.» o «No se ha podido terminar la issue #N. Cierra esta ventana para ver qué falta.» |
| Empezar: movida sin asignar | «La issue #N ha pasado a «Haciendo», pero no se te ha podido asignar.» y el motivo |
| Empezar: el agente no se abre | «No se ha podido abrir el agente.» |
| Terminar: movida sin cerrar | «La issue #N ha pasado a «Hecho», pero no se ha podido cerrar.» y el motivo |

## Límites

- Solo github.com. Un `origin` con un alias de SSH cuenta como si no fuera de GitHub.
- Los tableros de otro dueño no se ofrecen, aunque estén enlazados al repositorio.
- Los tableros cerrados no se ofrecen; uno ya guardado que se cierre se sigue listando.
- De cada issue se leen como mucho 20 asignados.
- Sin probar en Windows ni con un lector de pantalla.
- Al crear, sin probar en la app (solo con tests): el tiempo vencido real, el fallo al poner la columna y la creación de
  una etiqueta que falte.
- No se puede devolver una issue a «Por hacer», reabrirla, editarla ni comentarla: se hace en GitHub.

## Pruebas

- Empezar y terminar, probado en Nitu Beta (Linux, Xvfb) con Claude (sin sus MCP) y OpenCode (con la configuración
  vacía) reales: abrir en una carpeta sin confiar, «Abrir agente», terminar desde «Haciendo» y «Por hacer», fallos con
  un `gh` simulado, en claro y en oscuro.
- Sin probar en la app: «Copiar el texto», dos issues seguidas, cambiar de proyecto mientras arranca y el fallo al
  asignar (solo con tests).

## Decisiones

- **2026-12-27** · Las issues van con `gh` y su sesión; Nitu no pide ni guarda credenciales.
  *Por qué:* es la herramienta oficial, y así no hay tokens que proteger en Nitu.
- **2026-12-27** · Son las del remoto `origin`, no las del repositorio que elija `gh`.
  *Por qué:* en un fork, `gh` puede preferir el original, donde quizá no haya permiso.
- **2026-12-27** · Solo se consulta GitHub con la vista abierta o tras una acción.
  *Por qué:* las issues son opcionales y no deben gastar nada a quien no las mira.
- **2026-12-27** · El atajo es `Ctrl + Shift + Y`, no `Ctrl + Shift + U`.
  *Por qué:* GTK usa `Ctrl + Shift + U` para escribir caracteres Unicode, y no llegaba a la app con el foco en un campo de
  texto o en el editor.
- **2026-12-27** · `feature` se guarda en GitHub como `enhancement`, sin crear una etiqueta `feature`.
  *Por qué:* `enhancement` viene de serie en los repositorios; `feature` habría que crearla casi siempre.
- **2026-12-27** · Si no se sabe si la issue se ha creado, se busca antes de crear otra.
  *Por qué:* un fallo de red puede llegar después de que GitHub la haya creado, y repetir la duplicaría.
- **2026-12-27** · El agente recibe la issue escrita y nunca se pulsa `Intro`. Tampoco va como argumento al lanzarlo.
  *Por qué:* es texto de otra persona y hay que leerlo antes; como argumento, probablemente se enviaría y se vería en la
  lista de procesos.
- **2026-12-27** · Si GitHub no deja empezar la issue, no se abre el agente.
  *Por qué:* se trabajaría en una issue que en el tablero sigue sin empezar.
