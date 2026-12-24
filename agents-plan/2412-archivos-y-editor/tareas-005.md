---
description: "Fase 5 del plan: ventana de Ajustes, recuperar todo al reabrir y comprobación final de la fase 1 del roadmap."
---

# Fase 5 · Ajustes, recuperación y cierre

Deja completa la fase 1 del roadmap, lista para que la persona la pruebe. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **5.1 Ajustes.** Ventana modal grande en `features/settings/`, como la de la maqueta: apartados a la izquierda y su contenido a la derecha. Se abre con el botón «Ajustes» de la cabecera.
  - **Apariencia:** tema oscuro, claro o sistema. Se aplica y se guarda al elegirlo, también en el editor.
  - **Atajos:** la lista única de atajos, solo para verlos, con los del sistema en que se ejecuta.
  - **Acerca de:** nombre, lema, versión de la app, licencia MIT y «Creado por Nitu».
  - Nada más: ni apartados vacíos ni opciones que no funcionen.
  - Hecho cuando se usa entera con el teclado, el foco vuelve al botón al cerrar, y con «sistema» el tema cambia al cambiar el del escritorio.
- [✅] **5.2 Todo como se dejó.** Al arrancar vuelven el proyecto activo, la subcarpeta elegida, las pestañas de cada proyecto, la activa y los textos sin guardar, con su punto de cambios.
  - Al cerrar la ventana se espera a que termine de escribirse lo pendiente, con un tope de tiempo para no quedarse colgada.
  - Un texto recuperado conserva la huella de su original: si el archivo cambió mientras tanto, al guardar salta el conflicto.
  - Un archivo que ya no existe: sin cambios propios, se cierra su pestaña; con cambios, se queda abierta y `Ctrl + S` lo crea.
  - Un proyecto que no se encuentra conserva sus pestañas y sus textos hasta que la persona lo quite.
  - Solo se lee del disco la pestaña que se ve; las demás, al activarlas.
  - Los textos sin guardar que ya no pertenecen a ninguna pestaña se borran, salvo si el JSON estaba dañado.
  - Hecho cuando se recupera todo tras cerrar bien y tras matar el proceso, perdiendo como mucho lo tecleado en el último segundo.
- [✅] **5.3 Ideas al roadmap.** En «Ideas para más adelante» de `raw/roadmap.md`, añadir una línea: «Más opciones en Ajustes: tamaño de letra del editor, ajuste de línea, reducir animaciones y tamaño de tabulación.»
  - Permiso ya dado, solo para esa línea. No se marca ninguna casilla de la fase 1: eso lo decide la persona después de probar.
  - Hecho cuando el `git diff` del archivo muestra solo esa línea.
- [✅] **5.4 Repaso de estilos.** Revisar `src/styles/` y todos los `.html` con `styles.md` delante, como última barrera de lo que pidió la persona.
  - Buscar bloques repetidos, tokens de bloque que sobran, clases sin uso, valores que no salen de una escala, nombres que dicen el contenido o el color, y estilos que deberían ser un modificador.
  - Se corrige lo que se encuentre y se dice qué era.
  - Hecho cuando `check-styles.mjs` dice `OK`, la revisión a ojo de `recipes.md` está pasada punto por punto y cada pieza existente está en la lista para el catálogo.
- [✅] **5.5 Comprobación final.** Compilar el ejecutable, pasar las comprobaciones de la regla 5 y recorrer con él, según la regla 6, cada casilla de la fase 1 de `raw/roadmap.md`.
  - Recorrido: inicio sin proyectos, abrir una carpeta con git y otra sin él, árbol, editar, guardar, conflicto, las dos búsquedas, Ajustes, los dos temas, cerrar y reabrir.
  - Anotar memoria recién abierta y con varios archivos, frente a los 470–510 MB de la fase 0.
  - Terminar con una lista corta de lo que tiene que probar la persona a mano, y lo que no se ha podido comprobar, incluido Windows.
  - Hecho cuando cada casilla tiene su resultado y lo que falla está descrito.
