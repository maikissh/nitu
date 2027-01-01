---
description: "El panel de proyectos, el color y el icono."
---

# El panel de proyectos, el color y el icono

## Panel de proyectos

De arriba abajo: «Buscar», el título «Proyectos» con [Ajustes](../settings/index.md), «Añadir carpeta» y «+», y la lista.

- El clic derecho en un proyecto (o la tecla de menú) tiene [«Nuevo worktree»](worktrees.md#crear), «Ajustes del
  proyecto», que abre [sus ajustes](../settings/notificaciones-y-proyectos.md#proyectos), y «Eliminar», que hace lo
  mismo que la ✕.
- «Buscar» filtra por el nombre del proyecto, no por la rama, sin distinguir mayúsculas. No se guarda.
- «+» (nuevo worktree) abre la ventana para [crearlo](worktrees.md#crear).
- Cada proyecto es un nombre (el de su carpeta, o el que se elija) con [su icono y su color](#color-e-icono), y debajo
  sus [tarjetas](#tarjetas). La ruta del proyecto sale al pasar el ratón por el nombre.
- El orden se cambia arrastrando un proyecto por su nombre, o con el foco en él y `Alt + ↑` / `Alt + ↓`. Se mueve
  entero, con sus worktrees. Con algo escrito en «Buscar» no se puede.
- Pulsar el nombre pliega o despliega sus tarjetas, y se recuerda. Se animan (300 ms; sin animación con
  [«Reducir animaciones»](../settings/apariencia.md#reducir-animaciones)). Plegadas, no se llega a ellas con `Tab`.

## Tarjetas

Una por worktree de Git: primero la carpeta del proyecto y después las demás, en el orden que da Git. Salen todos,
también los creados fuera de Nitu. Sin más worktrees, sin Git o fuera de un repositorio, hay una sola.

- Con más de una, las tarjetas cuelgan del proyecto con las líneas de un árbol: son ramas de su repositorio, no otros
  proyectos.
- Cada tarjeta lleva su rama (`dev/dani`, `develop`…) o, sin rama activa, los 7 primeros caracteres del commit; fuera
  de un repositorio, el nombre de la carpeta.
- La casita marca la carpeta original del repositorio. Un worktree añadido como proyecto suelto no la lleva.
- Si el proyecto es una subcarpeta del repositorio, cada tarjeta abre esa misma subcarpeta, o la raíz del worktree si
  en él no existe.
- Pulsar una tarjeta la abre, si no lo estaba, y la deja activa. El árbol, los cambios, las búsquedas, las terminales
  y los comandos rápidos pasan a ser los de su carpeta.
- Cada una tiene sus [pestañas y zonas](espacio-de-trabajo.md#zonas) y comparte los
  [ajustes del proyecto](datos.md#worktrees).
- Las de un worktree tienen en el menú y en una papelera [«Borrar worktree»](worktrees.md#borrar).
- La activa lleva fondo y `aria-current`. Plegado el proyecto, el fondo va en el nombre.
- Cada una lleva el [estado de sus agentes](../terminals/agentes.md#estado-y-avisos). Plegado, junto al nombre sale el
  más urgente de todas.
- A los lectores de pantalla se les dice el proyecto, «rama» y, en la de la casita, «carpeta original».
- `Ctrl + 1…9` (Windows, `Alt`; macOS, `⌥⌘`) va a la tarjeta de esa posición contando de arriba abajo, también las de proyectos
  plegados o que «Buscar» oculta. También con el foco en una terminal, así que esas teclas no llegan al programa. Con
  un diálogo abierto no actúa.
- Con ese atajo el foco pasa a la pestaña activa: terminal, diff o editor de código; no en Markdown con formato,
  imagen ni PDF.

## Actualizar

`ProjectWorktrees` (`logic/worktrees/project-worktrees.ts`) lee los worktrees, las ramas y si las carpetas existen: cada 2
segundos con la ventana enfocada, al volver a ella y cuando cambia la lista de proyectos. No lanza la lectura de un
proyecto si la anterior no ha acabado. Los worktrees se leen [con Git](../../rust/git-y-github.md#worktrees) y no se
guardan.

- Un worktree creado fuera de Nitu sale solo. Si el proyecto de un worktree suelto está en la lista, ese worktree pasa
  a ser [tarjeta suya](datos.md#worktrees).
- Si Git falla en una lectura, se conserva la última lista y no se une ni se quita nada.
- Un worktree abierto se quita, con sus pestañas, si Git lo marca como desaparecido y no está bloqueado, o si no lo
  lista y además su carpeta no existe. Si era el activo, se pasa a la carpeta del proyecto.
- No se quita con [textos sin guardar](../editor/guardado.md#textos-sin-guardar), ni si no se han podido leer los
  borradores, ni si Git no devuelve ninguna lista.
- Lo que no se quita y ya no está sale en gris, con el nombre de la carpeta y «No se encuentra». También un worktree
  bloqueado cuya carpeta falta; si no estaba abierto, no se puede pulsar.
- Uno sin abrir que ya no está y no está bloqueado deja de salir.

## Quitar un proyecto

La ✕ (al pasar el ratón o con el foco) lo quita de la lista con todos sus worktrees. No toca el disco.

- El clic derecho en el proyecto tiene «Eliminar», que hace lo mismo.
- Si el activo era suyo, pasa al proyecto siguiente, o al anterior si era el último.
- Antes pregunta, con «Cancelar» (con el foco) o «Quitar». Marcando «Dejar de preguntar» y quitándolo, no vuelve a
  preguntar (`removeProjectUnasked`). Se vuelve a activar en [Ajustes](../settings/notificaciones-y-proyectos.md#proyectos).
- Con textos sin guardar en el proyecto o en alguno de sus worktrees pregunta siempre, sin decir cuántos: «Cancelar»
  o «Quitar y descartar».
- Un proyecto cuya carpeta ya no existe sale en gris con «No se encuentra», sin fondo de selección (por contraste), y
  conserva sus pestañas y sus textos sin guardar. La persona decide si lo quita. Una carpeta sin permiso no cuenta
  como perdida.

## Color e icono

Se eligen en [Ajustes](../settings/notificaciones-y-proyectos.md#proyectos) y se ven en el icono del nombre, con la tarjeta plegada o
no. El color pinta solo el icono: ni fondo, ni borde, ni nombre. Sin elegir nada, el icono es el de carpeta, sin
color. La lógica está en `data/projects/list/project-appearance.ts`.
