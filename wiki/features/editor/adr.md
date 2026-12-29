---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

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
