---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

- **2026-12-31** · Al empezar una issue en un worktree, primero se crea el worktree y después se mueve la issue.
  *Por qué:* si falla, GitHub no queda a medias.
- **2026-12-27** · Las issues van con `gh` y su sesión; Nitu no pide ni guarda credenciales.
  *Por qué:* es la herramienta oficial, y así no hay tokens que proteger en Nitu.
- **2026-12-27** · Son las del remoto `origin`, no las del repositorio que elija `gh`.
  *Por qué:* en un fork, `gh` puede preferir el original, donde quizá no haya permiso.
- **2026-12-27** · Solo se consulta GitHub con la vista abierta o tras una acción.
  *Por qué:* las issues son opcionales y no deben gastar nada a quien no las mira.
- **2026-12-27** · El atajo es `Ctrl + Shift + Y`, no `Ctrl + Shift + U`.
  *Por qué:* GTK usa `Ctrl + Shift + U` para escribir caracteres Unicode, y no llegaba a la app con el foco en un campo de
  texto o en el editor.
- **2026-12-27** · `feature` se guarda en GitHub como `enhancement`, sin crear una etiqueta `feature`.
  *Por qué:* `enhancement` viene de serie en los repositorios; `feature` habría que crearla casi siempre.
- **2026-12-27** · Si no se sabe si la issue se ha creado, se busca antes de crear otra.
  *Por qué:* un fallo de red puede llegar después de que GitHub la haya creado, y repetir la duplicaría.
- **2026-12-27** · El agente recibe la issue escrita y nunca se pulsa `Intro`. Tampoco va como argumento al lanzarlo.
  *Por qué:* es texto de otra persona y hay que leerlo antes; como argumento, probablemente se enviaría y se vería en la
  lista de procesos.
- **2026-12-27** · Si GitHub no deja empezar la issue, no se abre el agente.
  *Por qué:* se trabajaría en una issue que en el tablero sigue sin empezar.
