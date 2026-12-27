---
description: Icono que cambia el árbol por la lista de archivos modificados desde el último commit, con sus líneas y su letra.
---

# Fase 1 · Lista de cambios

Deja hecho el icono y el atajo que cambian el árbol por la lista de cambios. Pulsar una fila abre el archivo en el
editor; en la fase 2 pasará a abrir su diff.

- [✅] **Rust: datos de la lista.** En `src-tauri/src/changes.rs`, un comando nuevo para la lista, sin cambiar lo que
  recibe el árbol. Registrarlo en `lib.rs`.
  - Por archivo: ruta absoluta, ruta anterior si es un renombrado, tipo (`new`, `modified`, `deleted`) y líneas añadidas
    y quitadas, o nada si no es texto.
  - Usa `git status` con `--untracked-files=all` y `git diff --numstat -z` contra `HEAD`. Si el repositorio aún no tiene
    commits, contra el árbol vacío, calculado con `git hash-object -t tree --stdin` (no escrito a mano, por SHA-256).
  - Las opciones comunes (`-C`, `core.fsmonitor=false`, `--no-optional-locks`, sin consola en Windows) salen de un
    ayudante que usan los dos comandos. Los diffs llevan `--no-ext-diff --no-textconv --no-color`, para que la
    configuración de un repositorio no ejecute programas.
  - Solo lo que está dentro de la carpeta del proyecto. Una ruta sale una sola vez: borrada en lo preparado y presente
    en el disco es `modified`; nueva en lo preparado y borrada del disco no sale.
  - Las líneas de los archivos sin seguimiento se cuentan leyéndolos, hasta 1 MiB; los mayores van sin cifras.
  - Distingue «no es un repositorio», «falta git» y «git ha fallado».
  - Hecho si pasan los tests con un repositorio real: modificado, nuevo, carpeta nueva, borrado, renombrado con
    `git mv`, binario, nombre con espacios y tildes, sin commits, subcarpeta de un repositorio y conflicto de merge.
- [✅] **Servicio común de cambios.** En `src/app/features/changes/logic/`, un servicio con lo que hoy tiene `file-tree.ts`:
  releer cada 2 s con la ventana delante, al recuperar el foco, al cambiar de proyecto, al guardar y a mano.
  - El árbol lee de ahí sus letras y se comporta igual que antes (tampoco relee mientras se crea, renombra, arrastra,
    mueve o está abierto el menú).
  - La lista completa solo se pide con la vista de cambios abierta. Para el número del icono bastan los datos ligeros;
    si no se puede saber sin recorrerlo todo, una carpeta nueva cuenta como una hasta que se abre la vista.
  - No se lanza una lectura si la anterior no ha acabado, y se descarta la de un proyecto que ya no está activo.
  - `invoke` va en `src/app/data/files/`. Hecho si los tests del árbol siguen pasando y hay tests nuevos de lo puro.
- [✅] **Lista de cambios.** Componente en `src/app/features/changes/components/`, virtualizado con
  `shared/list-window`.
  - Cada fila: icono del archivo, nombre, carpeta en gris (se recorta antes que el nombre), `+8 −2` y letra M, U o D con
    los colores del árbol; la D, en rojo. Orden por ruta. Un renombrado dice su nombre anterior al pasar el ratón.
  - Teclado: `↑` `↓` `Inicio` `Fin` e `Intro`. Los lectores de pantalla oyen el nombre, el tipo y las líneas.
  - Pulsar una fila abre el archivo; una borrada no hace nada todavía.
  - Mensajes: «No hay cambios desde el último commit», «Esta carpeta no es un repositorio de git», «No se encuentra git» y
    el fallo de git.
  - Al releer conserva la posición y la fila elegida. Estilos en `src/styles/`, con tokens.
- [✅] **Icono y atajo.** En `workspace.html`, junto a «Actualizar», un botón que alterna entre el árbol y los cambios, con el
  número de cambios (`99+` como tope) y `aria-pressed`.
  - El título pasa a «Cambios» y «Actualizar» relee lo que se ve. El árbol no se destruye al esconderse: conserva la
    posición, y escondido no relee carpetas.
  - `Ctrl + Shift + G` en `SHORTCUTS`, «Mostrar los cambios», fuera de `KEPT_IN_TERMINAL`. Si el bloque derecho está
    escondido, lo enseña con los cambios. Sale en Ajustes, como los demás.
  - `Ctrl + F` y el buscador de archivos siguen funcionando con los cambios a la vista.
  - El icono, de la misma familia que los demás, con su licencia en `shared/icon/LICENSE` si hace falta.
  - Al abrir la app se empieza en el árbol. No se guarda nada.
- [✅] **Comprobar que todo funciona.** `npm run build`, `npx ng test --watch=false`, `cargo test` en `src-tauri/`,
  `node scripts/check-styles.mjs` y la lista de revisión de `schema/arch/recipes.md`. Y una prueba en Nitu Dev, con tope de
  memoria y avisando antes: modificar, crear y borrar archivos desde una terminal de Nitu y ver la lista al día en unos
  2 s; un commit la vacía; una carpeta sin git lo dice; en claro y en oscuro.
