---
description: Permiso por proyecto, lista de errores sacada de tsc, y archivos, carpetas y pestañas en rojo.
---

# Fase 1 · Errores del proyecto

Deja hecha la lista con todos los errores de TypeScript del proyecto, y en rojo lo que los tiene. Todavía no hay nada
subrayado en el editor.

- [✅] **Rust: encontrar qué comprobar.** Módulo nuevo en `src-tauri/src/`, registrado en `lib.rs`.
  - Busca `tsconfig.json` en el proyecto y sus subcarpetas, respetando `.gitignore` como `search.rs` y saltando siempre
    `node_modules`. Si uno tiene `references`, se comprueban también los referenciados, sin repetir; si además tiene
    `files: []`, él no se comprueba. Los `tsconfig` admiten comentarios y comas finales.
  - Para cada uno, el TypeScript instalado: `node_modules/typescript` en su carpeta o subiendo hasta la del proyecto, con
    su versión.
  - Node se busca con `programs::find` y `user_path()`, guardando el PATH para no arrancar una shell cada vez.
  - Distingue: sin configuración, sin TypeScript instalado, sin Node y listo. Si solo a una parte le falta TypeScript, se
    comprueba el resto y se dice cuál falta.
  - Este comando solo lee: no ejecuta nada del proyecto, así que puede ir antes del permiso.
  - Hecho si pasan los tests con: raíz, subcarpeta, referencias, configuración ignorada por git, comentarios, sin
    `node_modules` y TypeScript en una carpeta superior.
- [✅] **Rust: lanzar `tsc`.** Un comando que comprueba una configuración y devuelve sus errores.
  - `node <typescript>/bin/tsc --noEmit --incremental false --pretty false -p <config>`, desde la carpeta de la
    configuración. No escribe nada en el proyecto, tampoco `.tsbuildinfo`: comprobarlo también con un proyecto
    `composite` (ver «Dudas pendientes» del plan).
  - Por error: ruta absoluta, línea, columna, código (`TS2322`) y mensaje, con sus líneas de detalle. Los que no tienen
    archivo van a su `tsconfig.json`. Salir con error y sin ninguna línea reconocible es un fallo, no «sin errores».
  - Una configuración detrás de otra, nunca a la vez, para no sumar memoria. Se puede cancelar, y al cancelar, al salir de
    la app y al recargar la página mueren el proceso y sus hijos. En Windows, sin consola.
  - Hecho si pasan los tests de lectura de la salida (mensaje de varias líneas, rutas con espacios, tildes y paréntesis,
    rutas de Windows, error sin archivo) y uno con un proceso que se cancela.
- [✅] **Permiso por proyecto.** Un campo opcional en cada proyecto de `data.json`, siguiendo la receta «una mutación de
  datos»: sin elegir, sí o no.
  - Sin elegir, la lista enseña «Buscar errores en este proyecto», una frase con el motivo (ejecuta el TypeScript de esta
    carpeta) y un botón. Hasta entonces no se ejecuta nada, y el icono no lleva número.
  - En los ajustes de cada proyecto, «Buscar errores». Al apagarlo se cancela lo que esté en marcha y desaparecen los
    errores. Apagado, la lista lo dice y ofrece volver a encenderlo.
  - Un valor desconocido al leer cuenta como sin elegir. Al mover o quitar un proyecto se comporta como su color.
- [✅] **Servicio de errores.** En `src/app/features/errors/logic/`, con las llamadas a Rust en `src/app/data/files/`.
  - Guarda los errores por proyecto y archivo. Los que salen en dos configuraciones cuentan una vez. Lo que hay fuera de
    la carpeta del proyecto no sale.
  - Preparado para que en la fase 2 los de un archivo abierto sustituyan a los de `tsc`: el cálculo final es una función
    pura.
  - Comprueba al abrir o activar el proyecto, al guardar, al volver a la ventana si algo ha cambiado, con «Actualizar» y
    cuando cambia la fecha o el tamaño de los archivos que git da por cambiados, o el conjunto de ellos. Se apoya en la
    lectura de cada 2 s de `project-changes.ts` y en `stat_files`, sin otro temporizador.
  - Espera a que los cambios paren un momento antes de lanzar. Si algo cambia durante una comprobación, se deja acabar y
    se repite una vez. Se descarta la de un proyecto que ya no está activo.
  - Mientras se comprueba siguen a la vista los errores anteriores. Si falla, también, y se dice.
  - Hecho con tests: repetidos, cambio de proyecto a media comprobación, cambios seguidos, permiso apagado y fallo.
- [✅] **Vista en el panel derecho.** `listOpen` pasa de sí o no a tres vistas (árbol, cambios y errores), en un sitio que no
  sea de una sola de ellas. Se comporta igual que antes en todo lo de los cambios.
  - Un icono más junto al de los cambios, con el número de errores (`99+` como tope) y `aria-pressed`. Pulsarlo otra vez
    vuelve al árbol. El título pasa a «Errores» y «Actualizar» relee lo que se ve.
  - `Ctrl + Shift + M` en `SHORTCUTS`, «Mostrar los errores», con las mismas reglas que `Ctrl + Shift + G`: fuera de las
    terminales y de los diálogos, enseña el bloque si está escondido, y sale en Ajustes. Comprobar que ninguna
    combinación de CodeMirror ni de Milkdown se lo queda.
  - La app sigue empezando en el árbol.
- [✅] **Lista de errores.** Componente `nt-errors-list` en `src/app/features/errors/components/`, virtualizado con
  `shared/list-window` y siguiendo `changes-list`.
  - Por archivo: icono, nombre, carpeta en gris y número de errores, y se pliega. Debajo, una fila por error con su
    mensaje y su línea. El mensaje se recorta, y entero sale al pasar el ratón, con su código.
  - Orden por ruta y luego por línea. Pulsar un error, o `Intro`, abre el archivo en su línea y su columna.
  - `↑` `↓` `Inicio` `Fin`, y `←` `→` para plegar. Al actualizarse conserva la posición, la fila elegida y lo plegado.
  - Mensajes: «Comprobando…», «No hay errores de TypeScript», «Este proyecto no tiene configuración de TypeScript», «No hay
    TypeScript instalado en este proyecto» (con «ejecuta `npm install`»), «No se encuentra Node» y el fallo de `tsc`.
  - Estilos en `src/styles/`, con tokens. Los lectores de pantalla oyen el archivo, la línea y el mensaje.
- [✅] **Rojo en el árbol y en las pestañas.**
  - Árbol: nombre en rojo y número de errores. Sus carpetas, en rojo y sin número, también plegadas. El rojo gana al ámbar
    y al verde, y la letra M o U se queda. Un archivo que git ignora también se marca si tiene errores.
  - Pestaña del archivo en rojo, en todas las zonas; la de diff, no. El punto de «sin guardar» se sigue viendo.
  - Los lectores de pantalla oyen «con errores». El rojo se lee bien en claro y en oscuro, también en la fila elegida.
- [✅] **Comprobar que todo funciona.** `npm run build`, `npx ng test --watch=false`, `cargo test` y `cargo clippy` en
  `src-tauri/`, `node scripts/check-styles.mjs` y la lista de revisión de `schema/arch/recipes.md`. Y una prueba en Nitu Dev,
  con tope de memoria y avisando antes: dar el permiso, meter un error desde una terminal de Nitu y verlo en la lista, el
  árbol y la pestaña; arreglarlo y que desaparezca; un proyecto con TypeScript en una subcarpeta; uno sin `npm install`;
  uno con TypeScript 7; que `git status` no enseñe archivos nuevos tras comprobar; y que al salir no quede ningún `tsc` en
  marcha. En claro y en oscuro.
