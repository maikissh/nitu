---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

- **2026-12-26** · Un cambio es todo lo distinto desde el último commit, en una sola lista.
  *Por qué:* Nitu no hace commits, así que separar lo preparado no aporta nada, y así coincide con el árbol.
- **2026-12-26** · El diff es de solo lectura.
  *Por qué:* un archivo no se edita en dos sitios a la vez.
- **2026-12-26** · git calcula el diff y se pinta en CodeMirror, sin `@codemirror/merge`.
  *Por qué:* en una columna, esa librería pinta lo borrado fuera del texto y no se puede marcar ni enviar.
- **2026-12-26** · Hay una sola pestaña de diff por proyecto, no una por archivo.
  *Por qué:* la barra se llena enseguida.
