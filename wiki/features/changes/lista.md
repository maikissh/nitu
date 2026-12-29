---
description: "La lista de cambios: cómo se abre, el número del icono y cuándo se relee."
---

# La lista de cambios: cómo se abre, el número del icono y cuándo se relee

Lo que ha cambiado en el proyecto activo desde el último commit: una lista, que sustituye al
[árbol](../files/index.md) en el bloque derecho del [espacio de trabajo](../projects/espacio-de-trabajo.md#espacio-de-trabajo), y
el [diff](diff.md#diff) de cada archivo, en una pestaña del centro. No tiene ruta propia.

## Abrir la lista

- El bloque derecho tiene cuatro vistas: el árbol, los cambios, los [errores](../errors/index.md) y las
  [issues](../issues/index.md).
- En el título del panel, un botón con icono alterna entre el árbol y los cambios. El título pasa de «Archivos» a
  «Cambios».
- `Ctrl + Shift + G` («Mostrar los cambios») solo los muestra, no vuelve al árbol. Enseña el bloque derecho si está
  escondido, pone el foco en la lista y vacía el buscador de archivos. No actúa con un diálogo abierto ni con el foco
  en una terminal. En el editor de código sustituye al «buscar anterior» de CodeMirror
  ([editor](../editor/codigo-del-editor.md#editor-de-código)).
- La app empieza siempre en el árbol; la vista elegida no se guarda.
- El árbol no se destruye al esconderse: conserva su posición y, mientras, no relee carpetas.

## El número del icono

- Dice cuántos cambios hay, hasta «99+». Sin cambios no sale.
- Con la lista cerrada se calcula con los datos del árbol: una carpeta nueva cuenta como 1, y también cuenta un
  archivo añadido con `git add` y luego borrado, que la lista no enseña. Con la lista abierta cuenta sus filas.

## La lista

- Una sola, sin separar lo preparado de lo no preparado, con una fila por archivo, ordenada por ruta según el [idioma](../../general/idiomas.md#qué-cambia-con-el-idioma).
- Cada fila: icono del archivo, nombre, carpeta en gris (se recorta antes que el nombre), líneas (`+8 −2`, en gris) y
  letra **M** (modificado), **U** (nuevo) o **D** (borrado). El nombre y la letra toman el color: ámbar, verde o rojo.
- Al pasar el ratón sale la ruta desde el proyecto; en un renombrado, «Antes: » y la ruta anterior. Los lectores de
  pantalla oyen el tipo y las líneas.
- Pulsar una fila, o `Intro`, abre su [diff](diff.md#diff), también el de una borrada. Con el ratón el foco se queda en la
  lista; con `Intro` pasa al diff. `↑` `↓` `Inicio` `Fin` mueven la selección sin abrir.
- Queda elegido el archivo de la pestaña activa (de archivo o de diff), si está en la lista. Al releer se conservan la fila elegida y la
  posición.
- Solo salen los archivos de dentro de la carpeta del proyecto, aunque el repositorio sea mayor. Una carpeta nueva
  sale archivo por archivo. Lo que git ignora no sale.

| Caso | Cómo sale |
| --- | --- |
| Renombrado sin cambios | M, `+0 −0` |
| Renombrado con `git mv` y luego borrado | El nombre antiguo, como borrado |
| Quitado solo de lo preparado (`git rm --cached`) | Una vez, como modificado |
| Conflicto de merge sin resolver | Modificado; las marcas del conflicto cuentan como líneas |
| Binario, o nuevo de más de 1 MiB | Sin cifras |
| Repositorio sin commits | Todo como nuevo |

## Cuándo se relee

- Cada 2 s con la ventana delante; no mientras en el árbol se crea, se renombra, se arrastra, se mueve o está abierto
  el menú. No vigila el disco.
- También al volver a la ventana, al guardar, al cambiar de proyecto, al abrir la lista y con «Actualizar», que con la
  lista a la vista relee los cambios y no las carpetas.
- La lista completa solo se pide mientras está abierta. No se lanza una lectura encima de otra, y la de un proyecto
  que ya no está activo se descarta.
- Las órdenes llevan `core.fsmonitor=false` y `--no-optional-locks`, y los diffs `--no-ext-diff` y `--no-textconv`,
  para que la configuración de un repositorio no ejecute esos programas.

## Mensajes

| Cuándo | Texto |
| --- | --- |
| Mientras llega la primera lectura | «Cargando…» |
| Sin cambios | «No hay cambios desde el último commit» |
| Fuera de un repositorio | «Esta carpeta no es un repositorio de git» |
| Sin `git` instalado | «No se encuentra git» |
| git falla | «git no ha podido leer los cambios: » y la primera línea de su error |
