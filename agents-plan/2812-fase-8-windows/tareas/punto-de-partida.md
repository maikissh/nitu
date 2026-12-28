---
description: Qué falla en Windows antes de empezar la fase 8, con los tres tests de Rust en rojo y los dos avisos del compilador.
---

# Punto de partida

Ejecutado el 28/12/2026 en Windows 11, desde Git Bash, con Node 26.15.1, npm 11.21.3, cargo 1.100.1 y clippy 0.1.100. No se ha arreglado nada.

## Resumen

| Orden | Resultado |
| --- | --- |
| `npm ci` | No ha hecho falta: `node_modules` ya estaba y `npm ls --depth=0` no da errores. No se ha ejecutado. |
| `npm run build` | Pasa. Estilos `OK` y sin avisos. |
| `npx ng test --watch=false` | Pasa: 133 archivos, 833 tests. |
| `cargo test --manifest-path src-tauri/Cargo.toml` | **Falla**: 114 pasan y 3 fallan. Un aviso del compilador. |
| `cargo clippy --manifest-path src-tauri/Cargo.toml` | Pasa con un aviso. |

`ng test` escribe varias veces `Not implemented: HTMLCanvasElement's getContext()`. No hace fallar ningún test.

## Tests que fallan

### `changes::tests::marks_a_missing_final_line_break_and_keeps_crlf`

`src-tauri/src/changes.rs:945`. El diff de `windows.txt` llega sin `\r`:

- recibido: `"@@ -1,2 +1,2 @@\n a\n-b\n+c\n"`
- esperado: `"@@ -1,2 +1,2 @@\n a\r\n-b\r\n+c\r\n"`

Causa probable: el repositorio temporal hereda `core.autocrlf=true` del equipo.

### `file_actions::tests::never_moves_over_what_exists`

`src-tauri/src/file_actions.rs:297`. `move_in(&root, "src/a.ts", "src")` (mover algo a su mismo sitio) no devuelve error en Windows.

### `language_server::tests::runs_the_server_that_goes_with_the_version_of_the_project`

`src-tauri/src/language_server.rs:664`. La ruta es la misma, pero con distinto separador:

- recibido: `...\old\node_modules\typescript\lib`
- esperado: `...\old\node_modules/typescript/lib`

## Avisos del compilador

- `cargo test`: `function error is never used`, en `src-tauri/src/type_errors.rs:889`.
- `cargo clippy`: `collapsible_if`, en `src-tauri/src/preview.rs:50`.
