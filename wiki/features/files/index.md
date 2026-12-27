---
description: "Archivos: árbol del proyecto activo, mover archivos y carpetas, lo que git ignora, teclado y actualización."
---

# Archivos

El bloque derecho del [espacio de trabajo](../projects/index.md#espacio-de-trabajo): el árbol del proyecto
activo, que se cambia por la [lista de cambios](../changes/index.md) o la de [errores](../errors/index.md). Código en
`src/app/features/files/components/file-tree/` y, en Rust,
`src-tauri/src/folders.rs`, `repository.rs` y `file_actions.rs`; mover, además, en `features/files/logic/file-moving.ts`
y `data/projects/moved-paths.ts`. No tiene ruta propia.

## Qué hace

- Ver, abrir, crear, duplicar, [mover](#mover), renombrar y eliminar. Pulsar un archivo lo abre en su [pestaña](../editor/index.md#pestañas), o va a ella.
- Para encontrar un archivo por su nombre o un texto están las [búsquedas](../search/index.md).
- Queda marcado el archivo de la pestaña activa de la [zona activa](../projects/index.md#zonas), si su carpeta está
  desplegada.
- Un clic en el hueco libre del árbol no marca nada y le quita el foco.
- Primero las carpetas y luego los archivos, por orden alfabético (los números, por su valor).
- Cada carpeta se lee al desplegarla. Mientras, «Cargando…»; si no tiene nada, «Carpeta vacía»; si falla,
  el error sale en su sitio.
- Los enlaces simbólicos se muestran, y uno a una carpeta solo se sigue al desplegarlo.
- Se actualiza cada 2 s con la ventana delante y al volver a ella, conservando lo desplegado, lo elegido y la
  posición. No vigila el disco: vuelve a leerlo. La respuesta de una carpeta que ya no se mira se descarta.
- Lo desplegado se guarda por proyecto (`projects[].expanded`) y vuelve al reabrir.

## Buscar y actualizar

Arriba del panel hay un campo, siempre visible, para buscar un archivo del proyecto por su nombre, con el mismo
orden que [Buscar archivo](../search/index.md). Al escribir, los resultados sustituyen al título y al árbol; `↑`
`↓`, `Intro` o un clic abren el archivo y `Esc` vacía el campo. `Ctrl + F` lo enfoca, y muestra el panel si está
escondido, salvo con el foco en el editor (busca en el archivo) o en una terminal (es del programa).

En el título, «Actualizar» vuelve a leer las carpetas desplegadas y los cambios sin commit. Con la
[lista de cambios](../changes/index.md) a la vista relee solo los cambios, y con la de [errores](../errors/index.md),
vuelve a comprobarlos. A su lado van los botones que las abren.

Cada fila lleva su icono: carpeta, abierta o cerrada, o archivo según su extensión (`file-tree-icons.ts`). La
flecha solo sale en las carpetas con algo dentro.

## Crear

El clic derecho en el árbol (o la tecla de menú) abre «Nuevo archivo» y «Nueva carpeta». El nombre se escribe en
una fila nueva del propio árbol, sin ventana: debajo del archivo pulsado, la primera dentro de la carpeta pulsada
o, en el hueco, al final de la raíz. `Intro` crea; `Esc` o pulsar fuera cancela. Si el nombre no vale, la fila
sigue y el motivo sale bajo el árbol. Admite subcarpetas (`a/b.ts`), nunca
pisa lo que existe y rechaza `..`, rutas completas y `.git` (`create.rs`). El archivo nuevo se abre.

## Menú de cada archivo o carpeta

Con clic derecho: además de crear, «Abrir» (archivos), «Cortar» y «Pegar» ([mover](#cortar-y-pegar)), «Copiar ruta», «Copiar ruta relativa», «Duplicar» (nunca
pisa: `nombre copia`), «Abrir carpeta contenedora», «Renombrar» y «Eliminar». En el hueco libre, «Nuevo archivo»,
«Nueva carpeta» y «Pegar».

- «Eliminar» manda a la papelera con `gio trash`, sin preguntar. No borra del todo. En Windows aún no está.
- «Renombrar» edita el nombre en la propia fila, con todo seleccionado menos la extensión. `Intro` confirma; `Esc` o
  pulsar fuera cancela. Las pestañas abiertas [pasan al nombre nuevo](#lo-que-sigue-a-la-ruta-nueva).
- «Eliminar» se niega si dentro hay pestañas con cambios sin guardar. Las pestañas de archivo afectadas se cierran; la de
  [diff](../changes/index.md#diff) se queda.

## Mover

Archivos y carpetas se mueven dentro del árbol del proyecto, de uno en uno, arrastrando o con cortar y pegar. No
pregunta. Lo ignorado por git también se puede mover.

### Arrastrar

Con el botón izquierdo, a partir de 5 px (`file-tree-drag.ts` y `file-tree-drop.ts`, con pointer events).

- Se suelta en una carpeta, en un archivo (va a su carpeta) o en el hueco libre (va a la raíz).
- El destino se marca con un borde discontinuo y un rótulo con el nombre sigue al puntero, sin salirse de la
  ventana. Mientras, no salen el nombre al pasar el ratón ni el borde del cursor.
- Donde no se puede soltar (su propia carpeta, o una carpeta dentro de sí misma) no se marca nada ni pasa nada.
- Parado 0,6 s sobre una carpeta plegada, se despliega. Junto al borde de arriba o de abajo, el árbol se desplaza.
- `Esc`, soltar fuera del árbol o que la ventana pierda el foco lo cancela. Un arrastre no cuenta como clic.

### Cortar y pegar

`Ctrl + X` y `Ctrl + V` con el foco en el árbol, o «Cortar» y «Pegar» en su menú.

- Lo cortado se ve atenuado, y los lectores de pantalla oyen «cortado». `Esc` lo cancela.
- «Pegar» solo está activo con algo cortado. Mueve a la carpeta elegida, o a la del archivo elegido. Pegar en
  su propia carpeta solo cancela el corte; si no se puede mover, sigue cortado.
- Cada proyecto recuerda lo suyo mientras la app está abierta. No usa el portapapeles del sistema.

### Aviso y «Deshacer»

El aviso flotante del espacio de trabajo dice qué se ha movido y a dónde, con «Deshacer» y una X, durante 10 s.
«Deshacer» lo devuelve a su sitio con sus pestañas, y solo vale para lo último movido. Si no se puede mover o
deshacer, el aviso dice por qué y no cambia nada. Con un aviso de
[enviar al agente](../terminals/index.md#enviar-al-agente) a la vista, el de mover no se ve hasta que aquel se va,
y sus 10 s siguen contando. Los lectores de pantalla lo oyen.

### Qué no deja

`move_entry` (`file_actions.rs`):

- Nunca pisa: si en el destino ya hay algo con ese nombre, no se mueve. En Linux se hace en un solo paso
  (`renameat2`); donde el sistema de archivos no lo admite, comprueba antes de mover.
- Solo dentro del proyecto, también a través de un enlace. No se mueven la raíz, `.git` ni nada de dentro, ni una
  carpeta dentro de sí misma.
- De un enlace simbólico se mueve el enlace, no lo que señala.
- A otro disco da error: no copia y borra.
- En Windows (`MoveFileExW`) no está compilado ni probado.

## Lo que sigue a la ruta nueva

Al mover o renombrar un archivo o una carpeta:

- Sus [pestañas](../editor/index.md#pestañas) cambian de ruta sin cerrarse, con sus
  [textos sin guardar](../editor/index.md#textos-sin-guardar) ([datos](../projects/index.md#datos)).
- Una carpeta desplegada sigue desplegada, y lo cortado sigue cortado.
- Si los datos no se pueden guardar, se devuelve a su sitio y se avisa.

Límites:

- La carpeta de trabajo de las terminales abiertas no se actualiza.
- Solo cambia el proyecto en el que se hace. En otro que tenga abierto el mismo archivo, es como si desapareciera
  del disco; y un proyecto abierto dentro de la carpeta movida queda sin encontrarse.
- Solo sigue a lo que se mueve desde Nitu, no a lo que mueve otro programa o un agente.

## Cambios sin commit

- Lo modificado sale en ámbar con una **M** y lo nuevo en verde con una **U**, y los lectores de pantalla lo oyen.
  Solo se colorean el nombre y la letra. Las carpetas, a cualquier nivel, siguen la regla de Orca: M si dentro hay
  algo modificado, U si solo hay cosas nuevas; lo borrado no cuenta. Todo lo de una carpeta nueva lleva la U.
- Los datos son los mismos que usa la [lista de cambios](../changes/index.md#cuándo-se-relee), que dice cuándo se
  releen. Hace falta `git` instalado; sin él, o fuera de un repositorio, el árbol no marca nada.
- Las carpetas desplegadas se releen cada 2 s y al volver a la ventana, solo con el árbol a la vista.

## Errores en el árbol

Con los [errores](../errors/index.md) del proyecto:

- Un archivo con errores sale en rojo con su número de errores. También si git lo ignora.
- Sus carpetas salen en rojo, sin número, también plegadas.
- Con solo [avisos](../errors/index.md#html-css-y-scss), el archivo y sus carpetas salen en azul, sin número.
- El rojo gana al azul, y los dos al ámbar y al verde. La **M** o la **U** se quedan.
- Los lectores de pantalla oyen «con errores» o «con avisos».

## Lo que git ignora

Sale todo menos `.git`. Lo ignorado va en gris y los lectores de pantalla oyen «ignorado por git».

- Se calcula con la biblioteca `ignore`: los `.gitignore` desde la raíz del repo hasta la carpeta,
  `info/exclude` y el ignorado global de git.
- Dentro de una carpeta ignorada, todo está ignorado.
- Fuera de un repositorio no se marca nada.
- No lee el índice de git: un archivo versionado que coincida con una regla sale en gris.
- No lee el `core.excludesFile` de la configuración del repo.

## Teclado

Es un árbol accesible (`role="tree"` con `aria-activedescendant`).

| Tecla | Qué hace |
| --- | --- |
| `↑` `↓` `Inicio` `Fin` | Moverse |
| `→` | Desplegar; si ya lo está, ir a lo primero de dentro |
| `←` | Plegar; si no, ir a la carpeta que lo contiene |
| `Intro` o espacio | Abrir el archivo, o desplegar y plegar la carpeta |
| `F2` | Renombrar el archivo o la carpeta |
| `Ctrl + X` / `Ctrl + V` | [Cortar y pegar](#cortar-y-pegar) |
| `Esc` | Cancelar lo cortado |

Las de cortar y pegar son del árbol: no salen en Ajustes, que lista los atajos de toda la app.

## Carpetas grandes

El árbol es propio y virtualizado: solo pinta las filas visibles, unas pocas de margen y la del cursor.

## Decisiones

- **2026-12-26** · Al mover o renombrar, las pestañas y los textos sin guardar pasan a la ruta nueva. Mover no
  pregunta ni pisa, y se puede deshacer.
  *Por qué:* cerrar pestañas o bloquear por no haber guardado corta el trabajo.
- **2026-12-26** · Crear, renombrar y eliminar van sin ventanas: el nombre se escribe en el árbol y eliminar no pregunta.
  *Por qué:* lo eliminado se recupera de la papelera.
- **2026-12-24** · El árbol enseña todo menos `.git`; lo ignorado va en gris.
  *Por qué:* hay que poder abrir archivos como `.env`.
- **2026-12-24** · El árbol crea, duplica, mueve, renombra y elimina. Eliminar es mandar a la papelera.
  *Por qué:* un borrado desde la interfaz tiene que poder deshacerse.
