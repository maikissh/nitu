---
description: "Fase 1 del plan: proyecto de Tauri y Angular en la raíz, sistema de estilos, datos, tema y pantalla de inicio."
---

# Fase 1 · Base y pantalla de inicio

Deja Nitu arrancando desde la raíz con su marca, los dos temas y la pantalla de inicio. El botón «Abrir carpeta» se ve, pero se conecta en la fase siguiente. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **1.1 Proyecto base.** Crear en la raíz la app de Tauri 2 con Angular 22, siguiendo la receta «puesta en marcha» de `schema/arch/recipes.md`.
  - Generarla en una carpeta temporal y traer solo lo necesario: no se pisa ningún archivo del repositorio.
  - Prefijo `nt`; en `angular.json`, componentes con `"style": "none"` y `OnPush`; TypeScript estricto. Router, `ng test` con Vitest y `jsdom`.
  - Tauri: `productName` `Nitu`, identificador `io.github.ilymaiki.nitu`, ventana de 1280 × 800 (mínimo 900 × 500) con la barra del sistema, título «Nitu» y una CSP que solo permita recursos propios (los estilos en línea que inyecta CodeMirror sí).
  - Iconos generados desde `raw/marca/logo-n.svg` con `npm run tauri icon`.
  - `npm run build` ejecuta antes `node scripts/check-styles.mjs`.
  - Añadir `src-tauri/gen/schemas/` a `.gitignore`. Versiones fijadas, con sus ficheros de bloqueo.
  - Hecho cuando `npm run tauri dev` abre la ventana, `npm run tauri build -- --no-bundle` genera el ejecutable, `npx ng test --watch=false` funciona y `git status` no muestra archivos compilados.
- [✅] **1.2 Sistema de estilos.** Crear `src/styles/` con el árbol exacto de `styles.md` y `styles.scss` en su orden.
  - `_variables.scss` con las once secciones, en orden y con las escalas completas de la tabla. Paleta y temas, como en [Colores](tareas.md#colores).
  - Los tokens se generan con un mixin. Tema por atributo o clase en la raíz, con «sistema» siguiendo a `prefers-color-scheme`. `_motion.scss` respeta `prefers-reduced-motion` con un único mixin.
  - Fuentes Geist, JetBrains Mono y Liberation Mono dentro de la app, en `woff2` y con sus licencias al lado. Nada se descarga al usarla.
  - Solo las clases `c-`, `l-` y `g--` que se usen. No se escriben por adelantado.
  - Hecho cuando `check-styles.mjs` dice `OK`, los tokens de los dos temas tienen las mismas funciones y los contrastes de la tabla de colores están calculados y cumplen AA.
- [✅] **1.3 Datos.** `DataStore`, `models.ts` y `data/storage/`, con los comandos de Rust para leer y guardar el JSON.
  - Guardado por sustitución (temporal y renombrar) en la carpeta de datos de la app. Los guardados van en orden, sin pisarse. JSON dañado: se aparta, se avisa y se sigue con los datos iniciales.
  - En esta tarea, solo `version` y `theme`. Cada fase añade lo suyo, siempre validado al cargar.
  - Tests en Angular (validar, valores iniciales, dato desconocido) y en Rust (sustituir, dañado, carpeta que no existe).
  - Hecho cuando un cambio de tema hecho desde un test sobrevive a recargar, y los tests pasan.
- [✅] **1.4 Piezas comunes y pantalla de inicio.** En `shared/`, `button`, `icon` y `theme`; en `features/projects/pages/`, la página de inicio.
  - `icon` pinta los SVG de Lucide copiados al proyecto, solo los usados, con la licencia ISC al lado.
  - El inicio lleva logo, nombre, lema, «Abrir carpeta» y la lista de [atajos](tareas.md#atajos). Los atajos salen de una única lista en el código, que da las teclas según el sistema.
  - `theme` aplica el tema antes de pintar, para que no haya un destello claro.
  - Hecho cuando la pantalla se ve bien en claro y en oscuro, a 1280 × 800 y a 900 × 500, y se maneja con el teclado con el foco visible.
- [✅] **1.5 Reglas y guía.** Con el permiso ya dado por la persona, y solo esto:
  - `schema/arch/frontend.md`: añadir `files` y `search` a las features; dominios `projects`, `files`, `search` y `settings`; almacenamiento «JSON propio desde Rust, en la carpeta de datos de la app».
  - `schema/arch/recipes.md`: quitar «Propuesta, por confirmar» de la receta de Rust, y permitir `invoke` también en `data/storage/`. En la lista de revisión, `DOMINIOS` con los cuatro dominios, y que `ALMACEN` no aplica.
  - `schema/arch/stack.md`: las dependencias de «Versiones» del plan, con la versión instalada.
  - `docs/Linux.md`: cómo arrancar, probar y compilar, y dónde queda el ejecutable. En `docs/Windows.md`, los mismos comandos, avisando de que ahí no se ha probado.
  - Hecho cuando los enlaces funcionan y los comandos de Linux se han ejecutado.
- [✅] **1.6 Comprobar la fase.** Pasar todas las comprobaciones de la regla 5 y arrancar el ejecutable según la regla 6.
  - Mirar el inicio en los dos temas con una captura y anotar la memoria de la app.
  - Hecho cuando todo pasa, sin errores en la consola.
