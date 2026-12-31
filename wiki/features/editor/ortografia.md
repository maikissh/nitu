---
description: "La ortografía en Markdown con formato: qué se revisa, el subrayado, las sugerencias y las palabras propias."
---

# Ortografía

Solo en [Markdown con formato](markdown.md), no en la vista de código ni en otros archivos. Español de España e inglés
de EE. UU. Empieza encendida; se apaga y se elige el idioma en
[Ajustes](../settings/editor-y-terminales.md#editor). Con los dos, vale una palabra que esté en cualquiera. La revisa
[Rust](../../rust/ortografia.md). El corrector del sistema va apagado (`spellcheck="false"`).

## Qué palabras se miran

`spelled-words.ts`. Una palabra partida entre negrita y texto normal cuenta como una, y se admiten apóstrofos (recto y
curvo) y guiones. La cabecera entre `---` no está en la vista.

No se miran:

- Los bloques de código, el código en línea y los enlaces enteros, con lo que lleven pegado.
- Todo un tramo sin espacios que tenga `/`, `\`, `@` o un punto entre letras o cifras (rutas, direcciones, correos,
  `fichero.ts`), o que empiece por punto (`.env`).
- Las palabras con cifras o `_`.
- Las que tienen una mayúscula que no es la inicial (`dataStore`, `ADR`). Con guion o apóstrofo, cuenta la inicial de
  cada parte.

## El subrayado

Rojo y ondulado, como los errores del editor de código (`spelling-marks.ts`). Son decoraciones: no cambian el texto, el
archivo ni el deshacer.

- Al abrir se mira todo. Al escribir, 500 ms después, solo los bloques cambiados.
- La palabra que se está escribiendo no se marca hasta salir de ella o de la vista.
- Una respuesta que llega cuando el texto ya ha cambiado no se usa. Con un IME componiendo, se espera.
- Lo ya preguntado se recuerda mientras la app está abierta, para cada combinación de idiomas (`checked-words.ts`).
- Encender, apagar, cambiar de idioma o de palabras propias actualiza lo abierto.
- Si el corrector falla, se quitan las marcas sin avisar y se escribe con normalidad.

## Sugerencias y diccionario propio

El [menú del clic derecho](markdown.md#menú-del-clic-derecho) sobre una palabra marcada lleva arriba hasta 5
sugerencias y «Añadir al diccionario». También con `Shift + F10` o la tecla de menú y el cursor en la palabra.

- El menú se abre al momento, con «Añadir al diccionario», y las sugerencias aparecen encima al llegar: crece hacia
  arriba y puede tapar la palabra. Si no se pueden pedir, sale el aviso sobre el texto.
- El teclado se distingue del ratón porque antes no se ha pulsado el botón derecho.
- Elegir una cambia la palabra, conserva su negrita o cursiva y se deshace con un `Ctrl + Z`
  (`word-replacement.ts`). Si la palabra ya no está ahí, no hace nada.
- «Añadir al diccionario» quita la marca de todas las iguales, sin distinguir mayúsculas. Si no se puede guardar, se
  dice.
- Las palabras propias valen para todos los proyectos. Se [guardan](../../data/settings/editor.md) en Nitu, no en el
  proyecto.
- Sobre una palabra propia, que no va subrayada, el menú lleva arriba solo «Quitar del diccionario»
  (`pointer-and-clipboard.ts`), con el clic derecho encima de ella o, con el teclado, el cursor en ella. No distingue
  mayúsculas, y sale también con la revisión apagada.
- Al quitarla se vuelve a revisar: si está mal escrita, se marca. Si no se puede guardar, se dice.
- Solo se puede quitar desde un `.md` donde esté escrita y [se revise](#qué-palabras-se-miran): no se ofrece en
  código ni en enlaces, ni escrita toda en mayúsculas.
