---
description: "El árbol: buscar, crear, menú, teclado y carpetas grandes."
---

# El árbol: buscar, crear, menú, teclado y carpetas grandes

El bloque derecho del [espacio de trabajo](../projects/espacio-de-trabajo.md#espacio-de-trabajo): el árbol del proyecto
activo, que se cambia por la [lista de cambios](../changes/index.md) o la de [errores](../errors/index.md). Código en
`src/app/features/files/components/file-tree/` y, en Rust,
`src-tauri/src/files/folders.rs`, `repository.rs` y `file_actions.rs`; mover, además, en `features/files/logic/file-moving.ts`
y `data/projects/folders/moved-paths.ts`. No tiene ruta propia.

## Qué hace

- Ver, abrir, crear, duplicar, [mover](mover.md#mover), renombrar y eliminar. Pulsar un archivo lo abre en su [pestaña](../editor/pestanas.md#pestañas), o va a ella.
- Para encontrar un archivo por su nombre o un texto están las [búsquedas](../search/index.md).
- Queda marcado el archivo de la pestaña activa de la [zona activa](../projects/espacio-de-trabajo.md#zonas), si su carpeta está
  desplegada.
- Un clic en el hueco libre del árbol no marca nada y le quita el foco.
- Primero las carpetas y luego los archivos, por el orden alfabético del [idioma](../../general/idiomas.md#qué-cambia-con-el-idioma) (los números, por su valor).
- Cada carpeta se lee al desplegarla. Mientras, «Cargando…»; si no tiene nada, se ve abierta sin nada debajo; si falla,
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
o, en el hueco, al final de la raíz. `Intro` o pulsar fuera crean (sin nombre, se descarta) y `Esc` cancela. Si el nombre no vale, la fila
sigue y el motivo sale bajo el árbol. Admite subcarpetas (`a/b.ts`), nunca
pisa lo que existe y rechaza `..`, rutas completas y `.git` (`create.rs`). El archivo nuevo se abre.

## Menú de cada archivo o carpeta

Con clic derecho: además de crear, «Abrir» (archivos), «Cortar» y «Pegar» ([mover](mover.md#cortar-y-pegar)), «Copiar ruta», «Copiar ruta relativa», «Duplicar» (nunca
pisa: `nombre copia`, o `nombre copy` en inglés), «Abrir carpeta contenedora», «Renombrar» y «Eliminar». En el hueco libre, «Nuevo archivo»,
«Nueva carpeta» y «Pegar».

- «Eliminar» manda a la papelera (cómo, en [Windows](../../rust/archivos.md#en-windows) y en [macOS](../../rust/archivos.md#en-macos)), sin preguntar. No borra del todo.
- En Windows se rechazan los nombres que el sistema no admite. «Duplicar» avisa de los enlaces que no ha podido copiar.
- «Renombrar» edita el nombre en la propia fila, con todo seleccionado menos la extensión. `Intro` confirma; `Esc` o
  pulsar fuera cancela. Las pestañas abiertas [pasan al nombre nuevo](mover.md#lo-que-sigue-a-la-ruta-nueva).
- «Eliminar» se niega si dentro hay pestañas con cambios sin guardar. Las pestañas de archivo afectadas se cierran; la de
  [diff](../changes/diff.md#diff) se queda.

## Teclado

Es un árbol accesible (`role="tree"` con `aria-activedescendant`).

| Tecla | Qué hace |
| --- | --- |
| `↑` `↓` `Inicio` `Fin` | Moverse |
| `→` | Desplegar; si ya lo está, ir a lo primero de dentro |
| `←` | Plegar; si no, ir a la carpeta que lo contiene |
| `Intro` o espacio | Abrir el archivo, o desplegar y plegar la carpeta |
| `F2` | Renombrar el archivo o la carpeta |
| `Ctrl + X` / `Ctrl + V` | [Cortar y pegar](mover.md#cortar-y-pegar) |
| `Esc` | Cancelar lo cortado |

Las de cortar y pegar son del árbol: no salen en Ajustes, que lista los atajos de toda la app.

## Carpetas grandes

El árbol es propio y virtualizado: solo pinta las filas visibles, unas pocas de margen y la del cursor.

## Probado en Windows

El 2027-01-01, en Nitu Beta en Windows 11: crear, renombrar, mover, duplicar y eliminar.
