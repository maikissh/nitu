# Stack

Las tecnologías de Nitu y su estado. Es el único sitio donde se detallan: el resto enlaza aquí.

- **Decidido:** es la base de Nitu.
- **En prueba:** se confirma o se cambia al cerrar la fase 0.

| Tecnología | Versión | Para qué se usa | Estado |
| --- | --- | --- | --- |
| Tauri (`tauri`) | 2.13.1 | App de escritorio en Windows y Linux, con la parte en Rust | Decidido (Tauri 2) |
| `@tauri-apps/cli` | 2.13.1 | Arrancar y compilar la app | Decidido (Tauri 2) |
| `@tauri-apps/api` | 2.13.0 | Llamar a Rust desde la interfaz | Decidido (Tauri 2) |
| Angular (`@angular/core`) | 22.3.4 | Interfaz, con componentes standalone | Decidido (Angular 22) |
| SASS | 1.108.2 (la que trae `@angular/build`) | Estilos | Decidido |
| Vitest | Sin fijar | Tests (`ng test`) | Decidido |
| xterm.js (`@xterm/xterm`) | 6.0.0 | Terminal en la interfaz | En prueba |
| `@xterm/addon-fit` | 0.11.0 | Ajustar la terminal a su espacio | En prueba |
| `@xterm/addon-webgl` | 0.19.0 | Dibujar la terminal con WebGL | En prueba |
| CodeMirror 6 (`codemirror`) | 6.0.2 | Editor de código, con el lenguaje de TypeScript | En prueba |
| `portable-pty` | 0.9.0 | Terminales en Linux y Windows, desde Rust | En prueba |

Requisitos para compilar: Rust 1.92 o posterior (Tauri) y Node `^22.22.3`, `^24.15.0` o `>=26` (Angular).

Las versiones son las consultadas el 23/12/2026. Tauri 3 está en alfa y no se usa.
