---
description: "Fase 6 del plan: enviar líneas del editor al agente, repaso de estilos y comprobación final de la fase 2 del roadmap."
---

# Fase 6 · Enviar al agente y cierre

Se manda código al agente sin copiar y pegar, y la fase 2 del roadmap queda lista para que la persona la pruebe. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **6.1 Qué se envía.** Funciones puras con test: la ruta desde la carpeta del proyecto, con `/` en los dos sistemas, y sus líneas (`src/app/login.ts:12-20`, o `:12` si es una); debajo, el texto en un bloque de código.
  - Sin selección, la línea del cursor. Si la selección acaba al principio de una línea, esa no cuenta.
  - El bloque aguanta un texto que ya lleve comillas de código, y el texto no puede colar órdenes de terminal: se quitan los caracteres de control salvo saltos y tabuladores.
- [✅] **6.2 Enviarlo.** `Ctrl + Shift + E` y clic derecho, «Enviar al agente», en el editor de código. En Markdown con formato y en la vista previa no está.
  - Va al último agente usado en el proyecto: el último en el que se ha escrito o cuya pestaña se ha mirado. Si no quedan, se avisa de que no hay ninguno abierto. Una pestaña que ya es shell no cuenta.
  - Se pega como un pegado normal, así que varias líneas no se mandan solas, y nunca se pulsa `Intro`. Su pestaña pasa a verse, en su zona, con el foco.
  - Si el agente aún no ha arrancado en esta sesión, arranca y se pega cuando esté listo, con un tiempo límite y un aviso si no llega.
  - Con una pregunta o un permiso abiertos, se avisa y no se pega: podría responderla.
  - El atajo entra en la lista. Comprobar que no lo usa el editor ni WebKitGTK.
  - Hecho cuando funciona con Claude y con OpenCode, con una línea y con un bloque.
- [✅] **6.3 Repaso de estilos.** Revisar lo nuevo de `src/styles/` y los `.html` con `styles.md` delante: bloques repetidos, tokens que sobran, clases sin uso, valores fuera de escala y nombres que dicen el contenido o el color. Se corrige y se dice qué era.
- [✅] **6.4 Reglas al día.** Comprobar que `stack.md`, `frontend.md`, `recipes.md` y `docs/` recogen todas las dependencias, el dominio nuevo y las órdenes, y que ningún permiso de `src-tauri/capabilities/` sobra.
- [✅] **6.5 Comprobación final.** Compilar Nitu Dev como ejecutable, pasar la regla 6 y recorrer con él, según las reglas 7 y 8, cada casilla de la fase 2 de `raw/roadmap.md`.
  - Repetir por encima la fase 1: abrir, editar, guardar, conflicto, búsquedas y Ajustes.
  - Medir la memoria recién abierta, con tres terminales y con un agente, y comparar con `overview.md`.
  - Terminar con una lista corta de lo que tiene que probar la persona en su sesión: teclas muertas y emojis con su teclado, pegar una imagen, `Ctrl + clic`, el sonido, la notificación, arrastrar en Wayland y las dos apps a la vez.
  - Decir qué no se ha podido comprobar, incluido Windows, y recordar que `npm run install:local` lleva todo esto a la Nitu de diario cuando la persona quiera.
  - Hecho cuando cada casilla tiene su resultado y lo que falla está descrito. No se marca ninguna: lo hace la persona.
