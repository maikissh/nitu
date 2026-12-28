---
description: Papelera, nombres de archivo, enlaces, vista previa, cambios de git e issues en Windows.
---

# Fase 3 · Archivos, cambios e issues

Deja el árbol, el editor, la vista previa, los cambios y las issues funcionando en Windows. Antes de empezar se leen `wiki/features/files/index.md`, `changes/index.md` e `issues/index.md`.

- [ ] **Eliminar a la papelera.** En `src-tauri/src/windows/`, con la API del sistema (`SHFileOperationW` con `FOF_ALLOWUNDO`, o `IFileOperation`), en lugar del error de `file_actions.rs:79`. Archivos y carpetas, con espacios y tildes, sin ventanas de Windows y sin preguntar, como en Linux.
  - Nunca borra del todo sin decirlo: si algo no cabe en la papelera o está en una unidad sin ella, da un error y no se elimina.
  - Si está en uso o falta permiso, un mensaje claro.
  - Tests con una carpeta temporal: desaparece de su sitio. Comprobar a mano que sale en la papelera y se restaura.

- [ ] **Cambiar solo mayúsculas.** Renombrar `a.ts` a `A.ts` funciona, en archivos y carpetas. Hoy `file_actions.rs:18-19` encuentra el propio archivo y dice «Ya existe algo con ese nombre». Si es otro archivo, se sigue rechazando. La pestaña abierta y el árbol cambian de nombre. Con test.

- [ ] **Nombres que Windows no admite.** En Windows, al crear, renombrar y duplicar (`create.rs:15`, `file_actions.rs:10`), rechazar con un mensaje que diga por qué: caracteres `< > : " | ? *` y de control, nombres reservados (`CON`, `PRN`, `AUX`, `NUL`, `COM1`-`COM9`, `LPT1`-`LPT9`, también con extensión) y punto o espacio al final. Cada parte de la ruta. Así `.git.` tampoco esquiva la protección de `.git`. En Linux no cambia nada. Con tests.

- [ ] **Duplicar y mover enlaces.** Duplicar una carpeta con enlaces o uniones los crea como enlaces (`file_actions.rs:206-211` hoy responde que ha ido bien sin copiarlos). Las uniones no piden permiso; los enlaces simbólicos, sí. Si alguno no se puede crear, se avisa de que faltan enlaces y cuáles; el resto se copia. Nunca se entra en el enlace ni se copia lo que hay detrás. Con test de una unión.

- [ ] **Mover, guardar y en uso.** Comprobar y arreglar si falla: mover algo a su mismo sitio; mover a otra unidad (mensaje claro); renombrar una carpeta que tiene una terminal dentro o un archivo abierto por otro programa («está en uso», no «no hay permiso»); guardar un archivo oculto (?) (`text_file.rs:164` y `data_file.rs:81` pueden dar acceso denegado), y guardar `data.json` si un antivirus lo tiene un instante abierto: reintentar unas pocas veces y, si no, avisar. Con tests de lo que cambie.

- [ ] **Vista previa y explorador.** La vista previa de un `.html` funciona en una unidad normal, con espacios y tildes, y en carpetas de red y de WSL (`\\servidor\…`, `\\wsl$\…`): hoy `url-paths.ts:2` quita las `/` del principio y da 404. Sigue sin salir de la carpeta del proyecto. «Abrir en el explorador» abre la carpeta correcta con comas y espacios en la ruta. En un proyecto que es la raíz de una unidad (`D:\`), copiar la ruta relativa (`file-tree.ts:478`) y mover (`file-moving.ts:113`) no se comen una letra. Con tests.

- [ ] **Cambios de git.** En un repositorio de prueba con `core.autocrlf=true` y archivos CRLF: la lista y el diff solo enseñan las líneas cambiadas, también en archivos nuevos y renombrados (`changes.rs:183`, `225-250`). Editar y guardar conserva los finales de línea del archivo. Los cambios que hace un agente se ven solos. Arreglar lo que falle, con test.

- [ ] **Resto de archivos y proyectos.** En Nitu Dev: abrir carpetas y una que no es de git, buscar por nombre y texto, textos sin guardar al reabrir (una unidad escrita `c:` o `C:` no debe dar dos borradores: `drafts.rs:49`), tamaño de la ventana al reabrir también si se minimizó maximizada (`window_size.rs:41-47`), y los atajos de Windows (`Ctrl + número` para pestañas, `Alt + número` para proyectos).

- [ ] **Issues.** Con `gh`: que salgan los avisos si falta, no hay sesión o falta el permiso `project`, y la lista del tablero de un proyecto. **No se crean, cambian ni cierran issues ni tableros reales:** crear, empezar y terminar van a la lista de la parte 5.

- [ ] **Comprobar la parte 3.** Todo lo de «Comprobar» del [plan](tareas.md#tareas) pasa en Windows. En Nitu Dev, en una carpeta de prueba: crear, renombrar, mover, duplicar y eliminar archivos y carpetas; editar y guardar; ver un diff, y ver un `.html`.
