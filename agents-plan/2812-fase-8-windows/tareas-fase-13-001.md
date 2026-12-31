---
description: Compilar y pasar los tests en Windows sin tocar la carpeta real de la persona, resolver las rutas que se pasan a git y comprobar cada push en GitHub.
---

# Fase 1 · Base y tests

Deja Nitu compilando en Windows con los tests en verde, y GitHub listo para comprobar los dos sistemas.

- [ ] **Aislar los tests del simulador, antes de ejecutar ningún test de Rust.** `src-tauri/tests/agents_simulated.rs:103` y `codex_simulated.rs:35` solo fijan `HOME`, pero `tests/agents/simulator.mjs` usa `homedir()`, que en Windows lee `USERPROFILE`: leerían la carpeta real de la persona.
  - Fijar también `USERPROFILE` (y `APPDATA` y `LOCALAPPDATA` si se usan) en una carpeta temporal.
  - El caso de Muse borra variables por nombre exacto (`cleared()`): en Windows se llaman `Path`, `SystemRoot`…, y sin ellas PowerShell no arranca. Compararlas sin mayúsculas y conservar las que Windows necesita.
  - Está hecho cuando ninguno de esos tests puede leer ni escribir fuera de su carpeta temporal. Que pasen es de las tareas siguientes.

- [ ] **Compilar y ver cómo está.** `npm ci`, `npm run build`, `npx ng test --watch=false`, `cargo test` y `cargo clippy` (con `--manifest-path src-tauri/Cargo.toml`). Arreglar lo que impida compilar: `windows/folders.rs` y `copy_link` no se han compilado nunca. Escribir los tests que fallan y los avisos en `agents-plan/2812-fase-8-windows/tareas-fase-13/estado-inicial.md`, con cabecera `description`. Que fallen tests no es un fallo de esta tarea.

- [ ] **Rutas que se pasan a git.** (?) `worktrees.rs` canonicaliza y pasa `\\?\C:\…` a `git -C` (`:141-146`, `:324-358`, `:437-441`), y esas rutas pueden llegar a la interfaz (`:158-161`, `:329-336`, `:477-494`, `:539-540`) y a `worktree_include.rs`, donde no admiten `/`.
  - Comprobarlo con git real. Si falla, una función en `src-tauri/src/windows/` que quite el prefijo cuando se puede, usada en un solo sitio común, sin cambiar Linux.
  - Aunque git las admita, ninguna ruta `\\?\` debe salir de Rust: Angular no la considera igual a `C:\…` (`file-paths.ts:46-50`).
  - Con tests: crear, listar y borrar un worktree en una carpeta con espacios y tildes, y que ninguna ruta devuelta empiece por `\\?\`. Que valgan también cuando la carpeta temporal viene en forma corta (`RUNNER~1`), como en GitHub.

- [ ] **Tests que fallan.** Arreglar los de `estado-inicial.md`, sin quitar lo que comprueban ni cambiar lo que hacen en Linux. Se esperan:
  - `worktree_include.rs:181-203`: crea un archivo con `"` y un salto de línea, no válido en Windows. En Windows, otros nombres.
  - ZCode y Antigravity (`agents_simulated.rs`): Nitu escribe la orden para `cmd` y el simulador la ejecuta con PowerShell. Mirar en la documentación o el código de cada agente cuál usa y corregir el lado que esté mal. Si no se puede saber, se deja el simulador igual que Nitu y se apunta para la fase 3.
  - Está hecho cuando `cargo test` y `npx ng test --watch=false` pasan.

- [ ] **Tests que hoy no se ejecutan en Windows.** Estrechar los `cfg` de módulo entero a los tests que de verdad usan `/bin/sh`, permisos, `/proc` o enlaces, sin copiar tests: `github_cli.rs:332`, `issues.rs:937`, `java_server.rs:412`, `language_packages.rs:576`, `programs.rs:139`.
  - Con programas de mentira `.cmd` donde hoy son `sh`, los de `gh` e issues se ejecutan también en Windows si se puede hacer cambiando solo ese auxiliar.
  - `environment.rs` se queda en Linux: es del AppImage. Los de `pty.rs`, `closing.rs` y `folder_use.rs` son de la fase 2; los de lenguajes y Java que usan procesos, de la 5.
  - Añadir para Windows los de `programs.rs`: `find` con `.exe` y `.cmd`, y la orden de un `.cmd` con espacios en la ruta y en los argumentos.

- [ ] **Código de Windows en su sitio.** Llevar a `src-tauri/src/windows/`, sin cambiar lo que hace, lo que hoy es más que una diferencia de una palabra: `is_script` de `programs.rs:37-41` (repite `windows/scripts.rs`) y las órdenes de PowerShell y `cmd` de `launch_hooks.rs` y `codex_hooks.rs:10`. Lo que está vacío (`folder_use.rs`, `java_server.rs`, papelera) se hace en su fase. Está hecho cuando compila y los tests dan lo mismo.

- [ ] **Comprobaciones en GitHub.** Crear `.github/workflows/checks.yml`: con cada `push` a `develop`, en `ubuntu-22.04` y `windows-latest`, sin que el fallo de uno pare al otro, cancelando la ejecución anterior de la rama y con permisos de solo lectura.
  - Los mismos pasos, paquetes y versiones de acciones que el trabajo `test` de `release.yml`, más `npm run build`. Si se puede compartir sin complicarlo (un workflow reutilizable), que los dos usen el mismo.
  - Los programas que usen los tests y no vengan en la máquina de Linux se instalan (mirar los tests: `gio`, `getent`, `git`).
  - Está hecho cuando el archivo es YAML válido y sus órdenes de Windows pasan en este equipo. Que funcione en GitHub se verá cuando la persona pida el push: decirlo.

- [ ] **Python en la guía.** En `raw/so/windows.md`, añadir Python 3.14 a «Instalar» (`winget install --id Python.Python.3.14 -e`; hace falta para las skills de planes) y a «Comprobar» (`py -3 --version`), diciendo que `python3` puede ser un alias vacío de la Microsoft Store.

- [ ] **Comprobar la fase 1.** Todo lo de «Comprobar» del [plan](tareas-fase-13.md#tareas) pasa en Windows, y `npm run tauri dev`, lanzado desde PowerShell, abre la ventana sin errores en la consola.
