---
description: "Qué es el editor y sus pestañas."
---

# Qué es el editor y sus pestañas

Lo que se ve en una [zona](../projects/espacio-de-trabajo.md#zonas) del centro cuando su pestaña activa es un archivo. La
barra de pestañas la comparte con las [terminales](../terminals/index.md) y el [diff](../changes/diff.md#diff), y se ve aunque no haya ninguna. No tiene ruta propia. Los archivos se abren desde el [árbol](../files/index.md) o desde las
[búsquedas](../search/index.md), que además pueden llevar a una línea.

## Pestañas

- Cada proyecto tiene las suyas, repartidas en sus [zonas](../projects/espacio-de-trabajo.md#zonas), cada una con su
  barra y su pestaña activa ([datos](../projects/datos.md#datos)). Abrir un archivo que ya tiene pestaña va a
  ella, también si está en otra zona: un archivo no se edita en dos sitios a la vez.
- Al [mover o renombrar](../files/mover.md#lo-que-sigue-a-la-ruta-nueva) desde el árbol, la pestaña pasa a la ruta
  nueva sin cerrarse, esté o no a la vista: cambian el nombre, el icono, la cabecera y, con la extensión, los colores
  del código. Conserva su sitio, su zona, el texto sin guardar y, en el editor de código, el deshacer, el cursor y la
  posición. Si ya había una pestaña con la ruta de destino (de un archivo que ya no estaba), la sustituye.
- Se [arrastran](ordenar-y-fijar.md#arrastrar), y tienen un menú para [moverlas o dividir](../projects/espacio-de-trabajo.md#zonas).
  Las de terminal, además, se [renombran](ordenar-y-fijar.md#cambiar-el-nombre) y se [fijan](ordenar-y-fijar.md#fijar).
- Un Markdown creado desde el «+» que se cierra vacío va a la papelera (`newFiles` en los datos).
- El botón central sobre un archivo del árbol lo abre en una pestaña sin salir de la actual.
- El botón central sobre una pestaña o sobre el árbol no pega nada: [solo pega](../../shared/mouse.md) en terminales
  y campos de texto.
- Al final de la barra, «+» abre el [menú de pestaña nueva](../terminals/abrir.md#menú-). Lo que sigue sobre nombres y
  cambios sin guardar es de las de archivo.
- Cada una lleva icono, nombre, un punto si tiene cambios sin guardar (también dicho a los lectores de
  pantalla) y ✕, que solo se ve en la activa o al pasar el ratón (las fijadas, una chincheta). Si dos archivos se llaman igual, se añade lo justo de su carpeta; si no cabe, la carpeta se
  recorta antes que el nombre.
- La de [diff](../changes/diff.md#diff), una por proyecto, se llama como su archivo, con el icono de cambios, y al
  pasar el ratón dice «Cambios: » y la ruta (los lectores de pantalla oyen «cambios»). Se mueve y se cierra como las
  demás, sin preguntar, y `Ctrl + S` no hace nada en ella. Sigue a su archivo si se mueve o se renombra; si se
  elimina, se queda.
- Las de agente llevan su logo y su [estado](../terminals/agentes.md#estado-y-avisos).
- La de un archivo con [errores](../errors/index.md) lleva el nombre en rojo, en cualquier zona, y los
  lectores de pantalla oyen «con errores». Con solo avisos, va en azul y oyen «con avisos». La de diff, no.
- Si no caben, la barra se desplaza (también con la rueda) y la activa queda a la vista.
- Al cerrar la activa pasa a la siguiente, o a la anterior si era la última.
- Cerrar una con cambios pregunta: «Cancelar», «No guardar» o «Guardar». Si guardar falla o hay conflicto, no
  se cierra.

Las de guardar, terminal, cerrar e ir a una pestaña son de fábrica y se [cambian](../settings/atajos.md).

| Con | Qué hace |
| --- | --- |
| `Ctrl + S` | Guardar la activa |
| `Ctrl + T` | Nueva terminal |
| `Ctrl + W` | Cerrar la activa |
| `Alt + 1…9` (Windows, `Ctrl`) | Ir a esa pestaña, si existe |
| `Shift + F10` o la tecla de menú, en la barra | Menú de la pestaña |
| `←` `→` `Inicio` `Fin`, en la barra | Moverse y activar |
| `Supr`, en la barra | Cerrar la pestaña con el foco |

En macOS es `Cmd` en vez de `Ctrl`, ir a una pestaña es `⌘1…9` ([atajos](../settings/atajos.md#en-macos)) y `Borrar`,
en la barra, también cierra la pestaña.

La ✕ y la chincheta son solo para el ratón, y el botón central sobre una pestaña también la cierra. `Ctrl + S`, `Ctrl + W` y `Alt + 1…9` necesitan una
pestaña abierta, y ninguno de ellos ni `Ctrl + T` actúa con un diálogo delante. Todos actúan en la zona activa. Con el foco en una terminal,
`Ctrl + S` [es de la shell](../terminals/pantalla.md#teclado-y-portapapeles).

## Abrir

- Salvo las imágenes y los PDF, no se muestra lo que tiene un byte NUL o no es un archivo normal, lo que no es UTF-8, lo que pasa de 10 MB,
  lo que no existe y lo que no se puede leer por permisos. La pestaña dice «Este archivo no se puede mostrar»
  y el motivo.
- Se conservan la BOM y los finales de línea. Si un archivo los mezcla, al guardar se usan los más
  frecuentes.
