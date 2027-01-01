---
description: Terminales, procesos, git, papelera, Finder y servidor de Java funcionando en macOS.
---

# Fase 2 · Terminales, procesos y archivos

Deja funcionando en macOS lo que hoy depende de Linux por dentro. En Linux y Windows no cambia nada.

Antes de empezar: si ya hay resultado de GitHub en Mac de la fase 1 y falla, arreglarlo primero.

- [✅] Leer los procesos de macOS desde Rust.
  - Hoy `members()` (`src-tauri/src/pty.rs:637-657`), `state()` (`:497-504`) y el árbol de `folder_use.rs:102-184` leen
    `/proc`, que en macOS no existe.
  - Hacer un módulo para macOS, como los de `src-tauri/src/windows/`, con las funciones del sistema (`proc_listpids`,
    `proc_pidinfo`, `proc_pidpath`, `sysctl`) declaradas con `extern`, sin dependencias nuevas. Debe dar la lista de
    procesos, el padre, la sesión o el grupo, el nombre y la carpeta actual.
  - Hecho cuando tiene tests, solo para macOS, que lanzan un proceso propio y comprueban cada dato.
- [✅] Cerrar terminales en macOS.
  - Usar ese módulo en `members()`, para que `hang_up`, `kill` y `close` (`pty.rs:505-529`) terminen la shell y lo que haya
    abierto. Hoy agotarían la espera y darían `ProcessNotEnded`.
  - `SIGCONT` es 18 en Linux y 19 en macOS, donde 18 suspende (`pty.rs:632`). Repasar las demás señales.
  - Hecho cuando los tests de cierre valen también para macOS, incluidos los que lanzan procesos hijos.
- [✅] Saber en macOS si una terminal está ocupada, con qué programa y en qué carpeta, y quién usa un worktree.
  - Completar `state()` en `pty.rs` y el árbol y los usuarios de `folder_use.rs`. Mismo resultado que en Linux.
  - Hecho cuando sus tests se ejecutan también en macOS.
- [✅] Abrir las shells de macOS como de inicio de sesión.
  - `CommandBuilder::new(shell)` (`pty.rs:263-269`) no pasa `-l`. Añadirlo solo en macOS y solo a las shells que lo admitan.
  - La shell sale de `$SHELL` y, si falta, de la cuenta. `account_shell()` (`:170-222`) es solo de Linux: la estructura
    `passwd` de macOS es distinta. Si tampoco hay, `/bin/zsh`.
  - Hecho cuando hay tests de la elección y de los argumentos en cada sistema.
- [✅] Ejecutar `git` con el `PATH` de la persona en macOS.
  - `changes.rs:13,290` y `worktrees.rs:87-107` lo lanzan con el `PATH` de Nitu, que abierta desde el Dock no incluye
    Homebrew. Usar `programs::user_path()`, como ya hacen `gh` y los agentes, también para lo que `git` lance (hooks,
    git-lfs).
  - Sin las herramientas de Apple, `/usr/bin/git` solo pide instalarlas: tratarlo como «falta git», sin abrir su ventana en
    cada consulta.
  - Hecho cuando en Linux y Windows se ejecuta igual que antes y hay un test con un `PATH` propio.
- [✅] Papelera y «Abrir carpeta contenedora» en macOS.
  - `file_actions.rs:140-154` usa `gio trash`. En macOS, mover a la papelera del sistema con su propia función
    (`NSFileManager trashItemAtURL`), si se puede con lo que Tauri ya trae y sin dependencias nuevas; `/usr/bin/trash` solo
    existe en versiones recientes. Nunca borrar definitivamente si falla.
  - `:159` usa `xdg-open`. En macOS, `open -R`, que enseña el archivo en Finder. Corregir el error que nombra `xdg-open`
    (`:177`).
  - Hecho cuando cada sistema usa lo suyo y los errores no nombran programas de otro.
- [✅] Servidor de Java y descargas en macOS.
  - `java_server.rs:216-224` usa siempre `config_mac`; en Apple Silicon toca `config_mac_arm`. Confirmar los nombres en el
    paquete de JDTLS que fija el proyecto.
  - `marked()` (`:328-351`) busca en `/proc/*/environ` los servidores que quedaron abiertos. Hacerlo en macOS sin arriesgarse
    a cerrar procesos ajenos.
  - `language_packages.rs:42-53` usa `sha256sum`, que puede no estar: en macOS, `shasum -a 256`.
  - `/usr/bin/java` sin Java instalado solo avisa: tratarlo como que falta Java.
  - Hecho cuando hay tests de la carpeta de configuración y de la orden de comprobación por sistema.
- [✅] Comprobar que todo funciona.
  - Las mismas órdenes que en la fase 1 pasan en Linux. En Nitu Beta: abrir y cerrar terminales con procesos dentro, mandar
    un archivo a la papelera, abrir su carpeta y borrar un worktree en uso.
  - Los tests marcados solo para Linux en la fase 1 que ya valgan en macOS están activados.
  - Decir a la persona que hace falta un push para verlo en Mac.
