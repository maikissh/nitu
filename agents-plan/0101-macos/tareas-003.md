---
description: Atajos con Cmd, teclado de la terminal, menú de macOS, cierre, Dock y textos.
---

# Fase 3 · Teclado, menú y ventana

Deja Nitu comportándose como una app de Mac: atajos, menú, cierre y textos. En Linux y Windows no cambia nada.

Antes de empezar: si ya hay resultado de GitHub en Mac de la fase 2 y falla, arreglarlo primero.

- [✅] Añadir `'macos'` a `System` y revisar todo lo que se bifurca por sistema.
  - `src/app/data/models.ts:41` y `data/values/system/system.ts`. El `userAgent` de un Mac contiene «Macintosh».
  - TypeScript avisa en los `Record<System, …>`, pero no en las comparaciones con `=== 'linux'` o `=== 'windows'`: buscarlas
    todas. Entre ellas, `agent-alerts.ts:19,54` (sonido de un aviso: uno que exista en macOS), `terminal-session.ts:133-212`
    y `:388-476`, `new-tab-menu.ts:153-161`, `app.ts:149-155`, `settings-dialog.ts:93,132` y `title-bar.ts`.
  - En macOS la barra de título es la del sistema y Ajustes no ofrece cambiarla.
  - `bindComposition` (`terminal-session.ts:211`) arregla un fallo de WebKitGTK: no se activa en macOS.
  - Hecho cuando hay tests con un `userAgent` de Mac y los de Linux y Windows siguen igual.
- [✅] Admitir `Cmd` en el sistema de atajos.
  - `shared/shortcuts/shortcuts.ts:68` descarta cualquier tecla con `metaKey`, y `data/settings/shortcuts/shortcut-settings.ts`
    solo conoce `Ctrl`, `Alt` y `Shift` (`:13`). En Linux y Windows se sigue descartando.
  - En macOS, `forbiddenKeys` (`:184-195`) exige `Cmd` o `Ctrl`: solo con `Alt` se escriben símbolos. Como `Alt` cambia la
    letra que llega, comparar por la tecla física cuando vaya con `Cmd`.
  - `RESERVED` (`:33-48`) y `TAKEN_BY_SYSTEM` (`:49-62`) para macOS: las de editar con `Cmd` (C, V, X, Z, A, B, I, E, Intro y
    Retroceso) y las del sistema (`Cmd` + Q, H, M, Tab, Espacio y acento grave, `Cmd + Shift + 3/4/5`, `Cmd + Alt + Esc` y
    `Ctrl` + flechas).
  - `formatShortcut` (`shortcuts.ts:38-44`) enseña en macOS los símbolos ⌘ ⌥ ⌃ ⇧, sin « + ».
  - Hecho cuando se pueden capturar, guardar, comparar y mostrar atajos con `Cmd`, con tests.
- [✅] Poner los atajos por defecto de macOS en `data/values/shortcuts/default-shortcuts.ts`.
  - Los de Linux con `Cmd` en lugar de `Ctrl`. Ir a la pestaña, `Cmd + número`; al proyecto, `Cmd + Alt + número`.
  - Con el foco en una terminal, Nitu se sigue quedando solo los atajos que ya se queda (`KEPT_IN_TERMINAL`).
  - Comprobar que `Cmd + Shift + G` y los demás no chocan con los de CodeMirror y Milkdown, que ya usan `Cmd` en Mac.
  - Hecho cuando ningún atajo por defecto está reservado ni repetido, con un test que lo compruebe en los tres sistemas.
- [✅] Copiar, pegar y borrar en las terminales de macOS (`features/terminals/logic/terminal-clipboard.ts`).
  - `Cmd + C` copia y `Cmd + V` pega. `Ctrl + C` siempre interrumpe, también con texto marcado.
  - `Ctrl + V` llega al agente. Hoy (`:42-47`) se quedaría sin hacer nada. Con solo una imagen en el portapapeles, `Cmd + V`
    le manda al agente la tecla con la que pega imágenes.
  - `Alt` escribe símbolos (`macOptionIsMeta` desactivado). `Alt + Retroceso` borra una palabra y `Cmd + Retroceso`, la línea.
  - Hecho cuando cada caso tiene su test.
- [✅] Cambiar el resto de usos de `ctrlKey` por `Cmd` en macOS.
  - Abrir enlaces: `terminal-session.ts:512-516`, `markdown-editor.ts:100-101,263` y `markdown-editor.html:41`.
  - Cortar y pegar archivos (`file-tree-keys.ts:69-75`), buscar en el editor (`workspace.ts:45-47`) y enviar con Intro
    (`worktree-form.ts:200`, `quick-command-form.ts:64`, `issue-form.ts:103`).
  - Cerrar una pestaña con `Delete` (`editor-tabs.ts:425`): en Mac la tecla de borrar es `Backspace`.
  - Zoom con la rueda (`app.ts:159-165`): con `Cmd`. El pellizco del trackpad llega como rueda con `ctrlKey` y no debe saltar
    un paso por cada evento.
  - Hecho cuando una búsqueda de `ctrlKey` en `src/app/` no deja ninguno sin revisar. Una sola función dice cuál es la tecla.
- [✅] Menú de la app en macOS, desde Rust.
  - Hoy no se define y Tauri pone el suyo: `Cmd + Q` saldría sin guardar y `Cmd + W` escondería la ventana.
  - Menú mínimo: Nitu (Acerca de, Ajustes, ocultar, salir), Edición (deshacer, cortar, copiar, pegar, seleccionar todo) y
    Ventana (minimizar, zoom). Edición hace falta para que `Cmd + C` y `Cmd + V` lleguen a la página.
  - Salir pasa por `tray::request_quit`, como la bandeja, y guarda antes. `Cmd + W` no va en el menú: lo atiende Nitu. Los
    atajos que la persona puede cambiar no se fijan en el menú.
  - En los dos idiomas, y cambia al cambiar de idioma, como la bandeja (`src-tauri/src/tray.rs`).
  - Hecho cuando solo se crea en macOS.
- [✅] Cerrar la ventana y volver a mostrarla en macOS.
  - Cerrar hace lo mismo que en Linux y Windows (`data/storage/app-closing.ts:11-18`).
  - Al pulsar el icono del Dock (`RunEvent::Reopen`, `src-tauri/src/lib.rs:192-198`) la ventana escondida vuelve al frente.
  - Salir desde el Dock o al apagar el Mac también debe guardar; si Tauri no lo permite, anotarlo como límite.
  - Hecho cuando el código está y lo que no se ha podido probar queda apuntado.
- [✅] Textos para macOS en español e inglés, en `src/app/texts/`.
  - Teclas escritas a mano: `es_terminals.ts:2`, `es_settings.ts:136`, `worktree-form.html:77`, `issue-form.html:62`,
    `quick-command-form.html:42,44`, `settings-dialog.html:107`, `file-tree-menu.ts:15,27`, `editor-menu.ts:9-11` y
    `diff-view.ts:101`, con sus equivalentes en inglés.
  - «Mostrar en Finder», «Salir de Nitu» y «barra de menús» en vez de «Abrir carpeta contenedora», «Cerrar Nitu» y
    «bandeja». Para instalar Node y Java, `brew install …` (`general/es_failures.ts:5-12` y su inglés).
  - Hecho cuando están en los dos idiomas y en Linux y Windows no cambia ningún texto.
- [✅] Comprobar que todo funciona.
  - Las mismas órdenes que en la fase 1 pasan en Linux, y la revisión de `schema/arch/recipes.md` no encuentra nada.
  - En Nitu Beta, en Linux: los atajos, cambiar uno en Ajustes, copiar y pegar en una terminal, cerrar a la bandeja y salir.
  - Decir a la persona que hace falta un push para verlo en Mac.
