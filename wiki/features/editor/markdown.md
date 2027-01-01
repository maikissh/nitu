---
description: "Markdown con formato: qué se ve, cómo se escribe, su menú y lo que se guarda."
---

# Markdown con formato

Se lee y se escribe sobre el texto ya formateado (Milkdown, `logic/markdown/markdown-document.ts`), con una barra para
texto normal, títulos, negrita, cursiva, tachado, código, listas, casillas y cita. «Casilla» convierte la línea en una casilla (un título
pasa antes a texto) y también está, con su nombre, en el menú del clic derecho. Las casillas se marcan con un
clic. Comparte documento con el editor de código: guardar, conflictos y textos sin guardar son los mismos.

- Solo se reescriben los bloques editados; el resto queda como estaba (`preserveSource`). Al editar una celda se
  reescribe la tabla entera.
- La cabecera entre `---` no se muestra y se conserva.
- El código no lleva colores. Las [imágenes](#imágenes) del proyecto se ven y los [enlaces](#enlaces) se abren.
- El texto va en una columna centrada, de 864 px como mucho.
- Mientras la pestaña está abierta, al volver a ella se ve por donde se dejó (`formattedScroll`, en memoria); es una posición
  aparte de la de la vista de código. Al cerrar la pestaña se empieza desde arriba.
- Si el archivo cambia en el disco, la vista se vuelve a montar: el cursor y el deshacer no se conservan.
- Al moverlo o renombrarlo se conservan el texto y la posición, pero no el deshacer ni el cursor.

## Imágenes

- Se ven las del proyecto, escritas como `![texto](ruta)` o como una etiqueta `<img>` sola, de la que solo cuentan `src`,
  `alt` y `width`. No pasan del ancho del texto, y varias seguidas van en la misma línea.
- La ruta parte de la carpeta del archivo o, si empieza por `/`, de la del proyecto. Se sirven por `preview:`, como la
  [vista previa](otras-vistas.md#vista-previa-de-html).
- Las de internet, las de fuera del proyecto y las que no se pueden cargar enseñan su texto en una etiqueta discreta,
  con la dirección al pasar el ratón.
- Solo cambia cómo se ven: el archivo no se toca (`shown-images.ts`).
- Si una imagen cambia en el disco, se ve la nueva al volver a montar la vista.

## Enlaces

- Un clic enseña encima una tarjeta (`link-card/`) con la dirección y dos botones: copiarla y abrirla. Se quita al pulsar
  fuera, al escribir, al desplazarse o al salir de la ventana.
- `Ctrl` + clic lo abre directamente. Con `Ctrl` pulsado, los enlaces se subrayan.

| Dirección | Qué hace |
| --- | --- |
| `http://` o `https://` | La abre en el navegador |
| `#apartado` | Va a ese título, con las anclas de GitHub (`heading-anchor.ts`) |
| Un archivo del proyecto | Lo abre en una pestaña. La ruta se resuelve como la de las [imágenes](#imágenes); si lleva `#apartado`, se abre por donde se dejó |
| Otra cosa (`mailto:`, fuera del proyecto) | Dice que no se puede abrir |

## HTML

- `<div align="center">`, `<p align="center">` o `<center>`, cada etiqueta en su propio párrafo y con su cierre, centran
  lo que hay entre ellas y no se enseñan (`centered-blocks.ts`). Se cambian en la vista de código. Si se borra una, la
  otra vuelve a verse.
- El resto del HTML se ve como código.

## Títulos

- De uno a seis `#` y un espacio al principio de una línea ponen ese nivel, en un párrafo o en un título, para subir
  y para bajar (`heading-rule.ts`). Con siete se queda como texto.
- Miden 32, 24, 20, 18, 16 y 16 px, y el texto, 16. Los de segundo nivel llevan una línea debajo.
- El código en línea va a 0,9 del tamaño del texto que lo rodea. Dentro de un título o de la cabecera de una tabla se
  ve más grueso: JetBrains Mono solo está en peso 400.

## Ortografía

Las palabras mal escritas van subrayadas ([cómo](ortografia.md)).

## Listas

Teclas propias, con prioridad sobre las de Milkdown (`list-keys.ts`), en casillas, puntos y números.

| Tecla | Dónde | Qué pasa |
| --- | --- | --- |
| `Enter` | Elemento con texto | Crea el siguiente. Una casilla nueva sale sin marcar; la de arriba conserva su marca |
| `Enter` | Justo delante del texto de una casilla marcada | Crea arriba una vacía sin marcar; el texto conserva la marca |
| `Enter` | Elemento vacío | Sale de la lista, al principio de la línea. Anidado, sube un nivel |
| `Borrar` | Principio de un elemento | Le quita la marca y la sangría, sin unirlo al anterior. Anidado, sube un nivel |
| `Borrar` | Principio de un párrafo entre dos listas iguales | Une la línea con la de arriba y las dos listas |

Con algo seleccionado o el cursor en otro sitio, hacen lo de siempre. `Shift + Borrar` y `Suprimir` no pasan por
estas reglas.

## Menú del clic derecho

Sobre el texto, también con `Shift + F10` o la tecla de menú. Sustituye al del sistema.

- Sobre una palabra mal escrita, encima de todo, sus [sugerencias](ortografia.md#sugerencias-y-diccionario-propio); sobre
  una añadida al diccionario, «Quitar del diccionario».
- Arriba (o bajo las sugerencias), una [fila de iconos](../../shared/context-menu.md) con las mismas doce opciones que la barra.
- Debajo, «Cortar», «Copiar», «Pegar» y, separado, «Enviar al agente». Sin nada marcado, «Cortar» y «Copiar» no
  hacen nada.
- El clic derecho sobre lo marcado lo conserva; fuera, lleva allí el cursor. Tras elegir, el foco vuelve al texto.
- «Pegar» pone el HTML del portapapeles, si lo hay, y si no el texto plano, que no se interpreta como Markdown, igual
  que `Ctrl + V`. En un bloque de código entra el texto plano. Lo lee [Rust](../../rust/portapapeles.md); si falla,
  sale un aviso sobre el texto.
- «Enviar al agente», o `Ctrl + L`, manda las [líneas del archivo](../terminals/enviar.md#enviar-al-agente).

## Lo que se guarda

- `- [✅]` se ve como casilla marcada y `- [❌]` como casilla roja con una ✕. En el archivo siguen escritas así
  (`marked-tasks.ts`). Un clic las deja pendientes (`[ ]`) y otro las vuelve a dar por hechas con `[✅]`, nunca con
  `[x]`, mientras no se vuelva a montar la vista.
- Un punto de lista vacío se guarda como `-` y una casilla vacía como `- [ ]`, salvo donde cambiaría el texto
  (`empty-items.ts`).
- Las líneas vacías de varios `Enter` no dejan `<br />`. Los `<br />` que ya estaban escritos se respetan.

### Límites

- Una línea vacía en mitad de una lista se pierde al reabrir: queda una sola lista, con sus elementos separados.
- Al partir una lista numerada, la segunda empieza en `1.` hasta reabrir.
- Las celdas vacías de una tabla siguen con `<br />`.

## Cuándo se escribe el Markdown

Escribirlo cuesta en un documento largo, así que no se hace en cada tecla.

- Al editar, el archivo queda [sin guardar](guardado.md#textos-sin-guardar) al momento.
- El texto se escribe tras 300 ms sin teclear.
- Se escribe antes si hace falta: al guardar, mover, recargar, cambiar de pestaña o de vista y cerrar (`settle`).
  La copia sin guardar lee el texto actual aunque aún no se haya escrito.
- Una pestaña ya cerrada no se vuelve a escribir, para no recuperar lo descartado.

La selección solo pinta el texto marcado, sin rellenar márgenes ni huecos (`logic/markdown/selection/text-selection.ts`, con
`CSS.highlights`; donde no exista, queda la del sistema).
