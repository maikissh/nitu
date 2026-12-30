---
description: "La ventana de búsqueda, por nombre y por texto."
---

# La ventana de búsqueda, por nombre y por texto

Una ventana flotante que busca en el proyecto activo, por nombre de archivo o por texto. No tiene ruta propia.

## La ventana

Los dos atajos de abrir son de fábrica y se [cambian](../settings/atajos.md).

| Con | Qué hace |
| --- | --- |
| `Ctrl + P` | Abre «Buscar archivo» (modo «Por nombre») |
| `Ctrl + Shift + F` | Abre «Buscar texto» (modo «Por texto») |
| `↑` `↓` `RePág` `AvPág` | Moverse por los resultados, con el foco en el campo |
| `Intro` o clic | Abrir el resultado y cerrar la ventana |
| `Esc` | Cerrar |

Con el foco en una terminal, `Ctrl + P` [es de la shell](../terminals/pantalla.md#teclado-y-portapapeles).

- Con la ventana abierta, el otro atajo o los botones cambian de modo y se conserva lo escrito.
- Los dos atajos los escucha el marco (`search-window`): se interceptan en cualquier pantalla, pero no hacen
  nada sin proyecto ni con otro diálogo abierto.
- Lo que coincide va en color, seminegrita y subrayado.
- Si el archivo elegido no se puede abrir en una pestaña, la ventana sigue y lo dice.
- La lista solo pinta las filas visibles y unas pocas de margen (`shared/list-window`).

## Dónde se busca

Siempre en todo el proyecto. Los dos modos recorren lo mismo:

- Entran los archivos ocultos. No entran `.git` ni lo que git ignora.
- En un repositorio cuentan los `.gitignore` hasta la raíz del repo, `info/exclude` y el ignorado global de git.
- Fuera de un repositorio se respetan los `.gitignore` de dentro del proyecto, no los de carpetas superiores.
  El [árbol](../files/marcas.md#lo-que-git-ignora), en cambio, no marca nada.
- No se leen los `.ignore` ni el `core.excludesFile` del repo, ni se mira el índice de git.
- No se siguen los enlaces de dentro del proyecto. Un proyecto abierto a través de un enlace sí se recorre.
- Una carpeta ignorada que se abre como proyecto sí se busca.

Se lee del disco: los textos sin guardar no cuentan.

## Por nombre

- La lista de archivos se pide la primera vez que la ventana muestra este modo, y vale hasta cerrarla.
- Hasta 50 resultados. Sin nada escrito salen las rutas más cortas.
- Admite letras salteadas (`lgnts` encuentra `login.ts`). No distingue mayúsculas, ignora los espacios y vale
  cualquiera de las dos barras.
- La puntuación es propia (`file-name-search.ts`): el nombre pesa más que la ruta, y lo seguido o al principio
  de una palabra, más que lo salteado. Con empate, la ruta más corta. Toma ideas de Orca, sin código copiado.

## Por texto

- El texto se busca tal cual, sin distinguir mayúsculas y sin más opciones. Un texto en forma descompuesta
  (NFD) no casa con el compuesto.
- Se busca desde 2 caracteres, 250 ms después de dejar de escribir. Una búsqueda nueva cancela la anterior.
- Un resultado por línea (la primera coincidencia), agrupados por archivo, con el número y un fragmento de la
  línea, recortado si es larga.
- Límites: 2.000 líneas, 15 s y archivos de hasta 5 MB. Si se corta, se dice. Al cortar en 2.000, cuáles salen
  puede variar de una vez a otra, porque se recorre en paralelo.
- Se saltan los binarios (con un byte NUL) y lo que no es UTF-8.
- La columna va en unidades UTF-16, como las posiciones del [editor](../editor/index.md).

Al elegir un resultado se abre el archivo con el cursor en la coincidencia y la línea centrada. Si la línea ya
no existe, va a la última. Un archivo que ya estaba abierto no se relee al saltar.
