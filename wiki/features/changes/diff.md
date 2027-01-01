---
description: "El diff de un archivo y su envío al agente."
---

# Diff

Los cambios de un archivo frente al último commit, en una sola columna y de solo lectura.

- Hay una pestaña de diff por proyecto: abrir otro archivo la reutiliza, en la zona donde esté, y la activa. Se
  crea en la zona activa. Lo demás, en las [pestañas](../editor/pestanas.md#pestañas).
- La cabecera lleva la ruta del archivo, `+8 −2` y «Abrir archivo», que va a su pestaña de archivo y no sale si
  está borrado.
- Las líneas quitadas van con fondo rojo y `−`; las añadidas, con fondo verde y `+`. Hay dos columnas de números,
  antes y ahora.
- Lo que no cambia va plegado, con 3 líneas alrededor de cada cambio, en una banda «120 líneas sin cambios», con `↕`
  en el margen, que se despliega con un clic o con `Intro`. Una sola línea no se pliega. No se vuelve a plegar.
- Colores del código, tamaño de letra, ajuste de línea y tabulación, los del
  [editor](../editor/codigo-del-editor.md#opciones). Los colores se calculan sobre cada versión por separado.
- Enseña lo que hay en el disco, no lo que está sin guardar en el editor.
- No tiene búsqueda: con el foco en él, `Ctrl + F` va al buscador de archivos del panel.
- Mientras se ve, se vuelve a pedir [cuando se releen los cambios](lista.md#cuándo-se-relee). Si ha cambiado, conserva la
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
lo mismo que la [lista](lista.md#mensajes).

## Enviar al agente

`Ctrl + L`, o clic derecho (también `Shift + F10` o la tecla de menú) y «Enviar al agente». El menú tiene además
«Copiar». Se mandan líneas enteras; sin nada marcado, el bloque de cambios donde está el cursor o, si no está en
ninguno, el más cercano. El [formato y a qué agente va](../terminals/enviar.md#enviar-al-agente), en terminales.

En Windows el diff no cuenta los finales de línea como cambios ([cómo](../../rust/git-y-github.md#rutas-y-windows)).
