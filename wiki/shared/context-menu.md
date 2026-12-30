---
description: "El menú del clic derecho."
---

# context-menu

En `src/app/shared/context-menu/`.

`<nt-context-menu [x] [y] [items] [actions] [lead] [leadToCome] (chosen) (closed)>`. Cada `MenuItem` lleva icono y puede ir `separated`, `danger` o `disabled` (las flechas lo saltan), y enseñar su atajo en `shortcut`.

`actions` es opcional: una fila de botones de icono (o de texto corto) sobre la lista, que ocupa las líneas que
necesite. Cada `MenuAction` lleva su nombre en `label`, para el ratón y los lectores de pantalla. Con el teclado, las
flechas a los lados recorren la fila, y arriba y abajo pasan entre la fila y la lista. `Esc` cierra.

`lead` es opcional: entradas encima de todo, separadas por una línea, que pueden llegar con el menú ya abierto. Entonces
su borde de abajo no se mueve y crece hacia arriba. `leadToCome` dice cuántas pueden llegar, para dejarles sitio al
abrirse. Si el foco seguía en la primera entrada, pasa a la nueva primera. Una entrada sin icono deja su hueco.

Si no cabe en la ventana, se limita a su alto y se desplaza por dentro.

`menu-position.ts` coloca el menú y `native-menu.ts` decide dónde se deja el del sistema.
