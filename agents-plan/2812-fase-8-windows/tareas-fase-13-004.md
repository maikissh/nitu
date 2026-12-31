---
description: Papelera, nombres de archivo, enlaces, raíz de una unidad, editor, cambios de git, issues y worktrees en Windows.
---

# Fase 4 · Archivos, git y worktrees

Deja el árbol, el editor, los cambios, las issues y los worktrees funcionando en Windows. Antes de empezar se leen `wiki/features/files/`, `wiki/features/projects/worktrees.md` y `wiki/rust/` (`archivos.md`, `git-y-github.md`).

- [ ] **Eliminar a la papelera.** En `src-tauri/src/windows/`, con la API del sistema (`SHFileOperationW` con `FOF_ALLOWUNDO`, o `IFileOperation`), en lugar de `TrashUnavailable` (`file_actions.rs:88-91`). Archivos y carpetas, con espacios y tildes, sin ventanas de Windows y sin preguntar, como en Linux. La usan el árbol y el cierre de un Markdown nuevo vacío (`tab-closing.ts:102`).
  - Nunca borra del todo sin decirlo: si algo no cabe en la papelera o está en una unidad sin ella, da un error y no se elimina.
  - Si está en uso o falta permiso, un mensaje claro.
  - Tests con una carpeta temporal: desaparece de su sitio. Comprobar a mano que sale en la papelera y se restaura.

- [ ] **Cambiar solo mayúsculas.** Renombrar `a.ts` a `A.ts` funciona, en archivos y carpetas. Fallan los dos lados: Rust encuentra el propio archivo y dice que ya existe (`file_actions.rs:22-24`), y en Angular `movePaths` lo toma por el mismo sitio (`moved-paths.ts:28`) y `relocate` intenta deshacerlo (`editor-documents.ts:73-84`). Si es otro archivo, se sigue rechazando. La pestaña abierta y el árbol cambian de nombre. Con tests en los dos lados.

- [ ] **Nombres que Windows no admite.** En Windows, al crear, renombrar y duplicar (`create.rs:14-24`, `file_actions.rs:11-21`), rechazar con un mensaje que diga por qué: caracteres `< > : " | ? *` y de control, nombres reservados (`CON`, `PRN`, `AUX`, `NUL`, `COM1`-`COM9`, `LPT1`-`LPT9`, también con extensión) y punto o espacio al final. Cada parte de la ruta. Así `.git.` tampoco esquiva la protección de `.git`, tampoco al mover (`:145-147`); comprobar también `GIT~1`.
  - La carpeta de un worktree sale de la rama cambiando solo `/` por `-` (`worktrees.rs:263`): una rama como `aux` o con `<` no puede dar una carpeta imposible. La ventana enseña la carpeta que se usará de verdad.
  - En Linux no cambia nada. Con tests.

- [ ] **Duplicar y copiar enlaces.** Duplicar una carpeta con enlaces o uniones responde hoy que ha ido bien sin copiarlos (`file_actions.rs:227-232`). Crearlos como enlaces con `windows/links.rs`, y las uniones como uniones, que no piden permiso (hoy `copy_link` las convierte en enlaces simbólicos). La función de crear uniones (`FSCTL_SET_REPARSE_POINT`) la usará también Java en la fase 5.
  - Si alguno no se puede crear, se avisa de cuáles faltan y el resto se copia. Lo mismo en `.worktreeinclude`, que ya tiene ese aviso.
  - Nunca se entra en el enlace ni se copia lo que hay detrás. Con test de una unión.

- [ ] **Mover, guardar y en uso.** Comprobar y arreglar si falla: mover algo a su mismo sitio; mover a otra unidad (mensaje claro); renombrar una carpeta que tiene una terminal dentro o un archivo abierto por otro programa («está en uso», no «no hay permiso»; renombrar da hoy un error genérico, `:26-28`); guardar un archivo oculto (?) (`text_file.rs:168`), y guardar los datos de Nitu si un antivirus los tiene un instante abiertos (`data_file.rs:79-89`, `drafts.rs:90`, `window_size.rs`, `agent_folder.rs:243-259`): reintentar unas pocas veces, en una sola función, y si no, avisar. Con tests de lo que cambie.

- [ ] **Proyecto en la raíz de una unidad.** Con `D:\` como proyecto: copiar la ruta relativa (`file-tree-entry-actions.ts:7`) y la etiqueta al mover (`file-moving.ts:131`) se comen una letra; `parentFolder('D:\\a')` da `D:` en vez de `D:\` (`file-paths.ts:57-59`), y con eso fallan «misma carpeta» y deshacer un movimiento (`file-moving.ts:65`, `:101`; `file-tree-drop.ts:26`); `toMirror` de Java pierde el separador (`java-diagnostics.ts:34`). Arreglarlo en `data/values/paths/` y que los demás usen esas funciones. Con tests.

- [ ] **Vista previa y explorador.** Un `.html` y un `.svg` se ven en una unidad normal, con espacios, tildes, `#` y `%` en la ruta, sin salir de la carpeta del proyecto. Las imágenes del proyecto se ven también en Markdown con formato, con esas mismas rutas. «Abrir en el explorador» abre la carpeta correcta con comas y espacios (`file_actions.rs:107-116`): (?) con comas y sin espacios, `explorer` parte la ruta. Con tests.

- [ ] **Enlaces en Markdown con formato.** El clic enseña la tarjeta, y `Ctrl` + clic o su botón abren una web en el navegador, un apartado (`#…`) y un archivo del proyecto en una pestaña, con rutas relativas (`../`), desde la raíz (`/`), con espacios y con `%20`. Lo de fuera del proyecto no se abre. Vale en un `.md` con finales CRLF y con la raíz de una unidad como proyecto, y los enlaces, las imágenes y los bloques centrados se ven igual (`linked-path.ts`, `centered-blocks.ts`). Arreglar lo que falle, con test.

- [ ] **Editor y portapapeles.** En Nitu Beta: copiar, cortar y pegar en el código y en Markdown con formato, con el teclado y con el menú, también lo que viene del navegador y de Word; ortografía, con sugerencias y sin el subrayado doble de WebView2; `AltGr` y teclas muertas; pestañas: cambiar el nombre, arrastrar, fijar y cerrar con el botón central, sin que salga el desplazamiento automático. Si otro programa tiene ocupado el portapapeles un instante, reintentar unas pocas veces. Arreglar lo que falle, con test.

- [ ] **Cambios de git.** En un repositorio de prueba con `core.autocrlf=true` y archivos CRLF: la lista y el diff solo enseñan las líneas cambiadas, también en archivos nuevos y renombrados ((?) `changes.rs:196-285` compara lo guardado en git con el disco). Editar y guardar conserva los finales de línea. Los cambios que hace un agente se ven solos. «Crear repositorio» en una carpeta sin git funciona. La «I» de ignorados coincide con `git check-ignore`, también con otras mayúsculas. Arreglar lo que falle, con test.

- [ ] **Crear worktrees.** Desde el «+», el menú del proyecto y con rama nueva, existente y remota, en repositorios de prueba con espacios y tildes. Las tarjetas salen una sola vez, con su rama, y añadir como proyecto una carpeta que es worktree abre su tarjeta. `.worktreeinclude` copia lo que debe. Se pasa `-c core.longpaths=true` al crear y al borrar, solo en Windows: con test de una ruta de más de 260 letras.

- [ ] **Borrar worktrees sin perder nada.** Lo primero, un test: con una unión y un enlace a una carpeta de fuera (como los de `node_modules`), borrar el worktree **no borra nada de lo que hay detrás**, tampoco al deshacer una creación fallida (`worktrees.rs:421-428`). Si git entra en la unión, Nitu la quita antes.
  - Se cierran las terminales que están dentro, también las que entraron con `cd`, y sus procesos, con lo hecho en la fase 2.
  - Saber si está en uso renombrando la carpeta (`windows/folders.rs`) puede dejarla con `.nitu-closing` si falla la vuelta, y si ya hay una así da «en uso» para siempre. Buscar otra forma de saberlo (abrirla en exclusiva, por ejemplo) o, si no la hay, reintentar la vuelta y recuperar una que quedó a medias.
  - Si la usa otro programa, se dice que está en uso y no se borra nada. No se dice cuál: es un límite conocido.
  - Si git deja la carpeta a medias, se dice y se puede volver a intentar.

- [ ] **Buscar y abrir proyectos.** Buscar por nombre (con lo que coincide bien resaltado: `file-name-search.ts:142-151` recibe rutas con `\`) y por texto; textos sin guardar al reabrir, sin dos borradores si la unidad está escrita `c:` o `C:` (con test); `Ctrl + número` para pestañas y `Alt + número` para proyectos y worktrees; abrir todo como se dejó.

- [ ] **Issues.** Con `gh`: que salgan los avisos si falta, no hay sesión o falta el permiso `project`, y la lista del tablero de un proyecto. **No se crean, cambian ni cierran issues ni tableros reales:** crear, empezar (también en un worktree) y terminar van a la lista de la fase 6.

- [ ] **Comprobar la fase 4.** Todo lo de «Comprobar» del [plan](tareas-fase-13.md#tareas) pasa en Windows. En Nitu Beta, en una carpeta de prueba: crear, renombrar, mover, duplicar y eliminar archivos y carpetas; editar y guardar; ver un diff y un `.html`, y crear un worktree, trabajar en él con una terminal dentro y borrarlo.
