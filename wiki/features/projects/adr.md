---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

- **2026-12-31** · Al crear y borrar worktrees en Windows, Nitu pasa `core.longpaths=true` en cada orden. Se descartó
  avisar solo de que la ruta es demasiado larga.
  *Por qué:* los worktrees alargan las rutas y Windows corta en 260; así no se cambia la configuración de git de nadie.
- **2026-12-31** · «Nuevo worktree» no pregunta el agente. Se descartó proponer el último usado, con «Ninguno».
  *Por qué:* un worktree se abre como un proyecto, y ahí se abre lo que se quiera.
- **2026-12-31** · Con varios worktrees, sus tarjetas cuelgan del proyecto con líneas de árbol.
  *Por qué:* se entiende que son ramas del mismo repositorio y no proyectos distintos.
- **2026-12-31** · Los worktrees salen como tarjetas bajo su proyecto, y son todos los que da Git.
  *Por qué:* se ve de qué repositorio sale cada uno, y una lista propia se desfasaría. Se descartaron cada worktree
  como proyecto suelto y enseñar solo los creados en Nitu, o los de fuera a petición.
- **2026-12-31** · Un worktree tiene sus pestañas y comparte los ajustes del proyecto: nombre, color, icono, tablero,
  errores y comandos rápidos.
  *Por qué:* uno nuevo sirve sin configurarlo. Se descartó que cada uno tuviera los suyos.
- **2026-12-31** · Los worktrees se crean junto al repositorio, en `<carpeta>.worktrees/`.
  *Por qué:* dentro saldrían en el árbol, las búsquedas y los cambios, y habría que escribir en `.gitignore`. Se
  descartaron una carpeta común y elegirla cada vez: quedan lejos o piden un paso más.
- **2026-12-31** · Borrar un worktree borra su carpeta y deja la rama.
  *Por qué:* no se pierde ningún commit. Se descartó borrar también la rama, siempre o con un interruptor.
- **2026-12-31** · `--force` solo se usa tras aceptar que se descarta algo, y un worktree bloqueado nunca se fuerza.
  *Por qué:* el bloqueo lo ha puesto alguien a propósito, y lo forzado no se recupera.
- **2026-12-31** · Para crear un worktree no se descarga nada: se parte de lo que ya hay.
  *Por qué:* partir de `origin/main` descargándolo pide conexión y casi nunca es la rama que se quiere.
- **2026-12-31** · Un worktree abierto solo se quita cuando Git confirma que ya no está, y nunca con textos sin guardar.
  *Por qué:* un fallo pasajero de Git cerraría pestañas y terminales, y el texto se perdería.
- **2026-12-30** · Al añadir una carpeta sin Git se ofrece crear el repositorio, y solo se ejecuta `git init`.
  *Por qué:* Nitu no hace commits ni escribe archivos que la persona no ha pedido. Se descartaron crear un
  `.gitignore`, un botón para crearlo en Cambios (basta la pregunta) y «Dejar de preguntar» por carpeta (solo se
  notaría al quitarla y volver a añadirla).
- **2026-12-27** · De fábrica, `Ctrl + número` cambia de proyecto o worktree y `Alt + número` de pestaña (en Windows,
  al revés). El número cuenta tarjetas, no proyectos.
  *Por qué:* lo pidió la persona, y contando proyectos a un worktree solo se llegaría con el ratón.
- **2026-12-24** · Un proyecto es una sola carpeta. No un grupo de carpetas de varios sitios.
  *Por qué:* agrupar pide más pantallas y ajustes.
- **2026-12-24** · Cada proyecto tiene sus propias pestañas. No una barra común.
  *Por qué:* cada proyecto tendrá sus agentes, y mezclarlos llena la barra.
- **2026-12-24** · El panel lista proyectos, sin sus subcarpetas.
  *Por qué:* las carpetas ya están en el árbol, y verlas en los dos lados confunde.
- **2026-12-26** · Se divide el centro en hasta cuatro zonas con sus pestañas, no una terminal por dentro.
  *Por qué:* así se ve un archivo junto al agente; con más zonas quedan demasiado pequeñas.
- **2026-12-26** · El color de un proyecto pinta solo su icono, y no hay rojo.
  *Por qué:* la app va en blanco y negro, y el rojo se reserva para errores y borrados.
