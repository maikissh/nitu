---
description: "Ficheros de código de errores."
---

# Código

En `src/app/features/errors/`. Datos: [lenguaje](../../data/files/language.md). Rust: [lenguajes y errores](../../rust/lenguajes.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `errors-list` | `nt-errors-list`: la lista; `-rows` las filas, `-keys` el teclado, `-state` qué se dice cuando no hay filas, `-sending` mandar un error al agente, `-content` el contenido de cada archivo y `detection/` qué lenguajes usa el proyecto. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `project/project-errors` | `ProjectErrors`: cuándo se comprueba todo el proyecto y qué se enseña. |
| `project/check-runner` | `CheckRunner`: una comprobación cada vez, y sus resultados. |
| `project/type-check` | Comprobar TypeScript y la web. |
| `project/disk-signatures` | `DiskSignatures`: qué ha cambiado en el disco, para los servidores. |
| `servers/server-errors` | `ServerErrors`: errores de lo abierto con los servidores de lenguaje. |
| `servers/server-sessions` | `ServerSessions`: arrancar, compartir y parar cada servidor. |
| `servers/held-errors` | Errores de lo cerrado que siguen valiendo. |
| `server-kinds` | Qué servidor atiende a cada archivo. |
| `servers/protocol/language-client` | `LanguageClient`: cliente LSP propio. |
| `servers/protocol/language-text` | Posiciones y diagnósticos de LSP, convertidos a errores de Nitu. |
| `servers/protocol/shown-problems` | Qué subrayados se enseñan cuando hay varios servidores. |
| `java/java-errors` | `JavaErrors`: `jdtls`, del arranque a sus errores. |
| `java/java-memory` | `JavaMemory`: los errores recordados y los datos de proyectos quitados. |
| `java/java-failure` | El texto de cada fallo. |
| `java/session/` | La sesión: su cliente, sus archivos abiertos y si el proyecto ha cargado. |
| `java/diagnostics/` | El espejo de Java y la colocación de sus errores. |
| `timing/pending-tasks` | `PendingTasks`: esperar a que acaben los arranques y las paradas de servidores. |
| `timing/delay` | `Delay`: hacer algo tras una pausa, y solo lo último pedido. |
| `disk-changes` | Qué archivos han cambiado, para contárselo al servidor. |

## Por parte

| Qué | Código |
| --- | --- |
| Lista | `src/app/features/errors/components/errors-list/` (`nt-errors-list`) |
| Subrayado, cuadro y su botón | `src/app/features/editor/logic/view/panels/editor-problems.ts` |
| Texto que recibe el agente | `src/app/data/terminals/agents/agent-message.ts` |
| Cuándo se comprueba y qué se guarda | `src/app/features/errors/logic/project/project-errors.ts` |
| Llamadas a Rust, repetidos, orden y marcas | `src/app/data/files/language/type-errors.ts` |
| Permiso | `src/app/data/projects/list/error-check.ts`; en Rust, `is_allowed` de `language/type_errors/config.rs` |
| Instalar y quitar paquetes | `src-tauri/src/language/language_packages/`, `src-tauri/packages/`, `data/settings/languages/language-packages.ts` y `features/settings/logic/language-installs.ts` |
| Buscar las configuraciones y ejecutar `tsc` o el guion de Angular | `src-tauri/src/language/type_errors/` |
| Errores de Angular de todo el proyecto | `src-tauri/scripts/angular-errors.mjs`, incluido en el binario |
| Revisar HTML, CSS y SCSS, en el proyecto y en lo abierto | `src-tauri/scripts/web-errors.mjs`, incluido en el binario |
| [Frases de esos errores](../../rust/errores.md#errores-de-html-css-y-scss) | `src/app/texts/web-problems.ts` |
| Saber si un `package.json` usa Angular | `detection/errors-list-manifest.ts`, junto a la lista |
| Errores de lo abierto, y cliente LSP propio, sin librería | `src/app/features/errors/logic/`: `servers/` y `project/disk-changes.ts` |
| Llamadas del servidor y rutas `file://` | `src/app/data/files/language/language-server.ts` y `data/values/paths/file-uris.ts` |
| Arrancar los servidores y pasarles mensajes | `src-tauri/src/language/language_server.rs` |
| Java: `jdtls`, su espejo y sus datos | `java/` y `src-tauri/src/language/java_server.rs` |
