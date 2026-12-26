# Registro

## [2026-12-26] update | agentes solo por CLI
- El chat sale de las fases. `terminals` y `overview.md`, al día.

## [2026-12-26] update | fase 1 cerrada
- Revisada en la app. `overview.md`: estado de las pruebas y memoria.

## [2026-12-26] update | zoom: del 25 % al 500 %, con aviso del porcentaje
- Sale un momento en el centro al cambiarlo.

## [2026-12-26] update | zoom, carpetas desplegadas y tamaño de la ventana
- Zoom con teclas y, si se activa, con la rueda. Vuelven las carpetas desplegadas y el tamaño de la ventana.

## [2026-12-26] update | letra de la interfaz: Figtree
- Sustituye a Geist. La del código no cambia.

## [2026-12-26] update | files: renombrar en el árbol y eliminar sin preguntar
- Se quitan las ventanas de renombrar y eliminar.

## [2026-12-26] update | editor: Markdown con formato, vista previa de HTML y clic central
- Los `.md` se leen y editan con formato; los `.html` tienen vista previa; el botón central cierra la pestaña.

## [2026-12-26] update | menú de clic derecho compacto
- Filas y letra más pequeñas; si no cabe desde el puntero, se abre hacia arriba o hacia la izquierda.

## [2026-12-26] update | files: crear en el propio árbol
- El nombre del archivo o carpeta nuevos se escribe en una fila del árbol, sin diálogo.

## [2026-12-24] update | files: menú de cada entrada
- Copiar ruta, duplicar, abrir carpeta contenedora, renombrar y eliminar (a la papelera).

## [2026-12-24] update | menú de clic derecho y cierre animado
- Crear pasa al menú de clic derecho del árbol. «Descartar» pasa a «No guardar». `Esc` también anima la salida.

## [2026-12-24] update | files: crear archivos y carpetas
- El panel de archivos crea archivos y carpetas. Deja de ser de solo ver.

## [2026-12-24] update | files: buscar y actualizar
- El panel de archivos tiene una lupa y un botón de actualizar.

## [2026-12-24] update | entrada de los diálogos
- Todos los diálogos entran y salen con la misma animación.

## [2026-12-24] update | ajustes más grande
- La ventana de Ajustes ocupa casi toda la de la app.

## [2026-12-24] update | editor: ajuste de línea
- Las líneas largas pasan a la línea de abajo.

## [2026-12-24] update | botones dentro de sus paneles
- Sin barra de arriba: plegar va en cada panel y Ajustes en el de proyectos.

## [2026-12-24] update | barra del espacio de trabajo
- Sin logo ni nombre: una barra con botones para esconder cada lateral y el engranaje de Ajustes.

## [2026-12-24] update | projects: ordenar
- Los proyectos se pueden mover arrastrando o con `Alt` y las flechas.

## [2026-12-24] update | files y projects: cambios sin commit y plegar
- El árbol marca lo modificado y lo nuevo según `git status`. Cada proyecto se puede plegar.

## [2026-12-24] update | projects: aspecto del panel
- Buscador con lupa, iconos de añadir carpeta y worktrees (ventana vacía) y cada proyecto con su tarjeta de rama.

## [2026-12-24] update | projects: rama y buscador
- El panel deja de tener subcarpetas: muestra la rama de cada proyecto y un buscador. Desaparecen `expanded` y `folder`.

## [2026-12-24] schema | rust 1.94
- `schema/arch/stack.md` pide Rust 1.94: lo exige `tauri-plugin-dialog`.

## [2026-12-24] update | settings, recuperación y repaso de estilos
- Creada `features/settings/index.md`. `projects` y `editor`: recuperación al reabrir, textos huérfanos y pendientes.
- `overview.md`: Ajustes, recorrido de la fase 1 y límite de dos instancias. `design-system.md`: al día con los estilos (mixins, `c-detail-row`, `settings-dialog`, `l-page`, tokens).

## [2026-12-24] update | search: búsquedas por nombre y por texto
- Creada `features/search/index.md`, con su decisión. `projects`, `files` y `editor`: enlaces a las búsquedas.
- `overview.md`: las búsquedas ya funcionan. `design-system.md`: `search-panel`, `dialog--large` y `list-window`.

## [2026-12-24] update | editor: pestañas, guardado y textos sin guardar
- Creada `features/editor/index.md`, con sus decisiones. `projects`: pestañas por proyecto y pregunta al quitar uno. `files`: ya abre.
- `overview.md`: qué hace hoy, datos y fallos de WebKitGTK resueltos. `design-system.md`: `editor-tabs`, colores de sintaxis y estilos de CodeMirror.

## [2026-12-24] update | projects y files: proyectos y árbol
- Creadas `features/projects/index.md` (con la pantalla de inicio, que sale de `overview.md`) y `features/files/index.md`.
- `overview.md`: qué hace hoy, datos guardados y pruebas. `design-system.md`: bloques, layouts, utilidades y piezas nuevas.

## [2026-12-24] update | base y pantalla de inicio
- Creado `design-system.md`. `overview.md`: la app ya existe, qué hace, sus datos y tres decisiones globales.

## [2026-12-24] schema | linux primero
- Se desarrolla primero en Linux y Windows se adapta después de la fase 4 (`CLAUDE.md` y roadmap).
- El stack pasa a `schema/arch/stack.md`, todo decidido.

## [2026-12-24] update | cierre de la fase 0
- Wiki creada con las conclusiones y las decisiones de terminales.
- Borrado `prototype/`; las guías de `docs/` quedan en instalar y clonar.
