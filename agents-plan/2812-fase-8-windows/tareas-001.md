---
description: El código de Windows en su carpeta, finales de línea iguales, tests que se ejecutan en Windows y comprobaciones en GitHub.
---

# Fase 1 · Base

Deja el código de Windows ordenado en `src-tauri/src/windows/`, los tests en verde en Windows y GitHub listo para comprobar los dos sistemas. La app hace lo mismo que antes.

- [✅] **Punto de partida.** Ejecutar en Windows `npm ci` (si hace falta), `npm run build`, `npx ng test --watch=false`, `cargo test --manifest-path src-tauri/Cargo.toml` y `cargo clippy --manifest-path src-tauri/Cargo.toml`, y apuntar qué falla, sin arreglar nada. Está hecho cuando la lista de fallos está escrita en `agents-plan/2812-fase-8-windows/tareas/punto-de-partida.md`, con cabecera `description`. Que fallen tests no es un fallo de esta tarea.

- [✅] **Finales de línea.** Crear `.gitattributes` en la raíz con `* text=auto eol=lf` y como binarios las imágenes, iconos y letras que haya en el repositorio (`git ls-files` dice qué extensiones). Pasar a LF los archivos de texto con seguimiento que estén en CRLF en el disco, sin tocar los que no tienen seguimiento ni usar órdenes de git que descarten cambios. Está hecho cuando `git ls-files --eol` no da ningún `w/crlf` y `git diff --stat` no enseña cambios de contenido.
  - De paso baja el tamaño de `web-errors.mjs` dentro del programa: con CRLF son unos 30.100 caracteres y Windows admite 32.767 en una orden (ver la parte 4).

- [✅] **Carpeta `windows/`.** Crear `src-tauri/src/windows/` (`mod.rs`, declarado en `lib.rs` con `#[cfg(windows)]`) y llevar ahí, sin cambiar lo que hacen, las funciones propias de Windows que hoy están repartidas. El código común las llama; el de Linux se queda donde está.
  - Qué mover: `rename_without_replacing` (`file_actions.rs:164`), `in_own_group` y `kill_tree` (`type_errors.rs:472-496`), el `CREATE_NO_WINDOW` de `changes.rs:280`, que es el mismo, `symlink` (`java_server.rs:135`), `hang_up` y `kill` de la terminal (`pty.rs:442-451`) y la parte de `.cmd` de `programs.rs:30-42`.
  - Un archivo por tema, con nombres que dicen para qué sirven (`schema/arch/naming.md`), por ejemplo `moving.rs`, `processes.rs`, `links.rs`, `terminal.rs`. Nada de `utils`.
  - Fuera se quedan las diferencias de una palabra: `java.exe`, `config_win`, `explorer`, `.exe` y `.cmd`.
  - Está hecho cuando compila, los tests dan lo mismo que en el punto de partida y `grep -rn "cfg(windows)\|cfg!(windows)" src-tauri/src` solo enseña llamadas o diferencias de una palabra.

- [✅] **Norma en `schema/arch/recipes.md`** (autorizada). Añadir una receta corta, «Receta: código propio de Windows»: un solo código para los dos sistemas; lo que Windows hace de otra forma, en `src-tauri/src/windows/`, un archivo por tema; el código común llama a la función sin saber en qué sistema está; fuera, solo diferencias de una palabra; con su test, y probado en los dos.

- [ ] **Tests que ya existen.** Arreglar los que fallen en Windows, sin quitar lo que comprueban ni cambiar lo que hacen en Linux. Está hecho cuando `cargo test` y `npx ng test --watch=false` pasan en Windows, sin avisos nuevos del compilador.
  - Se esperan: `changes.rs:933-949` (hereda `autocrlf=true`; el repositorio temporal de los tests de git debe fijar `core.autocrlf=false`), `file_actions.rs:297` (mover algo a su mismo sitio: `MoveFileExW` puede decir que ha ido bien; debe responder que ya existe, como en Linux) y `language_server.rs:664-667` (compara rutas con `/` y con `\`).

- [ ] **Tests que hoy no se ejecutan en Windows.** Que se ejecuten allí los que no dependen del sistema, sin copiarlos: estrechar los `cfg(all(test, unix))` de `github_cli.rs:329`, `issues.rs:939`, `java_server.rs:411` y `language_packages.rs:568` a los tests que usan `/bin/sh`, enlaces o permisos. Añadir para Windows los de `programs.rs` (`find` con `.exe` y `.cmd`, y la orden de un `.cmd` con espacios en la ruta). Los de `pty.rs` son de la parte 2.

- [ ] **Comprobaciones en GitHub.** Crear `.github/workflows/checks.yml`: solo con `push` a `develop`, en `ubuntu-latest` y `windows-latest`, sin que el fallo de uno pare al otro, cancelando la ejecución anterior de la rama y con permisos de solo lectura.
  - Pasos: descargar el código, Node 26 con caché de npm, Rust estable, `npm ci`, `npm run build`, `npx ng test --watch=false` y `cargo test --manifest-path src-tauri/Cargo.toml`. El `build` va antes que Rust, porque Tauri necesita `dist/`.
  - En Linux, los paquetes de Debian y Ubuntu de `raw/so/linux.md`, y los programas que usen los tests de Rust y no vengan (mirar los tests: `gio`, `bash`, `getent`, `git`).
  - Solo acciones oficiales de GitHub (`actions/…`); Rust, con `rustup`, que ya viene en sus máquinas. Mirar en la documentación la versión actual de cada una.
  - Está hecho cuando el archivo es YAML válido y sus órdenes de Windows pasan en este equipo. Que funcione en GitHub se verá cuando la persona pida el push: decirlo.

- [ ] **Roadmap y Python.** En `raw/roadmap.md`, fase 8, añadir sin marcar «Compilar y pasar los tests en Windows y Linux con cada push a `develop`, en GitHub Actions». En `raw/so/windows.md`, añadir Python 3.14 a «Instalar» (`winget install --id Python.Python.3.14 -e`; hace falta para las skills de planes) y a «Comprobar» (`py -3 --version`), diciendo que `python3` puede ser un alias vacío de la Microsoft Store.

- [ ] **Comprobar la parte 1.** Todo lo de «Comprobar» del [plan](tareas.md#tareas) pasa en Windows y `npm run tauri dev`, lanzado desde PowerShell, abre la ventana sin errores en la consola.
