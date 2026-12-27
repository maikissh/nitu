---
description: Avisos de gh, elegir o crear el tablero de cada proyecto y lista de issues en el panel derecho.
---

# Fase 1 · Conexión, tablero y lista

Deja a la vista las issues del proyecto, agrupadas y con su descripción. Todavía no se crean, empiezan ni terminan desde
Nitu.

- [✅] **Rust: lanzar `gh`.** Módulo nuevo en `src-tauri/src/`, registrado en `lib.rs`.
  - Busca `gh` con `programs::find` y `user_path()`, guardando el resultado para no arrancar una shell cada vez. Si no lo
    encontró, «Volver a comprobar» busca de nuevo.
  - Lo ejecuta sin bloquear la interfaz, sin entrada, sin preguntas (`GH_PROMPT_DISABLED=1`), en su propio grupo, sin
    consola en Windows y con tiempo límite. Al vencer, mueren él y sus hijos.
  - Los textos de la persona van como argumento propio o por la entrada, nunca dentro de una orden de shell ni pegados a la
    consulta GraphQL: ahí, como variables.
  - La interfaz solo puede pedir operaciones concretas, no argumentos libres para `gh`.
  - Hecho si pasan los tests con un `gh` simulado: respuesta buena, fallo con mensaje, ausente y tiempo vencido.
- [✅] **Rust: estado y repositorio.**
  - Dueño y nombre del remoto `origin`, en HTTPS, SSH y `ssh://`, con y sin `.git`, también en una subcarpeta y en un
    worktree.
  - Estados: sin repositorio de git, sin `origin` en GitHub, sin `gh`, sin sesión, sin permiso `project` y listo. Solo
    cuenta la cuenta activa. Un token puede no declarar sus permisos: entonces se intenta y se interpreta la respuesta.
  - Sin red, sin acceso al repositorio, issues desactivadas y límite de la API agotado son fallos con su mensaje en
    español.
  - Hecho si pasan los tests de lectura de la dirección y de cada estado. Ningún token aparece en mensajes ni registros.
- [✅] **Rust: tableros y lista.**
  - Tableros abiertos del dueño del repositorio, persona u organización, con cuáles están enlazados, si se pueden editar y
    las opciones de su campo `Status`. Paginado.
  - Crear uno con su nombre, privado y enlazado al repositorio. Enlazar uno existente. Si se crea pero no se enlaza, se dice
    y se reintenta solo el enlace.
  - Issues del tablero filtradas por repositorio, en su orden: número, título, descripción, enlace, estado, fecha de cierre,
    etiquetas, asignados y opción de `Status`. Paginado, sin los PR ni los borradores.
  - Hecho si pasan los tests con respuestas guardadas, incluidas dos páginas, un tablero sin `Status` y uno borrado.
- [✅] **Tablero por proyecto.** Campo opcional en `Project`, siguiendo la receta «una mutación de datos» y leído en
  `parseProject`. Los tipos y las llamadas a Rust, en `src/app/data/issues/`; añadir `issues` a los dominios de
  `schema/arch/frontend.md` y `schema/arch/recipes.md` (autorizado).
  - Guarda qué tablero es y los identificadores de las tres columnas, no solo sus nombres, para que renombrarlas no rompa
    nada.
  - Un valor mal formado cuenta como sin tablero, sin dar por dañado el fichero. Al mover o quitar un proyecto se comporta
    como su color.
- [✅] **Servicio de issues.** En `src/app/features/issues/logic/`.
  - Consulta al abrir la vista, al cambiar de proyecto con ella abierta, al volver a la ventana con ella abierta y con
    «Actualizar». Con la vista cerrada o sin tablero no lista issues. Sin temporizador.
  - Descarta la respuesta de un proyecto o tablero que ya no es el activo y no lanza dos iguales a la vez. Mientras carga, o
    si falla, siguen a la vista las anteriores.
  - Agrupar es una función pura: cerrada, a Hecho aunque su columna sea otra; abierta, según su columna; si no es ninguna de
    las tres o no tiene, a Otras. Una abierta en la columna de hecho sale en Hecho. Hecho enseña las 20 más recientes; las
    abiertas, que no tienen fecha de cierre, van primero.
  - Hecho con tests de agrupar, límite, cambio de proyecto a media consulta y fallo.
- [✅] **Vista en el panel derecho.** Componente en `src/app/features/issues/components/`, siguiendo `errors-list`.
  - Cuarta vista en `panel-view.ts` y `workspace`, con icono nuevo, `aria-pressed` y sin número. Título «Issues».
    «Actualizar» relee lo que se ve.
  - `Ctrl + Shift + U` en `SHORTCUTS`, «Mostrar las issues», con las reglas de las otras dos vistas. Probarlo en la app con
    IBus; si no llega, parar y preguntar.
  - Un mensaje por cada estado, con cómo arreglarlo. Sin sesión o permiso, un botón abre una terminal de Nitu con
    `gh auth login` o `gh auth refresh -s project` escrito y sin pulsar Intro. Sin `gh`, enlace a `https://cli.github.com`.
    Y «Volver a comprobar».
  - Arriba, el repositorio y el tablero. Debajo, los grupos con su número; «Hecho», plegado; los vacíos «Por hacer» y
    «Haciendo» se ven, «Otras» solo si tiene. Cada fila, número y título; en Otras, también su columna.
  - Pulsar una fila, o `Intro`, la despliega: descripción como texto con sus saltos de línea, o «Sin descripción»,
    asignados y «Ver en GitHub», que se abre con `openWebLink`. Nunca se interpreta como HTML.
  - Teclado como en los errores, con posición y desplegadas conservadas al actualizar. Se lee bien con el panel a 176 px.
- [✅] **Elegir y crear el tablero.** Una ventana única, abierta desde la vista vacía y desde Ajustes.
  - Lista de tableros, enlazados primero. Al elegir uno sin enlazar se avisa de que se enlazará. Los que no se pueden editar
    salen desactivados, con el motivo.
  - Con `Todo`, `In Progress` y `Done` no pregunta nada. Si no, tres selectores con sus columnas, sin repetir ninguna. Si el
    tablero no tiene `Status` o tiene menos de tres opciones, se explica y no se puede elegir.
  - «Crear uno nuevo»: el nombre, con el del repositorio ya escrito.
  - Si el tablero o una columna guardada ya no existe, la vista lo dice y ofrece elegir otra vez.
- [✅] **Ajustes.** En la tarjeta de cada proyecto, su tablero, con «Elegir» o «Cambiar» y «Quitar». Desaparece el hueco
  «Tablero de issues» y se actualiza su test. Elegir y quitar siguen el borrador de Ajustes: se guardan con Aplicar o
  Aceptar. Crear y enlazar en GitHub ocurre al confirmarlo en su ventana, y se dice. Quitar no borra nada en GitHub.
- [✅] **Comprobar que todo funciona.** `npm run build`, `npx ng test --watch=false`, `cargo test` y `cargo clippy` en
  `src-tauri/`, `node scripts/check-styles.mjs` y la lista de revisión de `schema/arch/recipes.md`. Y una prueba en Nitu Dev,
  con tope de memoria y avisando antes: un proyecto sin git, uno sin tablero, elegir uno, cambiarlo y quitarlo en Ajustes,
  reabrir y que siga, ver y desplegar issues, y el atajo. Los avisos de `gh`, con uno simulado, sin cerrar la sesión de la
  persona. Crear y enlazar un tablero real, solo con su permiso. En claro y en oscuro.
