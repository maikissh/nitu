---
description: "Búsquedas: ventana para encontrar archivos por nombre y texto en todo el proyecto activo."
---

# Búsquedas

Una ventana flotante que busca en el proyecto activo, por nombre de archivo o por texto. No tiene ruta propia.

| Qué | Código |
| --- | --- |
| Ventana y lista de resultados | `src/app/features/search/components/`: `search-window` y `search-panel` |
| Orden por nombre y llamadas a Rust | `src/app/data/search/` |
| Ir a la línea en el editor | `src/app/features/editor/logic/editor-reveal.ts` |
| Recorrer y buscar en disco | `src-tauri/src/search.rs` |

## La ventana

| Con | Qué hace |
| --- | --- |
| `Ctrl + P` | Abre «Buscar archivo» (modo «Por nombre») |
| `Ctrl + Shift + F` | Abre «Buscar texto» (modo «Por texto») |

Con el foco en una terminal, `Ctrl + P` [es de la shell](../terminals/index.md#teclado-y-portapapeles).
| `↑` `↓` `RePág` `AvPág` | Moverse por los resultados, con el foco en el campo |
| `Intro` o clic | Abrir el resultado y cerrar la ventana |
| `Esc` | Cerrar |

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
  El [árbol](../files/index.md#lo-que-git-ignora), en cambio, no marca nada.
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

## Medidas y pruebas

En pantalla virtual (Xvfb), con los proyectos en un disco en RAM:

| Archivos | Listar | Ordenar por nombre | Buscar texto |
| --- | --- | --- | --- |
| 239 | 15–24 ms | | 4–12 ms |
| 50.000 | 49–55 ms | 3–19 ms | 7–36 ms |

- Pico de memoria: 229–282 MB.
- El test que ordena 50.000 rutas en menos de 50 ms puede fallar con la máquina muy cargada.
- Sin probar en Wayland real, en Windows ni con un lector de pantalla. El corte de 15 s no se ha probado en la
  app.

## Decisiones

- **2026-12-24** · Se busca siempre en todo el proyecto, sin lo ignorado por git.
  *Por qué:* que no falten resultados por olvidar qué carpeta estaba elegida.
