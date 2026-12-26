---
description: "Archivos: árbol del proyecto activo, lo que git ignora, teclado y actualización."
---

# Archivos

El bloque derecho del [espacio de trabajo](../projects/index.md#espacio-de-trabajo): el árbol del proyecto
activo. Código en `src/app/features/files/components/file-tree/` y, en Rust,
`src-tauri/src/folders.rs` y `repository.rs`. No tiene ruta propia.

## Qué hace

- Ver, abrir, crear, duplicar, renombrar y eliminar. Pulsar un archivo lo abre en su [pestaña](../editor/index.md#pestañas), o va a ella.
- Para encontrar un archivo por su nombre o un texto están las [búsquedas](../search/index.md).
- Queda marcado el archivo de la pestaña activa de la [zona activa](../projects/index.md#zonas), si su carpeta está
  desplegada.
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

En el título, «Actualizar» vuelve a leer las carpetas desplegadas y los cambios sin commit.

Cada fila lleva su icono: carpeta, abierta o cerrada, o archivo según su extensión (`file-tree-icons.ts`). La
flecha solo sale en las carpetas con algo dentro.

## Crear

El clic derecho en el árbol (o la tecla de menú) abre «Nuevo archivo» y «Nueva carpeta». El nombre se escribe en
una fila nueva del propio árbol, sin ventana: debajo del archivo pulsado, la primera dentro de la carpeta pulsada
o, en el hueco, al final de la raíz. `Intro` crea; `Esc` o pulsar fuera cancela. Si el nombre no vale, la fila
sigue y el motivo sale bajo el árbol. Admite subcarpetas (`a/b.ts`), nunca
pisa lo que existe y rechaza `..`, rutas completas y `.git` (`create.rs`). El archivo nuevo se abre.

## Menú de cada archivo o carpeta

Con clic derecho: además de crear, «Abrir» (archivos), «Copiar ruta», «Copiar ruta relativa», «Duplicar» (nunca
pisa: `nombre copia`), «Abrir carpeta contenedora», «Renombrar» y «Eliminar».

- «Eliminar» manda a la papelera con `gio trash`, sin preguntar. No borra del todo. En Windows aún no está.
- «Renombrar» edita el nombre en la propia fila, con todo seleccionado menos la extensión. `Intro` confirma; `Esc` o
  pulsar fuera cancela.
- Renombrar y eliminar se niegan si dentro hay pestañas con cambios sin guardar. Las pestañas afectadas se
  cierran; si se renombra el archivo activo, se vuelve a abrir.

## Cambios sin commit

- Lo modificado sale en ámbar con una **M** y lo nuevo en verde con una **U**, y los lectores de pantalla lo oyen.
  Solo se colorean el nombre y la letra. Las carpetas, a cualquier nivel, siguen la regla de Orca: M si dentro hay
  algo modificado, U si solo hay cosas nuevas; lo borrado no cuenta. Todo lo de una carpeta nueva lleva la U.
- Rust ejecuta `git status` (`changes.rs`), con `core.fsmonitor` desactivado y sin bloqueos opcionales. Hace
  falta `git` instalado; sin él, o fuera de un repositorio, no se marca nada.
- Con la ventana delante, las carpetas desplegadas y los cambios se vuelven a leer cada 2 s (no mientras se crea,
  se renombra o está abierto el menú). También al volver a la ventana y al guardar. No hay lista de cambios ni diff.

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

## Carpetas grandes

El árbol es propio y virtualizado: solo pinta las filas visibles, unas pocas de margen y la del cursor.

## Decisiones

- **2026-12-26** · Crear, renombrar y eliminar van sin ventanas: el nombre se escribe en el árbol y eliminar no pregunta.
  *Por qué:* lo eliminado se recupera de la papelera.
- **2026-12-24** · El árbol enseña todo menos `.git`; lo ignorado va en gris.
  *Por qué:* hay que poder abrir archivos como `.env`.
- **2026-12-24** · El árbol crea, duplica, renombra y elimina. Eliminar es mandar a la papelera.
  *Por qué:* un borrado desde la interfaz tiene que poder deshacerse.
