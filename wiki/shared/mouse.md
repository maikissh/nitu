---
description: "El botón central solo pega en terminales y campos de texto."
---

# El botón central solo pega en terminales y campos de texto

`pasteWithMiddleClickOnlyInText(window)` (`shared/mouse/middle-paste.ts`): al soltar el botón central fuera de una
terminal o un campo de texto, cancela el `mouseup`, en captura. La usa `app.ts`, así que vale para toda la app.

- En Linux, la vista web pega al soltar ese botón en lo que tiene el foco, aunque se pulse sobre otra cosa: al cerrar
  una pestaña con él, pegaba en el agente.
- Terminales y campos de texto son `input`, `textarea`, lo editable y `[data-terminal]` (`TEXT_PLACES`, el mismo
  selector con el que se [deja el menú del sistema](context-menu.md)).
- No detiene el evento: el botón central sigue cerrando pestañas y abriendo archivos.
- El test comprueba qué `mouseup` se cancela, no que deje de pegarse: eso solo se ve en la app.
