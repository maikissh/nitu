# Stack

Las tecnologías de Nitu y su estado. Es el único sitio donde se detallan: el resto enlaza aquí.

- **Decidido:** es la base de Nitu.

| Tecnología | Versión | Para qué se usa | Estado |
| --- | --- | --- | --- |
| Tauri (`tauri`) | 2.13.1 | App de escritorio en Windows y Linux, con la parte en Rust | Decidido (Tauri 2) |
| `@tauri-apps/cli` | 2.13.1 | Arrancar y compilar la app | Decidido (Tauri 2) |
| `@tauri-apps/api` | 2.13.0 | Llamar a Rust desde la interfaz | Decidido (Tauri 2) |
| Angular (`@angular/core`, `common`, `compiler`, `platform-browser`, `compiler-cli`) | 22.3.4 | Interfaz, con componentes standalone | Decidido (Angular 22) |
| `tauri-build` (Rust) | 2.8.1 | Preparar la compilación de Tauri | Decidido (Tauri 2) |
| `rxjs`, `tslib` | 7.8.2, 2.8.1 | Los necesita Angular | Decidido |
| SASS | 1.108.2 (la que trae `@angular/build`) | Estilos | Decidido |
| `@angular/router` | 22.3.4 | Pantalla de inicio y espacio de trabajo | Decidido |
| `@angular/build`, `@angular/cli` | 22.3.2 | Compilar y `ng test` | Decidido |
| TypeScript (`typescript`) | 6.0.3 (`~6.0`: Angular pide `>=6.0 <6.1`) | Lenguaje de la interfaz | Decidido |
| Vitest (`vitest`) | 5.1.2 | Tests (`ng test`) | Decidido |
| `jsdom` | 31.3.0 | DOM de los tests | Decidido |
| xterm.js (`@xterm/xterm`) | 6.0.0 | Terminal en la interfaz | Decidido |
| `@xterm/addon-fit` | 0.11.0 | Ajustar la terminal a su espacio | Decidido |
| `@xterm/addon-webgl` | 0.19.0 | Dibujar la terminal con WebGL | Decidido |
| `@xterm/addon-web-links` | 0.12.0 | Enlaces en la terminal | Decidido |
| `@xterm/addon-unicode-graphemes` | 0.4.0 | Ancho de los emojis en la terminal | Decidido |
| `tauri-plugin-notification` y `@tauri-apps/plugin-notification` | 2.8.1 | Notificaciones del sistema | Decidido |
| `tauri-plugin-opener` (Rust) | 2.7.3 | Abrir un enlace en el navegador | Decidido |
| CodeMirror 6: `@codemirror/state`, `view`, `language` | 6.7.6, 6.44.5, 6.13.1 | Módulos base del editor | Decidido |
| `@codemirror/commands`, `search` | 6.11.2, 6.7.3 | Teclas del editor y buscar en el archivo | Decidido |
| `@codemirror/lint` | 6.9.8 | Errores subrayados en el editor, con su cuadro | Decidido |
| `typescript-language-server` | 6.1.0 | Servidor de lenguaje para TypeScript 6 y anteriores. No va en la app: se instala desde Ajustes (`src-tauri/packages/typescript/`) | Decidido |
| `@angular/language-server` | 22.3.4 | Errores de las plantillas de Angular en lo abierto. No va en la app: se instala desde Ajustes (`src-tauri/packages/angular/`), con `@angular/language-service` 22.3.4 y TypeScript 6.0.3 | Decidido |
| `@angular/compiler` | 22.3.4 | Revisar el HTML. Se instala desde Ajustes (`src-tauri/packages/html/`); la app usa además el suyo | Decidido |
| `css-tree` | 3.2.1 | Errores y avisos de CSS, también del que sale de SCSS. Se instala desde Ajustes (`src-tauri/packages/css/` y `scss/`) | Decidido |
| `sass` | 1.109.0 | Compilar SCSS si el proyecto no trae el suyo. Se instala desde Ajustes (`src-tauri/packages/scss/`). No la 2.x, que convierte en error cosas antes válidas | Decidido |
| Eclipse JDT Language Server (`jdtls`) | 1.64.0 | Errores de Java, del proyecto y de lo abierto. Se instala desde Ajustes, con SHA-256 fijado. Pide Java 25 o posterior en el equipo | Decidido |
| Lombok | 1.18.48 | Que `jdtls` entienda el código que genera. Va en el mismo paquete que `jdtls` | Decidido |
| `@milkdown/kit` | 7.27.0 | Leer y editar Markdown con formato | Decidido |
| `@lezer/highlight` | 1.2.5 | Colores del código | Decidido |
| `@codemirror/lang-javascript`, `lang-html`, `lang-angular` | 6.2.5, 6.4.12, 0.1.4 | TypeScript, JavaScript y HTML con Angular | Decidido |
| `@codemirror/lang-css`, `lang-sass`, `lang-java` | 6.3.1, 6.0.2, 6.0.3 | CSS, SCSS y Java | Decidido |
| `@codemirror/lang-json`, `lang-markdown`, `lang-xml`, `lang-yaml` | 6.0.2, 6.5.3, 6.1.0, 6.1.4 | JSON, Markdown, XML y YAML | Decidido |
| `tauri-plugin-dialog` y `@tauri-apps/plugin-dialog` | 2.9.0 | Elegir carpeta | Decidido |
| `tauri-plugin-single-instance` (Rust) | 2.5.5 | Una sola instancia de Nitu y de Nitu Beta | Decidido |
| `tauri-plugin-updater` (Rust) | 2.14.1 | Buscar, descargar e instalar versiones nuevas. Angular lo usa con comandos de Nitu | Decidido |
| `arboard` (Rust) | 3.7.0 | Leer el portapapeles del sistema al pulsar «Pegar» en un menú, en Wayland, X11 y Windows. MIT o Apache-2.0 | Decidido |
| `spellbook` (Rust) | 0.4.2 | Revisar la ortografía y sugerir palabras con diccionarios de Hunspell. MPL-2.0 | Decidido |
| `dictionary-es` | 4.0.0 | Diccionario de español de España para la ortografía. Va dentro del ejecutable (`src-tauri/dictionaries/es/`). GPL-3.0, LGPL-3.0 o MPL-1.1 | Decidido |
| `dictionary-en` | 4.0.0 | Diccionario de inglés de EE. UU. para la ortografía. Va dentro del ejecutable (`src-tauri/dictionaries/en/`). MIT y BSD | Decidido |
| `ignore` (Rust) | 0.4.35 | Recorrer el proyecto respetando `.gitignore` | Decidido |
| `serde`, `serde_json` (Rust) | 1.0.230, 1.0.157 | Leer y escribir JSON | Decidido |
| `fontdb` (Rust) | 0.24.0 | Listar las letras de ancho fijo instaladas | Decidido |
| `portable-pty` | 0.9.0 | Terminales en Linux y Windows, desde Rust | Decidido |

Requisitos para compilar: Rust 1.94 o posterior (Tauri) y Node `^22.22.3`, `^24.15.0` o `>=26` (Angular).

Las versiones son las consultadas entre el 23/12/2026 y el 29/12/2026. Tauri 3 está en alfa y no se usa.
