---
description: "El menú del clic derecho."
---

# context-menu

En `src/app/shared/context-menu/`.

`<nt-context-menu [x] [y] [items] (chosen) (closed)>`. Cada `MenuItem` lleva icono y puede ir `separated`, `danger` o `disabled` (las flechas lo saltan), y enseñar su atajo en `shortcut`

`menu-position.ts` coloca el menú y `native-menu.ts` decide dónde se deja el del sistema.
