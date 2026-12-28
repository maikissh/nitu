---
description: "Cambios: lista de archivos modificados desde el último commit, el diff de cada uno y su envío al agente, límites, mensajes y decisiones."
---

# Cambios

Lo que ha cambiado en el proyecto activo desde el último commit: una lista, que sustituye al
[árbol](../files/index.md) en el bloque derecho del [espacio de trabajo](../projects/index.md#espacio-de-trabajo), y
el [diff](#diff) de cada archivo, en una pestaña del centro. No tiene ruta propia.

| Qué | Código |
| --- | --- |
| Lista | `src/app/features/changes/components/changes-list/` (`nt-changes-list`) |
| Lectura de los cambios, también para las letras del árbol | `src/app/features/changes/logic/project-changes.ts` y `data/files/git-changes.ts` |
| Diff | `src/app/features/changes/components/diff-view/` (`nt-diff-view`), `logic/diff-views.ts` y `data/files/diff-text.ts` |
| git en Rust | `src-tauri/src/changes.rs`: `git_change_list` (la lista), `git_file_diff` (el diff) y `git_changes` (árbol y número del icono) |

## Abrir la lista

- El bloque derecho tiene cuatro vistas: el árbol, los cambios, los [errores](../errors/index.md) y las
  [issues](../issues/index.md).
- En el título del panel, un botón con icono alterna entre el árbol y los cambios. El título pasa de «Archivos» a
  «Cambios».
- `Ctrl + Shift + G` («Mostrar los cambios») solo los muestra, no vuelve al árbol. Enseña el bloque derecho si está
  escondido, pone el foco en la lista y vacía el buscador de archivos. No actúa con un diálogo abierto ni con el foco
  en una terminal. En el editor de código sustituye al «buscar anterior» de CodeMirror
  ([editor](../editor/index.md#editor-de-código)).
- La app empieza siempre en el árbol; la vista elegida no se guarda.
- El árbol no se destruye al esconderse: conserva su posición y, mientras, no relee carpetas.

## El número del icono

- Dice cuántos cambios hay, hasta «99+». Sin cambios no sale.
- Con la lista cerrada se calcula con los datos del árbol: una carpeta nueva cuenta como 1, y también cuenta un
  archivo añadido con `git add` y luego borrado, que la lista no enseña. Con la lista abierta cuenta sus filas.

## La lista

- Una sola, sin separar lo preparado de lo no preparado, con una fila por archivo, ordenada por ruta.
- Cada fila: icono del archivo, nombre, carpeta en gris (se recorta antes que el nombre), líneas (`+8 −2`, en gris) y
  letra **M** (modificado), **U** (nuevo) o **D** (borrado). El nombre y la letra toman el color: ámbar, verde o rojo.
- Al pasar el ratón sale la ruta desde el proyecto; en un renombrado, «Antes: » y la ruta anterior. Los lectores de
  pantalla oyen el tipo y las líneas.
- Pulsar una fila, o `Intro`, abre su [diff](#diff), también el de una borrada. Con el ratón el foco se queda en la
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

## Diff

Los cambios de un archivo frente al último commit, en una sola columna y de solo lectura.

- Hay una pestaña de diff por proyecto: abrir otro archivo la reutiliza, en la zona donde esté, y la activa. Se
  crea en la zona activa. Lo demás, en las [pestañas](../editor/index.md#pestañas).
- La cabecera lleva la ruta del archivo, `+8 −2` y «Abrir archivo», que va a su pestaña de archivo y no sale si
  está borrado.
- Las líneas quitadas van con fondo rojo y `−`; las añadidas, con fondo verde y `+`. Hay dos columnas de números,
  antes y ahora.
- Lo que no cambia va plegado, con 3 líneas alrededor de cada cambio, en una banda «120 líneas sin cambios», con `↕`
  en el margen, que se despliega con un clic o con `Intro`. Una sola línea no se pliega. No se vuelve a plegar.
- Colores del código, tamaño de letra, ajuste de línea y tabulación, los del
  [editor](../editor/index.md#opciones). Los colores se calculan sobre cada versión por separado.
- Enseña lo que hay en el disco, no lo que está sin guardar en el editor.
- No tiene búsqueda: con el foco en él, `Ctrl + F` va al buscador de archivos del panel.
- Mientras se ve, se vuelve a pedir [cuando se releen los cambios](#cuándo-se-relee). Si ha cambiado, conserva la
  posición, lo marcado que siga existiendo y lo desplegado.
- Al cambiar de pestaña y volver conserva lo desplegado, el cursor y la posición, mientras la app está abierta y
  la pestaña siga con el mismo archivo. Al reabrir la app empieza de cero.

| Caso | Qué se ve |
| --- | --- |
| Archivo nuevo | Todo añadido |
| Archivo borrado | Todo quitado |
| Renombrado con cambios | Las líneas cambiadas frente al nombre anterior |
| Renombrado sin cambios de contenido (en la lista, **M**) | «Sin cambios desde el último commit» |
| El archivo vuelve a estar como en el commit | «Sin cambios desde el último commit» |
| Binario, texto que no es UTF-8 o una carpeta (un submódulo) | «No es texto: no se puede enseñar su diff» |
| Alguna de las dos versiones pasa de 10 MiB | «Demasiado grande para enseñar su diff: pasa de 10 MiB» |
| Conflicto de merge sin resolver | Las marcas y lo de la otra rama salen como añadidas |
| Solo cambian los finales de línea | Puede salir una línea quitada y otra añadida iguales |

Si git falla se dice «git no ha podido leer el diff: » y la primera línea de su error; sin git o sin repositorio,
lo mismo que la [lista](#mensajes).

### Enviar al agente

`Ctrl + L`, o clic derecho (también `Shift + F10` o la tecla de menú) y «Enviar al agente». El menú tiene además
«Copiar». Se mandan líneas enteras; sin nada marcado, el bloque de cambios donde está el cursor o, si no está en
ninguno, el más cercano. El [formato y a qué agente va](../terminals/index.md#enviar-al-agente), en terminales.

## Mensajes

| Cuándo | Texto |
| --- | --- |
| Mientras llega la primera lectura | «Cargando…» |
| Sin cambios | «No hay cambios desde el último commit» |
| Fuera de un repositorio | «Esta carpeta no es un repositorio de git» |
| Sin `git` instalado | «No se encuentra git» |
| git falla | «git no ha podido leer los cambios: » y la primera línea de su error |

## Cuándo se relee

- Cada 2 s con la ventana delante; no mientras en el árbol se crea, se renombra, se arrastra, se mueve o está abierto
  el menú. No vigila el disco.
- También al volver a la ventana, al guardar, al cambiar de proyecto, al abrir la lista y con «Actualizar», que con la
  lista a la vista relee los cambios y no las carpetas.
- La lista completa solo se pide mientras está abierta. No se lanza una lectura encima de otra, y la de un proyecto
  que ya no está activo se descarta.
- Las órdenes llevan `core.fsmonitor=false` y `--no-optional-locks`, y los diffs `--no-ext-diff` y `--no-textconv`,
  para que la configuración de un repositorio no ejecute esos programas.

## Medidas y pruebas

Probado en Nitu Beta: abrir diffs desde la lista, el foco, desplegar, la actualización en vivo, cerrar y reabrir,
dividir la pantalla, un archivo de 8.000 líneas, los dos temas y el envío, con un `claude` de pega.

La persona probó la fase entera en Linux el 2026-12-27.

Sin probar: Windows y un lector de pantalla (tampoco los signos `+` y `−` del margen).

## Decisiones

- **2026-12-26** · Un cambio es todo lo distinto desde el último commit, en una sola lista.
  *Por qué:* Nitu no hace commits, así que separar lo preparado no aporta nada, y así coincide con el árbol.
- **2026-12-26** · El diff es de solo lectura.
  *Por qué:* un archivo no se edita en dos sitios a la vez.
- **2026-12-26** · git calcula el diff y se pinta en CodeMirror, sin `@codemirror/merge`.
  *Por qué:* en una columna, esa librería pinta lo borrado fuera del texto y no se puede marcar ni enviar.
- **2026-12-26** · Hay una sola pestaña de diff por proyecto, no una por archivo.
  *Por qué:* la barra se llena enseguida.
