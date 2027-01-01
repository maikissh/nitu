---
description: "Qué son las issues, sus requisitos, avisos y límites."
---

# Qué son las issues, sus requisitos, avisos y límites

Las issues de GitHub del proyecto activo que están en su tablero (un proyecto de GitHub), en el bloque derecho del
[espacio de trabajo](../projects/espacio-de-trabajo.md#espacio-de-trabajo). Son opcionales. Desde Nitu se ven, se
[crean](acciones.md#crear), se [empiezan](acciones.md#empezar-y-abrir-agente) con un agente y se [terminan](acciones.md#terminar). Nitu no hace commits ni
push al hacerlo, y solo crea una rama al [empezar en un worktree](acciones.md#empezar-en-un-worktree). No tiene ruta
propia.

## Requisitos

- Que el proyecto sea un repositorio de git con el remoto `origin` en GitHub. Las issues son las de ese remoto,
  también en un fork.
- [`gh`](https://cli.github.com), la herramienta de GitHub, con una sesión iniciada en github.com y el permiso
  `project`. Con varias cuentas vale la activa. Si el token no dice sus permisos, se intenta igualmente.

## Avisos

Si la carpeta del proyecto se ha borrado, la lista dice «La carpeta no existe». Cuando falta algo, dice qué y tiene el botón «Volver a comprobar», que mientras
consulta dice «Comprobando…».

| Qué falta | Qué dice | Además |
| --- | --- | --- |
| Repositorio de git | «Esta carpeta no es un repositorio de git.» | |
| `origin` en GitHub | «Falta el remoto «origin» en GitHub.» | La orden `git remote add origin <dirección>` |
| `gh` | «Falta gh, la herramienta de GitHub.» | Enlace a `cli.github.com` |
| Sesión | «No has iniciado sesión en gh.» | La orden `gh auth login` |
| Permiso | «A gh le falta el permiso «project».» | La orden `gh auth refresh -s project` |

La orden va en un recuadro con su botón de copiar; al copiarla, el icono pasa a ser una marca durante dos segundos. Los
botones van debajo.

- En la lista, «Abrir terminal» abre una terminal del proyecto con la orden escrita, sin pulsar `Intro`.
- En la [ventana del tablero](tablero.md#tablero) y en la de [crear](acciones.md#crear) salen la orden, sin ese botón.

## Mensajes

| Cuándo | Texto |
| --- | --- |
| Consultando, sin nada que enseñar | «Cargando…», centrado y con el icono girando; en la ventana, «Buscando tableros…» |
| La orden no se puede copiar | «No se ha podido copiar.» |
| Sin tablero | «Sin tablero de issues» y «Elige un tablero de GitHub para ver aquí las issues de dueño/nombre.», con «Elegir tablero» |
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
| Empezar en un worktree: GitHub falla | «El worktree se ha creado, pero no se ha podido empezar la issue #N.» y el motivo |
| Empezar en un worktree: el agente no se abre | «El worktree se ha creado, pero no se ha podido abrir el agente.» |
| Terminar: movida sin cerrar | «La issue #N ha pasado a «Hecho», pero no se ha podido cerrar.» y el motivo |

## Límites

- Solo github.com. Un `origin` con un alias de SSH cuenta como si no fuera de GitHub.
- Los tableros de otro dueño no se ofrecen, aunque estén enlazados al repositorio.
- Los tableros cerrados no se ofrecen; uno ya guardado que se cierre se sigue listando.
- De cada issue se leen como mucho 20 asignados.
- Sin probar con un lector de pantalla. En Windows, solo los avisos y la lista del tablero: crear, empezar y terminar,
  sin probar. Sus tests usan el `sh` de Git para Windows.
- Al crear, sin probar en la app (solo con tests): el tiempo vencido real, el fallo al poner la columna y la creación de
  una etiqueta que falte.
- No se puede devolver una issue a «Por hacer», reabrirla, editarla ni comentarla: se hace en GitHub.
