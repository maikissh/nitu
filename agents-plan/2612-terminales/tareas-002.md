---
description: "Fase 2 del plan: procesos de terminal en Rust, pestañas de terminal junto a las de archivos, portapapeles, enlaces, cierre y recuperación."
---

# Fase 2 · Terminales en pestañas

Se abren varias shells dentro de Nitu, siguen vivas al cambiar de pestaña o de proyecto y vuelven a su sitio al reabrir. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **2.1 Procesos en Rust.** Módulo de terminales con `portable-pty`, a partir de `pty.rs` del prototipo: abrir, escribir, cambiar de tamaño, confirmar lo leído y cerrar, para varias a la vez.
  - Conservar del prototipo: salida en bytes, freno cuando la vista no da abasto, comprobar que la carpeta existe y cierre de toda la sesión con sus tiempos.
  - Lo tecleado va en bytes o en texto, no como lista de números, y su cola tiene un límite.
  - Decir si una shell tiene algo en marcha (el grupo de procesos en primer plano no es el suyo) y en qué carpeta está. En Windows, si no se puede saber, se responde «no se sabe».
  - Matar todo en `RunEvent::Exit` y al recargarse la página. No en `CloseRequested`: el cierre se puede cancelar.
  - Tests en Rust: salida, código de salida, resize, freno, cierre de hijos en segundo plano y carpeta que no existe.
- [✅] **2.2 Pestañas que no son archivos.** Cambiar el modelo para que una pestaña sea un archivo o una terminal, según [Datos](tareas.md#datos), y revisar uno a uno los sitios del [contexto](tareas.md#cómo-está-el-código-26122026).
  - El `data.json` actual se lee igual, sin perder pestañas ni textos sin guardar, y sin crear ningún `data.damaged-*`.
  - Una terminal no cuenta como archivo: ni en el árbol, ni al releer del disco, ni para los textos huérfanos. Las pestañas de archivo se comportan como antes.
  - Tests: datos antiguos, mezcla de pestañas, terminal mal formada y archivo activo del árbol con una terminal delante.
  - Hecho cuando pasan los tests que ya había y los nuevos, todavía sin nada visible.
- [✅] **2.3 La terminal en pantalla.** Feature `terminals`: un servicio con las sesiones abiertas y un componente que las enseña. `Ctrl + T` abre una shell en la carpeta del proyecto, también sin pestañas, y el botón «+» hace lo mismo hasta la fase 3.
  - Las terminales viven fuera de los `@if` del centro: cambiar de pestaña o de proyecto no las reinicia ni pierde su texto.
  - Ajuste al hueco, WebGL solo en las que se ven y vuelta al dibujo normal si falla. 10.000 líneas de historial.
  - Letra `numeric` (JetBrains Mono) y colores, con los 16 de la terminal, desde los tokens y en los dos temas. Si faltan funciones de color, receta «un color nuevo». El zoom de la app reajusta filas y columnas.
  - La pestaña lleva icono propio y el nombre de la shell; con varias iguales, un número.
  - Si no se puede abrir, la pestaña dice por qué. Al salir de la shell se cierra su pestaña.
  - `Ctrl + T` entra en la lista de atajos.
- [✅] **2.4 Teclado, portapapeles y enlaces.**
  - Atajos según la [tabla](tareas.md#teclado-con-el-foco-en-una-terminal), con test. Comprobar que el zoom funciona con el foco en la terminal.
  - Copiar y pegar a partir de `terminal-clipboard.ts`: `Ctrl + C`, `Ctrl + V`, `Ctrl + Shift + C` y `V`, el botón central en Linux, e imágenes para los agentes. Pegar varias líneas en una shell no las ejecuta solas.
  - Enlaces con `Ctrl + clic`, solo `http` y `https`, en el navegador predeterminado. Al pasar por encima se dice cómo se abre. También los que marca el propio programa (OSC 8).
  - Emojis y tildes con `addon-unicode-graphemes`. Repetir el fallo apuntado en `overview.md` (un emoji tras `ñ` repite texto) y arreglarlo o dejar dicho en qué casos queda.
- [✅] **2.5 Cerrar.** Preguntas según la [tabla](tareas.md#pestañas): pestaña, proyecto y ventana. Con `shared/dialog/`, diciendo qué hay en marcha, y con «Cancelar» como primera opción y con el foco.
  - Al cerrar la ventana se pregunta antes de guardar y cerrar; si se cancela, todo sigue igual. Si no se sabe si hay algo en marcha, se pregunta.
  - Tras cerrar no quedan procesos.
- [✅] **2.6 Al reabrir.** Las terminales vuelven a su sitio y arrancan al entrar en su pestaña, en la carpeta en la que estaban. Si ya no existe, en la del proyecto.
  - La carpeta se guarda al cerrar y al dejar la pestaña, sin escribir en el disco a cada orden.
  - Tras matar Nitu de golpe, vuelven igual, como mucho con una carpeta anterior.
- [✅] **2.7 Guías y comprobación.** Añadir a `schema/arch/stack.md` las dependencias usadas y el dominio `terminals` a `frontend.md` y `recipes.md`. Regla 6 y, según la 7: tres terminales en dos proyectos, `vim` o `htop`, 100.000 líneas de salida, un `npm start` al cerrar, reabrir y matar el proceso. Anotar la memoria y comprobar que no quedan procesos sueltos.
