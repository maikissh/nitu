---
description: "El panel de proyectos, el color y el icono."
---

# El panel de proyectos, el color y el icono

## Panel de proyectos

De arriba abajo: «Buscar», el título «Proyectos» con [Ajustes](../settings/index.md), «Añadir carpeta» y «+», y la lista.

- El clic derecho en un proyecto (o la tecla de menú) tiene «Ajustes del proyecto», que abre
  [sus ajustes](../settings/notificaciones-y-proyectos.md#proyectos), y «Eliminar», que hace lo mismo que la ✕.
- «Buscar» filtra por el nombre, sin distinguir mayúsculas. No se guarda.
- «+» (nuevo worktree) abre una ventana todavía vacía: dice que no está disponible. Se cierra con la X o `Esc`.
- Cada proyecto es un nombre (el de su carpeta, o el que se elija) con [su icono y su color](#color-e-icono), y debajo una tarjeta.
  La ruta completa sale al pasar el ratón.
- La tarjeta lleva la rama (`dev/dani`, `develop`…) y una casita, que marca la carpeta original del
  repositorio. Sin rama activa, los 7 primeros caracteres del commit; fuera de un repositorio, el nombre de
  la carpeta y sin casita. La rama la lee Rust de `.git/HEAD` (`git_branch`, en `folders.rs`), también en
  worktrees, sin necesitar `git`. Hoy la casita sale también si la carpeta abierta es un worktree.
- La tarjeta lleva el [estado de sus agentes](../terminals/agentes.md#estado-y-avisos); plegada, sale junto al
  nombre.
- Pulsar la tarjeta activa el proyecto y el árbol lo enseña. El activo lleva fondo y `aria-current`.
- `Ctrl + 1…9` (Windows, `Alt`) va al proyecto de esa posición en la lista, esté o no filtrada por «Buscar». También
  con el foco en una terminal, así que esas teclas no llegan al programa. Con un diálogo abierto no actúa.
- Con ese atajo el foco pasa a la pestaña activa del proyecto: terminal, diff o editor de código; no en Markdown con
  formato, imagen ni PDF. Probado en la app el cambio de proyecto con el foco en una terminal y en el editor, el
  paso del foco a una pestaña de archivo y a una de diff, y que `Alt + número` sigue en las pestañas.
- El orden se cambia arrastrando un proyecto por su nombre, o con el foco en él y `Alt + ↑` / `Alt + ↓`.
  Con algo escrito en «Buscar» no se puede.
- Pulsar el nombre pliega o despliega la tarjeta, y se recuerda. Plegado y activo, el fondo va en el nombre.
  La línea de la rama se anima (300 ms; sin animación con
  [«Reducir animaciones»](../settings/apariencia.md#reducir-animaciones)). Plegada, no se llega a ella con `Tab`.
  Probado en la app.
- La ✕ (al pasar el ratón o con el foco) lo quita de la lista. No toca el disco. Si era el activo, pasa al
  siguiente, o al anterior si era el último.
- Antes pregunta, con «Cancelar» (con el foco) o «Quitar». Marcando «Dejar de preguntar» y quitándolo, no vuelve a
  preguntar (`removeProjectUnasked`). Se vuelve a activar en [Ajustes](../settings/notificaciones-y-proyectos.md#proyectos).
- Con [textos sin guardar](../editor/guardado.md#textos-sin-guardar) pregunta siempre: «Cancelar» o «Quitar y
  descartar».
- Si la carpeta ya no existe, sale en gris con «No se encuentra», sin fondo de selección (por contraste). La persona decide si la quita. Una carpeta sin permiso no cuenta como perdida.
- La rama, la casita y si la carpeta existe se releen al volver a la ventana y cuando cambia la lista de
  proyectos. Por eso, tras [crear el repositorio](pantallas.md#carpeta-sin-git) al añadir una carpeta, la tarjeta
  ya sale con su rama.
- Un proyecto que no se encuentra conserva sus pestañas y sus textos sin guardar hasta que se quita.

## Color e icono

Se eligen en [Ajustes](../settings/notificaciones-y-proyectos.md#proyectos) y se ven en el icono del nombre, con la tarjeta plegada o
no. El color pinta solo el icono: ni fondo, ni borde, ni nombre. Sin elegir nada, el icono es el de carpeta, sin
color. La lógica está en `data/projects/list/project-appearance.ts`.
