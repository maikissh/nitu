---
description: "Ficheros de código de errores."
---

# Código

En `src/app/features/errors/`. Datos: [lenguaje](../../data/files/language.md). Rust: [lenguajes y errores](../../rust/lenguajes.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `errors-list` | `nt-errors-list`: la lista; `-rows` las filas, `-keys` el teclado, `-content` el contenido de cada archivo y `-manifest` si el proyecto usa Angular. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `project-errors` | `ProjectErrors`: cuándo se comprueba todo el proyecto y qué se guarda. |
| `server-errors` | `ServerErrors`: errores de lo abierto con los servidores de lenguaje. |
| `server-kinds` | Qué servidor atiende a cada archivo. |
| `language-client` | `LanguageClient`: cliente LSP propio. |
| `language-text` | Posiciones y diagnósticos de LSP, convertidos a errores de Nitu. |
| `java-errors` | `JavaErrors`: `jdtls`, del arranque a sus errores. |
| `java-diagnostics` | El espejo de Java y la colocación de sus errores. |
| `pending-tasks` | `PendingTasks`: esperar a que acaben los arranques y las paradas de servidores. |
| `disk-changes` | Qué archivos han cambiado, para contárselo al servidor. |

## Por parte

| Qué | Código |
| --- | --- |
| Lista | `src/app/features/errors/components/errors-list/` (`nt-errors-list`) |
| Subrayado, cuadro y su botón | `src/app/features/editor/logic/view/panels/editor-problems.ts` |
| Texto que recibe el agente | `src/app/data/terminals/agents/agent-message.ts` |
| Cuándo se comprueba y qué se guarda | `src/app/features/errors/logic/project/project-errors.ts` |
| Llamadas a Rust, repetidos, orden y marcas | `src/app/data/files/language/type-errors.ts` |
| Permiso | `src/app/data/projects/list/error-check.ts`; en Rust, `is_allowed` de `type_errors.rs` |
| Instalar y quitar paquetes | `src-tauri/src/language/language_packages.rs`, `src-tauri/packages/`, `data/settings/languages/language-packages.ts` y `features/settings/logic/language-installs.ts` |
| Buscar las configuraciones y ejecutar `tsc` o el guion de Angular | `src-tauri/src/language/type_errors.rs` |
| Errores de Angular de todo el proyecto | `src-tauri/scripts/angular-errors.mjs`, incluido en el binario |
| Revisar HTML, CSS y SCSS, en el proyecto y en lo abierto | `src-tauri/scripts/web-errors.mjs`, incluido en el binario |
| [Frases de esos errores](../../rust/errores.md#errores-de-html-css-y-scss) | `src/app/texts/web-problems.ts` |
| Saber si un `package.json` usa Angular | `errors-list-manifest.ts`, junto a la lista |
| Errores de lo abierto, y cliente LSP propio, sin librería | `src/app/features/errors/logic/`: `server-errors.ts`, `server-kinds.ts`, `language-client.ts`, `language-text.ts` y `disk-changes.ts` |
| Llamadas del servidor y rutas `file://` | `src/app/data/files/language/language-server.ts` y `data/values/paths/file-uris.ts` |
| Arrancar los servidores y pasarles mensajes | `src-tauri/src/language/language_server.rs` |
| Java: `jdtls`, su espejo y sus datos | `java-errors.ts`, `java-diagnostics.ts` y `src-tauri/src/language/java_server.rs` |
