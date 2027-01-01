---
description: "Guardar, conflictos, cambios en el disco y textos sin guardar."
---

# Guardar, conflictos, cambios en el disco y textos sin guardar

## Guardar y conflictos

Antes de escribir se relee la huella del archivo y se compara con la que se leyó. Si no coincide, no se
escribe y se pregunta:

| Opción | Qué hace |
| --- | --- |
| «Cancelar» (primera y con el foco) | Nada |
| «Cargar el del disco» | Cambia el texto propio por el del disco, y `Ctrl + Z` no lo recupera. Si este no se puede mostrar, se conserva el propio |
| «Sobrescribir» | Escribe el propio |

- La huella es la longitud y un FNV-1a de 64 bits de los bytes (`"<bytes>-<hex>"`).
- Los guardados van en una cola, uno detrás de otro, junto con los movimientos: lo que se guarde mientras se mueve va a
  la ruta nueva. El texto sin guardar se conserva antes de escribir y
  solo se borra si el guardado sale bien. Lo tecleado mientras se guarda sigue contando como cambio.
- Si falla, la pestaña sigue con cambios y se dice por qué.
- Se escribe sobre el propio archivo (en un enlace, sobre su destino). Se crean las carpetas que falten. Un
  archivo de solo lectura no se pisa.
- Si el archivo se borró, `Ctrl + S` lo vuelve a crear.
- `Ctrl + S` sin cambios propios no escribe: relee el archivo.
- Al guardar, el mismo archivo abierto sin cambios en otro proyecto se actualiza.

## Cuando cambia en el disco

Con la ventana delante, cada 2 s se mira la fecha y el tamaño (`stat_files`, sin leer el contenido) de los
archivos ya cargados del proyecto activo, estén o no a la vista, y solo se releen los que han cambiado. El
temporizador está en `editor-questions`. No se vigila el disco.

- No empieza una comprobación sin acabar la anterior, y va en la cola de guardados y movimientos.
- Guardar desde Nitu no cuenta como cambio de fuera.
- Sin cambios propios, el archivo se pone al día solo. En el editor de código se conservan el deshacer, el
  cursor, lo marcado y la posición, y no queda como sin guardar.
- Lo del disco se aplica por líneas enteras (`findLineChanges`, en `logic/documents/contents/text-change.ts`), en cambios
  separados. Con más de 1000 líneas de diferencia se aplica en un solo bloque.
- Un archivo que falta en dos comprobaciones seguidas, sin cambios propios, cierra su pestaña; si vuelve
  antes, se relee. Con cambios propios, la pestaña se queda. No poder mirarlo (permisos, por ejemplo) no
  cuenta como borrado.
- Las pestañas de un proyecto que no se encuentra no se tocan.

Al volver a la ventana y con «Actualizar» se releen, además, todos los ya cargados de todos los proyectos, sin
mirar la fecha, y los borrados sin cambios propios se cierran a la primera.

### Franja de aviso

Si el archivo tiene cambios sin guardar, no se toca. Si su contenido ya no es el que se leyó (un cambio de
fecha no basta), bajo la cabecera sale «Este archivo ha cambiado en el disco», en el editor de código y en
Markdown con formato. También sale si ha pasado a ser binario, a no ser UTF-8 o a pasar de 10 MB.

| Botón | Qué hace |
| --- | --- |
| «Cargar el del disco» | Lo mismo que en el [conflicto](#guardar-y-conflictos) al guardar |
| «Seguir con el mío» | Quita la franja hasta que el disco vuelva a cambiar. `Ctrl + S` sigue preguntando |

- Tras «Cargar el del disco», `Ctrl + Z` devuelve lo propio de una vez, en el editor de código. En Markdown con
  formato no: la vista se vuelve a montar.
- Tras los botones el foco vuelve al editor de código; en Markdown con formato, no.
- Desaparece al guardar o sobrescribir, si el disco vuelve a coincidir y si el archivo se borra.
- Deshacer todos los cambios propios con la franja puesta la quita y carga lo del disco.
- No quita el foco, y va en una región `role="status"` para los lectores de pantalla.
- En una zona estrecha ocupa dos filas.

## Al cerrar y reabrir

- Al cerrar la ventana se espera a los guardados en curso y se escriben los textos pendientes, con un tope de
  3 s (`data/storage/app-closing.ts`). No se pregunta nada.
- Al reabrir vuelven las pestañas de cada proyecto, la activa y los textos sin guardar, con su punto y su
  huella: si el archivo cambió mientras tanto, sale la [franja](#franja-de-aviso) y al guardar salta el
  conflicto.
- Del disco solo se leen las pestañas que se ven, una por zona; las demás, al activarlas.
- Si al leer una pestaña su archivo ya no existe: sin cambios propios se cierra; con cambios se queda, y
  `Ctrl + S` lo crea.
- Las pestañas de un proyecto que no se encuentra se conservan, con sus textos.
- Si el proceso muere, se puede perder lo tecleado en el último segundo.

## Textos sin guardar

- Cada uno es un JSON en `drafts/`, dentro de la [carpeta de datos](../../general/datos.md#datos): proyecto,
  ruta, huella del original y texto. Hay uno por proyecto y archivo.
- Al mover o renombrar pasan a la ruta nueva con su huella: primero se escribe el nuevo y luego se borra el viejo.
  Si en el destino ya hay un texto sin guardar, no se mueve y se avisa.
- Se escribe en un temporal que luego se renombra. En Linux la carpeta es privada (`0700`).
- Se escriben como mucho 800 ms después de la primera tecla pendiente, y
  [al cerrar la ventana](#al-cerrar-y-reabrir).
- Se borran al guardar, al descartar, al deshacer hasta lo guardado y al quitar su proyecto. `closeTab` y
  `removeProject` no los borran: lo hace quien los llama.
- Uno dañado se aparta con otro nombre y se avisa. Si no se pueden leer o escribir, se avisa.

### Textos huérfanos

Son los que no tienen pestaña. Solo se borran al arrancar, y solo si `data.json` se ha leído entero y en la
carpeta de datos no hay ningún `data.damaged-*`. En cualquier duda se conservan:

| Al arrancar | Qué pasa |
| --- | --- |
| `data.json` dañado o de una versión más nueva | Se [aparta](../../general/datos.md#datos) como `data.damaged-*` |
| Falta, o se descartan proyectos o pestañas al leerlo | Si hay huérfanos, se deja un `data.damaged-*` como marca (copia del archivo, o vacío si falta) |
| No se puede leer | No se borra ni se guarda nada |

Mientras exista un `data.damaged-*` no se limpia (`has_set_aside_data` y `copy_data_file_aside`, en
`data_file.rs`).
