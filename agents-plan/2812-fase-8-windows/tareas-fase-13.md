---
description: Que Nitu vaya en Windows igual que en Linux, con lo hecho en las fases 1 a 12, en seis fases que parten del plan de Windows de diciembre.
sources:
  - resource: tareas.md
  - resource: tareas/punto-de-partida.md
---

# Fase 13 · Windows

Que todo lo que Nitu hace en Linux (fases 1 a 12 del [roadmap](../../raw/roadmap.md)) funcione igual en Windows, con un solo código para los dos sistemas.

## Intención

La de [tareas.md](tareas.md#intención): usar Nitu a diario en Windows, con un solo proyecto limpio, y enterarse si un cambio rompe el otro sistema.

Aquel plan se paró tras cuatro tareas, porque la persona decidió completar antes la app en Linux. Desde entonces han entrado quince agentes con sus avisos, worktrees, actualizaciones, instaladores, ortografía, portapapeles en Rust y atajos configurables. Este plan lo sustituye a partir de ahí: recoge lo que sigue pendiente, quita lo que ya está y añade lo nuevo.

La regla para cualquier duda, en palabras de la persona: **«Nitu debe ir igual que en Linux, pero en Windows»**.

## Contexto

Sale de leer el código el 31/12/2026, en Linux. **Nada se ha ejecutado en Windows** desde el 28/12/2026. Lo marcado con (?) es una sospecha: se comprueba antes de arreglarla y, si no se confirma, no se toca y se dice. Los números de línea son orientativos.

### Qué hay hecho

- Las cuatro primeras tareas de [tareas-001.md](tareas-001.md): punto de partida, `.gitattributes`, carpeta `src-tauri/src/windows/` y norma en `schema/arch/recipes.md`. **No se repiten.** Las demás tareas de `tareas-001.md` a `tareas-005.md` no se aplican desde allí: lo que vale está aquí.
- Los tres tests que fallaban en [punto-de-partida.md](tareas/punto-de-partida.md) ya tienen arreglo en el código (`changes.rs:641`, `windows/moving.rs:17`, `language_server.rs:675`), sin confirmar en Windows.
- Ningún proceso que lanza Nitu abre una ventana negra, según el código: todos pasan por `in_own_group`, también los servidores y Java (`language_server.rs:139`). Falta verlo en la app instalada.
- Los atajos de fábrica ya distinguen Windows. Los programas `.cmd` ya se lanzan con `cmd` (`windows/scripts.rs`).
- `windows/folders.rs` y `copy_link` no se han compilado nunca. Los tests de Rust han pasado de unos 117 ejecutados en Windows a 339 en total.

### Antes de empezar

- En Markdown con formato ya se ven las imágenes y se abren los enlaces en Linux (31/12/2026). En Windows se comprueban en la fase 4 y se arregla lo que falle.

### El equipo

El de [tareas.md](tareas.md#el-equipo), con Windows 11. Lo que importa: PowerShell 7 no estaba instalado, el Modo de desarrollador y las rutas largas están desactivados, `core.autocrlf=true`, y `python3` es un alias vacío (se usa `py -3`). El repositorio ya es público. **Nitu se prueba abierta desde PowerShell o el menú Inicio, no desde Git Bash**, que trae programas que Windows no tiene.

### Lo más dudoso

- `fs::canonicalize` da en Windows rutas `\\?\C:\…`, y `worktrees.rs` se las pasa a `git -C`. (?) Si git no las admite, no funciona ningún worktree. Se mira en la fase 1.
- Claude pregunta por OSC 7501 pero en Windows no le llegan sus estados a Nitu. OpenCode depende entero de ese canal.
- No se sabe con qué consola ejecuta sus hooks cada agente en Windows.

## Tareas

Seis fases, en orden. Cada una deja la app compilando, con sus tests en verde y usable.

1. [Base y tests](tareas-fase-13-001.md): compilar y pasar los tests en Windows, sin tocar la carpeta real de la persona, y comprobar cada push en GitHub.
2. [Terminales y procesos](tareas-fase-13-002.md): shell, carpeta, cierre con hijos, emojis, teclas, avisos y bandeja.
3. [Agentes](tareas-fase-13-003.md): Claude y OpenCode de principio a fin, y los otros trece con el simulador.
4. [Archivos, git y worktrees](tareas-fase-13-004.md): papelera, nombres, enlaces, raíz de una unidad, cambios, issues y worktrees.
5. [Errores y lenguajes](tareas-fase-13-005.md): instalar, actualizar y quitar lenguajes, y Java sin permisos especiales.
6. [Instalador, actualizaciones y repaso](tareas-fase-13-006.md): Nitu de diario, actualización de prueba, atajos, guía y pruebas de la persona.

Para todas:

- Se aplica **en el equipo con Windows de la persona**. El código de Linux no cambia de comportamiento; allí no se puede ejecutar y se dice. Lo comprueba GitHub cuando la persona pida el push.
- Lo que Windows hace de otra forma va en `src-tauri/src/windows/`, un archivo por tema, según la receta «código propio de Windows». Las funciones del sistema se declaran con `unsafe extern "system"`, como en `windows/moving.rs`.
- Sin dependencias nuevas, ni de Rust ni de npm. Sin commits ni push: los pide la persona.
- Todo texto nuevo va en `src/app/texts/es/` y `en/`. Un error de Rust es un código de `failure.rs`, nunca una frase.
- Los procesos arrancados para probar se cierran por su PID. Nunca se cierran por nombre `node`, `claude`, `opencode` ni `java`: pueden ser de la persona.
- Las pruebas usan carpetas y repositorios de prueba, no los proyectos de la persona. Lo que no se pueda ver o probar se apunta para la lista de la fase 6.
- «Comprobar» es, por este orden: `npm run build`, `npx ng test --watch=false`, `node scripts/check-styles.mjs`, `cargo test --manifest-path src-tauri/Cargo.toml`, `cargo clippy --manifest-path src-tauri/Cargo.toml` y la lista de revisión de `schema/arch/recipes.md`, en Git Bash.

## Decisiones

Siguen valiendo las de [tareas.md](tareas.md#decisiones), salvo lo que dice «Discrepancias». Nuevas o precisadas el 31/12/2026:

- **GitHub compila y pasa los tests en Windows y Linux con cada push a `develop`.** *Por qué:* un fallo en el otro sistema se ve enseguida, y en un repositorio público es gratis. `release.yml` solo los pasa al publicar.
- **`npm run install:local` usa el instalador NSIS en Windows; con Nitu abierta, cambia solo `nitu.exe`.** *Por qué:* el instalador ya pone el menú Inicio, el icono y la desinstalación, y así se prueba; pero en silencio cerraría Nitu con sus terminales. *Candidata a ADR* (`general/adr.md`).
- **Una pestaña toma el nombre y el logo del agente escrito a mano en la shell, también en Windows.**
- **Sin estado por OSC 7501, Claude y OpenCode se dan por listos** cuando aceptan pegado y su pantalla está quieta. *Por qué:* de «Enviar al agente» dependen también las issues y los worktrees. *Candidata a ADR* (`terminals/adr.md`).
- **Se prueban de verdad Claude y OpenCode.** Si falta la CLI de OpenCode, la instala el agente: la persona ha dado permiso. Los otros trece, solo con el simulador, y se apuntan como sin probar.
- **Clic izquierdo en la bandeja de Windows: abre Nitu.** El derecho, el menú. *Por qué:* es lo habitual en Windows.
- **Nitu pasa `core.longpaths=true` a git al crear y borrar worktrees**, orden a orden, sin tocar la configuración de nadie. *Candidata a ADR* (`projects/adr.md`).
- **En Windows se reservan las combinaciones que se queda el sistema**, como `Alt + F4` y `Alt + Espacio`.
- **La actualización completa se prueba en local**, con dos instaladores de prueba y una clave de prueba. Con versiones publicadas, en la fase 15.
- **Los discos de red y WSL quedan fuera**, como límite conocido. *Candidata a ADR* (`general/adr.md`).
- **La fase 13 no se marca en el roadmap** hasta que la persona la pruebe.

## Documentación

Al acabar cada fase se actualizan sus páginas, los `index.md` si cambia una `description` y `wiki/log.md`. «Sin probar en Windows» se quita solo de lo probado de verdad, diciendo cómo.

**Fase 1**
- `raw/roadmap.md` (autorizado): en la fase 13, una línea sin marcar: «Compilar y pasar los tests en Windows y Linux con cada push a `develop`, en GitHub Actions».
- `raw/so/windows.md`: Python.
- `wiki/general/apps-y-plataformas.md`: qué comprueba GitHub y cuándo.
- `wiki/rust/windows.md` y `wiki/rust/git-y-github.md`: rutas que se pasan a git.

**Fase 2**
- `wiki/features/terminals/`: `abrir.md`, `carpetas.md`, `pantalla.md`, `codigo.md`, `pruebas.md`.
- `wiki/rust/terminales.md`, `windows.md` y `app.md` (bandeja); `wiki/general/avisos.md` (emojis).
- ADR en `terminals/adr.md`:
  - **2026-12-31** · En Windows, `Ctrl + T` abre PowerShell 7 si está instalado y, si no, la 5.1. No se elige en Ajustes.
    *Por qué:* la 7 va mejor con emojis y pegando varias líneas, y no todo el mundo la tiene.
  - **2026-12-31** · En Windows, la carpeta de una shell la dice PowerShell en cada línea, con un añadido que Nitu le pasa al abrirla.
    *Por qué:* Windows no da la carpeta de otro proceso de forma sencilla, y así no se toca el perfil de la persona.
  - **2026-12-31** · No se incluye el motor de terminal nuevo de Microsoft (`OpenConsole`). *(Solo si queda algún fallo con los emojis.)*
    *Por qué:* son archivos ajenos que habría que mantener al día, y la app pesa más.
- ADR en `rust/adr.md`:
  - **2026-12-31** · En Windows, cada terminal y cada servidor va en un Job Object que se cierra con Nitu.
    *Por qué:* `taskkill` no alcanza a los procesos huérfanos ni actúa si Nitu muere de golpe.

**Fase 3**
- `wiki/features/terminals/`: `agentes.md`, `conexion.md`, `enviar.md`, `catalogo.md`, `pendiente.md`, `pruebas.md`; `wiki/general/avisos.md` (imágenes y lo que estaba sin probar).
- ADR en `terminals/adr.md`:
  - **2026-12-31** · En Windows, sin estado por OSC 7501, Claude y OpenCode están listos cuando aceptan pegado y su pantalla está quieta. *(Solo si al probar siguen sin llegar. Si llegan, se corrige el ADR del 24/12 sobre los permisos.)*
    *Por qué:* esperar ese estado dejaba sin funcionar «Enviar al agente», las issues y los worktrees.

**Fase 4**
- `wiki/features/files/` (`arbol.md`, `mover.md`), `changes`, `issues`, `search`, `editor` y `projects` (`worktrees.md`, `pruebas.md`): lo que cambia y lo probado.
- `wiki/rust/archivos.md`, `git-y-github.md` y `windows.md`; `wiki/data/values.md`.
- ADR en `projects/adr.md`:
  - **2026-12-31** · Al crear y borrar worktrees en Windows, Nitu pasa `core.longpaths=true` en cada orden.
    *Por qué:* los worktrees alargan las rutas y Windows corta en 260; así no se cambia la configuración de git de nadie.

**Fase 5**
- `wiki/features/errors/`: `java.md`, `lenguajes.md`, `limites.md`, `pruebas.md`; `wiki/rust/lenguajes.md`; Java 25 y lenguajes en `raw/so/windows.md`.
- ADR en `errors/adr.md`:
  - **2026-12-31** · En Windows, la copia de Java usa uniones para las carpetas y copias al día para los archivos sueltos.
    *Por qué:* los enlaces simbólicos piden el Modo de desarrollador.

**Fase 6**
- `raw/so/windows.md`, completa.
- `wiki/general/`: `apps-y-plataformas.md`, `datos.md`, `pruebas.md`; `wiki/rust/actualizaciones.md`; `wiki/features/settings/`: `actualizaciones.md`, `atajos.md`, `pendiente.md`, `pruebas.md`.
- ADR en `general/adr.md`:
  - **2026-12-31** · En Windows, la Nitu de diario se instala con el instalador; si está abierta, solo se cambia su `nitu.exe`.
    *Por qué:* Nitu se cambia desde Nitu, y el instalador en silencio la cerraría con sus terminales y agentes.
  - **2026-12-31** · En Windows, Nitu se asegura solo en discos del equipo, no en carpetas de red ni de WSL.
    *Por qué:* lo ha decidido la persona; nadie las usa hoy y Java y los worktrees ahí piden otro trabajo.

## Dudas pendientes

Ninguna impide empezar. Se resuelven probando, con la salida ya decidida:

- Si git admite rutas `\\?\` (fase 1).
- Si los emojis se arreglan ajustando la terminal (fase 2).
- Si los estados por OSC 7501 llegan en Windows (fase 3).
- Con qué consola ejecuta sus hooks cada agente (fase 3).
- Si `jdtls` devuelve la ruta real en vez de la de la copia (fase 5).
- Si el instalador en silencio cierra Nitu abierta (fase 6). Es lo que se espera; en cualquier caso, `install:local` no debe cerrarla.

## Discrepancias con los planes anteriores

Todas afectan a [tareas.md](tareas.md) y sus partes:

- **Alcance:** eran las fases 1 a 7; ahora, 1 a 12. La fase 8 de entonces es la 13.
- **Instalador y actualizaciones** estaban fuera; ahora entran.
- **Nitu de diario:** copiaba el `.exe` y creaba el acceso a mano; ahora usa el instalador.
- **«Enviar al agente»:** la regla era solo para Claude; ahora también para OpenCode.
- **Vista previa en red y WSL** (parte 3) y el mensaje de Java en red (parte 4): fuera.
- **OpenCode** lo instalaba la persona; ahora puede hacerlo el agente.
- **El `build` antes que los tests de Rust** en GitHub no es obligatorio: `cargo test` no necesita `dist/`. Se mantiene como comprobación.
- **Papelera:** la usa también el cierre de un Markdown nuevo vacío, no solo el árbol.
- **ADR de procesos:** iba en `overview`, que ya no existe; va en `rust/adr.md`.

## Descartado

Además de [lo descartado antes](tareas.md#descartado):

- **Comprobar en GitHub solo al publicar, o a mano:** los fallos se verían tarde.
- **`install:local` copiando el `.exe` y creando el acceso a mano:** repite lo que ya hace el instalador.
- **Pedir que se cierre Nitu para instalarla, o cerrarla:** se perderían las terminales, y no se podría instalar desde la propia Nitu.
- **Cinco fases en vez de seis:** terminales y agentes juntos eran demasiado, ahora que hay quince agentes.
- **Solo avisar cuando una ruta es demasiado larga:** git tiene una opción que lo evita.

## Fuera de alcance

- Proyectos en carpetas de red y dentro de WSL.
- El uso de Claude en Windows.
- Probar de verdad los trece agentes que no son Claude ni OpenCode.
- Decir qué programa ajeno a Nitu usa la carpeta de un worktree: en Windows se dice solo que está en uso.
- Publicar versiones y el README (fase 15) y macOS (fase 14).
- Que `scripts/measure-apps.mjs` funcione en Windows.
- Cambiar las skills de planes o su hook.
