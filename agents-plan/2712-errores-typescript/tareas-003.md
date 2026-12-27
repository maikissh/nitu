---
description: Enviar un error al agente desde la lista de errores y desde el cuadro que sale en el editor.
---

# Fase 3 · Enviar un error al agente

Deja a un clic pedirle al agente que arregle un error, desde la lista o desde el propio editor.

- [✅] **Texto que recibe el agente.** Una función pura en `src/app/data/terminals/agent-message.ts`, junto a las del editor y
  el diff, que reutiliza su ruta relativa y su bloque de código.
  - Tres partes: `src/app/login.ts:12`, debajo `Error TS2322: ` y el mensaje entero con sus líneas de detalle, y debajo la
    línea de código en un bloque.
  - Si el error ocupa varias líneas, van todas, con `:12-20`. Si no se puede leer la línea, va sin bloque.
  - Se quitan los caracteres de control, también del mensaje: sale de código que puede ser ajeno.
  - Hecho con tests: una línea, varias, mensaje con detalle, sin línea de código, ruta de Windows y caracteres de control.
- [✅] **Desde la lista.** Clic derecho sobre un error (también `Shift + F10` o la tecla de menú) con «Enviar al agente», y
  `Ctrl + L` sobre el elegido, con `shared/context-menu` y `AgentSending.send`.
  - El código sale de lo que hay en el editor si el archivo está abierto, aunque no esté guardado, y si no, del disco.
  - Sobre la fila de un archivo no hay envío: se manda un error cada vez.
- [✅] **Desde el editor.** Un botón «Enviar al agente» en el cuadro del error, que también se alcanza con el teclado. Con
  varios errores en el mismo punto, cada uno tiene el suyo.
  - `Ctrl + L` en el editor sigue mandando lo marcado, sin cambios.
  - Los avisos (no hay agente, está preguntando algo) son los que ya existen.
- [✅] **Comprobar que todo funciona.** Las mismas órdenes que en la fase 1. Y una prueba en Nitu Dev, con tope de memoria y
  avisando antes, con un `claude` de pega: enviar desde la lista con el ratón y con `Ctrl + L`, desde el cuadro del editor,
  con cambios sin guardar y sin ningún agente abierto. El texto se pega y no se manda solo.
