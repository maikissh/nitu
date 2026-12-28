# Wiki: la memoria del agente

La wiki es lo que el agente ha aprendido del proyecto, escrito por él para volver a leerlo. La idea principal:
**leer solo lo que hace falta para la tarea, y apuntar lo nuevo en ficheros estructurados.** Cómo se lee:
[../read.md](../read.md). Cómo se escribe: [../update.md](../update.md).

## Reflejo del código

Cada parte del código tiene su carpeta o su página, con el mismo nombre. Sabiendo qué se va a tocar, se sabe qué leer.

| Código | Wiki |
| --- | --- |
| `src/app/features/<feature>/` | `wiki/features/<feature>/` |
| `src/app/data/<dominio>/<grupo>/` | `wiki/data/<dominio>/<grupo>.md` |
| `src/app/data/<fichero o carpeta sin grupos>` | `wiki/data/<nombre>.md` |
| `src/app/shared/<pieza>/` | `wiki/shared/<pieza>.md` |
| `src/styles/` | `wiki/design-system/` |
| `src-tauri/src/` | `wiki/rust/<tema>.md` |
| Lo que afecta a toda la app | `wiki/general/` |

## `index.md`: solo enumera

Cada carpeta de la wiki tiene un `index.md` con su `description` y **una línea por fichero o subcarpeta**: el enlace y
de qué va. Nada más: ni explicaciones, ni decisiones, ni medidas. El contenido va en los otros ficheros.

## Qué hay en la carpeta de una feature

| Fichero | Qué lleva |
| --- | --- |
| `index.md` | La lista de los demás. |
| `<tema>.md` | Qué hace una parte: una pantalla, una lista, un proceso. El nombre dice el tema (`diff.md`, `guardado.md`). |
| `codigo.md` | Cada componente y fichero de `logic/`, con una línea que dice qué hace. |
| `adr.md` | Las decisiones vigentes y su porqué. |
| `pruebas.md` | Cómo se ha probado, medidas y lo que falta por probar. |
| `pendiente.md` | Lo decidido que aún no está hecho. |

Solo se crean los que tienen contenido.

## Tamaño

Una página cuenta una sola cosa. Si pasa de unas 120 líneas o mezcla dos temas, se divide y se añade al `index.md`.
