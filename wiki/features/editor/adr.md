---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

- **2026-12-31** · En Markdown con formato se ven las imágenes del proyecto, no las de internet.
  *Por qué:* la app solo carga recursos propios, y una imagen remota permite saber quién abre el archivo.
- **2026-12-26** · En Markdown se edita también con formato, reescribiendo solo lo que se toca.
  *Por qué:* un agente y la persona comparten el archivo, y reformatearlo entero llena el diff de ruido.
- **2026-12-26** · La vista previa de HTML va aislada y sin red. No es un navegador.
  *Por qué:* ejecuta scripts de archivos que puede haber escrito un agente.
- **2026-12-24** · Se guarda solo con `Ctrl + S`.
  *Por qué:* guardar solo podría pisar lo que está cambiando un agente.
- **2026-12-26** · Los archivos abiertos se comprueban cada 2 s por fecha y tamaño, y solo se releen si
  cambian. No se vigila el disco.
  *Por qué:* no pide otra dependencia y es lo que ya hace el árbol.
- **2026-12-26** · Lo que llega del disco no entra en el deshacer.
  *Por qué:* un `Ctrl + Z` de más y un guardado borrarían el trabajo del agente.
- **2026-12-24** · Antes de escribir se compara la huella del archivo con la que se leyó, y si cambió se
  pregunta.
  *Por qué:* un agente puede haberlo modificado.
- **2026-12-24** · El cálculo de la huella no se cambia sin migrar los textos sin guardar.
  *Por qué:* va guardada con ellos, y todos darían conflicto.
- **2026-12-24** · Se escribe sobre el propio archivo, sin temporal y renombrado.
  *Por qué:* así se conservan enlaces, permisos y propietario. A cambio, un corte puede truncarlo.
- **2026-12-24** · Lo que no se ha guardado se conserva aparte con su huella y vuelve al reabrir, sin
  preguntar al cerrar la app.
  *Por qué:* un cierre brusco no avisa, y así el conflicto se sigue detectando.
- **2026-12-24** · Los textos huérfanos solo se borran sin ninguna duda sobre `data.json`.
  *Por qué:* un texto sin guardar borrado no se recupera.
- **2026-12-24** · Antes de escribir en el editor se trae el cursor a la vista.
  *Por qué:* si no, WebKitGTK sube la memoria a varios GB.
- **2026-12-26** · El tamaño de letra va de 2 en 2, sin valores intermedios.
  *Por qué:* son los de la escala de tokens. Para más está el zoom.
- **2026-12-28** · Al arrastrar una pestaña no hay marcas de destino en la barra (ni línea ni resalte): lo enseña el
  hueco.
  *Por qué:* la marca se veía como un arco junto a la pestaña vecina y no aportaba nada.
- **2026-12-28** · Los `.md` se abren con formato; el que se deja en código se recuerda así.
- **2026-12-29** · Las imágenes, los `.svg` y los PDF se abren vistos, no como código. En un `.svg`, el código se
  pide con su botón.
  *Por qué:* lo pide la persona.
- **2026-12-30** · Copiar y pegar funcionan como en cualquier aplicación de Linux o Windows, también con lo que viene
  de fuera o va fuera.
  *Por qué:* lo pide la persona. Cómo se lee al pegar desde un menú: [rust](../../rust/adr.md).
- **2026-12-30** · En Markdown con formato, `#` y un espacio sobre un título pone el nivel escrito, no lo suma.
  *Por qué:* lo pide la persona: se espera el nivel que se ha escrito.
- **2026-12-30** · `Enter` con texto en una lista sigue en ella, con la casilla nueva sin marcar; solo sale en un
  elemento vacío. Se descartó salir siempre.
  *Por qué:* impediría escribir casillas seguidas.
- **2026-12-30** · El código en línea mide en proporción al texto que lo rodea. Se descartaron un tamaño fijo de 12 px
  y usar la letra del texto.
  *Por qué:* quedaba diminuto en los títulos o no se distinguía.
- **2026-12-30** · En el menú de Markdown con formato, el formato va en una fila de iconos. Se descartó una lista con
  nombres.
  *Por qué:* eran unas 16 líneas.
- **2026-12-30** · Desde Markdown con formato se envían al agente las líneas del archivo, por bloques enteros, y nunca
  unas líneas dudosas. Se descartó enviar solo lo marcado.
  *Por qué:* esa vista no tiene líneas, y el agente tendría que buscar dónde está el texto.
- **2026-12-30** · La ortografía se revisa en Rust con `spellbook` y diccionarios propios, dentro del ejecutable. Se
  descartaron el corrector del sistema y `nspell`. Si no compensa a corto o largo plazo, se considera quitarla.
  *Por qué:* en Linux el del sistema depende de diccionarios instalados, cambia entre sistemas y sus sugerencias salen
  en un menú que Nitu sustituye; `nspell` carga la memoria de la vista web.
- **2026-12-30** · Los verbos con pronombre se admiten con una regla propia, y las palabras técnicas, con una lista de
  Nitu. Se descartó usar el diccionario tal cual.
  *Por qué:* `dictionary-es` marca bien escritas como «cópialo», «revísalo» o «pingüino», y con `hunspell` pasa igual.
- **2026-12-30** · La ortografía se enciende y se apaga en Ajustes. Se descartó preguntar en cada proyecto o la primera
  vez.
  *Por qué:* interrumpe; basta un interruptor.
- **2026-12-30** · Las sugerencias que llegan no mueven lo que ya se ve del menú, aunque al crecer hacia arriba tape la
  palabra.
  *Por qué:* lo que está bajo el ratón no puede cambiar de sitio antes del clic.
- **2026-12-31** · Las palabras propias se quitan desde el editor, donde se añaden, y no en Ajustes. Se descartó
  quitar «Mis palabras» sin dar otra forma.
  *Por qué:* lo pide la persona, y una palabra añadida por error solo se podría quitar editando `data.json`.
