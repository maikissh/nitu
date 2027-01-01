---
description: Nitu compilando y pasando los tests en Mac desde GitHub.
---

# Fase 1 · Compilación en Mac

Deja el código listo para compilar y pasar los tests en Mac con cada push a `develop`.

El documento de instalación que se escribía en esta fase se quitó porque el README y la web, ya escritos, explican la instalación y no hace falta repetirla.

- [✅] Hacer que `src-tauri/src/file_actions.rs` compile en macOS.
  - `rename_without_replacing` solo existe para Linux (`renameat2`, `:236-275`) y Windows (`:13-14`), y se usa sin
    condición en `:90`. Añadir la de macOS con `renamex_np` y `RENAME_EXCL`, declarada con `extern` como las demás; si el
    disco no lo admite, `rename_after_checking`, igual que en Linux.
  - Conservar el cambio que solo toca mayúsculas (`:36`, `:209`), porque el disco de Mac no suele distinguirlas.
  - Hecho cuando los tests de ese fichero sirven para los tres sistemas y pasan en Linux.
- [✅] Buscar en `src-tauri/src/` lo demás que impida compilar en macOS y arreglarlo.
  - Repasar cada `cfg(unix)`, `cfg(target_os = "linux")` y `extern "C"`: funciones sin versión para macOS, importaciones sin
    usar y constantes o estructuras con valores de Linux.
  - Si se puede sin instalar dependencias del sistema, `cargo check --target aarch64-apple-darwin`. Si no funciona desde
    Linux, decirlo y seguir: lo dirá GitHub.
  - Lo que compile pero no funcione se deja para la fase 2.
- [✅] Revisar los tests de Rust que dependen de Linux para que en macOS pasen o no se ejecuten.
  - Usan `/proc` o `getent`: `pty.rs:766-770` y `:973-985`, `language_server.rs:616`, `type_errors.rs:1041-1045` y
    `environment.rs:231-232`. Los que la fase 2 haga funcionar en macOS se marcan solo para Linux y se activan allí.
  - Hecho cuando en Linux se ejecutan los mismos tests que antes.
- [✅] Añadir macOS a `.github/workflows/checks.yml`.
  - Una máquina de Apple Silicon y otra de Intel en la matriz, con etiquetas fijas, no `macos-latest`. Comprobar las vigentes
    en la documentación de GitHub. Los mismos pasos que Windows: el de `apt` ya es solo para Linux.
  - Hecho cuando el YAML es válido y los trabajos de Linux y Windows no cambian.
- [✅] Comprobar que todo funciona.
  - `node scripts/check-styles.mjs`, `npm run build`, `npx ng test --watch=false` y
    `cargo test --locked --manifest-path src-tauri/Cargo.toml` pasan en Linux, y Nitu Beta se abre.
  - Para ver Mac hace falta un push a `develop`: decírselo a la persona (ver «Cómo comprobar lo de Mac» en
    [tareas.md](tareas.md)).
