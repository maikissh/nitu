---
description: "Fase 2 del plan: abrir y quitar proyectos, espacio de trabajo con tres bloques y árbol de archivos."
---

# Fase 2 · Proyectos y árbol

Deja la app abriendo carpetas, cambiando entre ellas y mostrando sus archivos. Al pulsar un archivo se marca en el árbol; abrirlo llega en la fase siguiente. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **2.1 Leer carpetas y git desde Rust.** Comandos para listar una carpeta (nombre, ruta, si es carpeta y si git la ignora), saber si existe y saber si está en un repo de git.
  - Lo ignorado se calcula con la biblioteca `ignore`: los `.gitignore` de la raíz del repo hasta la carpeta, `.git/info/exclude` y el ignorado global. `.git` nunca sale.
  - Está en un repo si ella o una carpeta superior tiene `.git`, sea carpeta o archivo. No hace falta tener `git` instalado.
  - Los enlaces simbólicos se muestran y solo se siguen al desplegarlos. Una entrada que no se puede leer no impide ver las demás.
  - Hecho cuando hay tests de Rust con carpetas temporales para: repo, subcarpeta de repo, carpeta normal, `.gitignore` anidado, permiso denegado y carpeta que no existe.
- [✅] **2.2 Datos de proyectos.** Funciones puras en `data/projects/` y sus métodos en `DataStore`: añadir, quitar, activar, desplegar, elegir subcarpeta y ancho de los bloques.
  - La misma carpeta no se añade dos veces: se activa la que hay. Las rutas se comparan ya normalizadas, con casos de Linux y de Windows.
  - Quitar el proyecto activo activa el siguiente, o el anterior si era el último. Sin proyectos se vuelve al inicio.
  - Hecho cuando cada función tiene test del cambio válido, de cada `null` y de que la entrada no cambia.
- [✅] **2.3 Diálogo y abrir carpeta.** En `shared/dialog/`, un diálogo sobre `<dialog>` nativo que usarán todas las preguntas y Ajustes: título, contenido, acciones, `Esc`, foco dentro y foco devuelto al cerrar.
  - «Abrir carpeta» usa el selector del sistema (`tauri-plugin-dialog`), con solo el permiso de abrir.
  - Si no está en un repo, preguntar: «Esta carpeta no es un repositorio de git. ¿Abrirla igualmente?», con «Abrir» y «Cancelar». Solo al añadirla.
  - Hecho cuando funcionan cancelar el selector, un repo, una carpeta sin git y una ya abierta.
- [✅] **2.4 Espacio de trabajo.** Página con la cabecera (logo, nombre y «Ajustes», que se conecta en la fase 5) y los tres bloques.
  - Con proyectos se entra aquí; sin ellos, al inicio. Las rutas de Angular se protegen con guards.
  - Los bloques son un layout `l-` y una tarjeta `c-`. Los laterales empiezan al 22 %, se ajustan arrastrando el borde y también con las flechas del teclado, con un mínimo para que ninguno desaparezca. El ancho se guarda al soltar.
  - El centro muestra los atajos mientras no haya pestañas.
  - Hecho cuando se ajusta bien entre 900 × 500 y pantalla completa, y el ancho se conserva al reabrir.
- [✅] **2.5 Panel de proyectos.** Lista de la izquierda, con lo descrito en [Proyectos](tareas.md#proyectos): desplegar, elegir proyecto o subcarpeta, quitar, «Abrir carpeta» y «No se encuentra».
  - La pregunta al quitar un proyecto con textos sin guardar se conecta en la fase 3.
  - Hecho cuando se usa entero con ratón y con teclado, y lo elegido no se distingue solo por el color.
- [✅] **2.6 Árbol de archivos.** Bloque de la derecha en `features/files/`, con lo descrito en [Árbol](tareas.md#árbol).
  - Accesible como árbol: flechas para moverse, desplegar y plegar, e `Intro` para abrir.
  - Se actualiza al volver a la ventana, sin perder lo desplegado, lo elegido ni la posición. Si llega tarde la respuesta de una carpeta que ya no se mira, se descarta.
  - Una carpeta con miles de entradas, como `node_modules`, se abre sin bloquear la ventana.
  - El error de una carpeta se enseña en su sitio.
  - Hecho cuando se cumple lo anterior, probado con este repositorio y con una carpeta temporal de 5.000 archivos.
- [✅] **2.7 Comprobar la fase.** Pasar las comprobaciones de la regla 5 y probar el ejecutable según la regla 6.
  - Abrir dos proyectos, cambiar entre ellos, elegir subcarpetas, crear un archivo desde fuera y ver que aparece al volver, quitar un proyecto, y reabrir con una carpeta que ya no existe.
  - Hecho cuando todo pasa en los dos temas, sin errores en la consola.
