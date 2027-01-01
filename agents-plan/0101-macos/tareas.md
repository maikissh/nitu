---
description: Nitu en macOS (Apple Silicon e Intel) como Unstable, e instalación con curl en Mac y Linux, en cinco fases.
---

# Nitu en macOS e instalación con curl

Que Nitu funcione en macOS, se instale con una orden de `curl` en Mac y en Linux, y se pueda publicar junto a las
versiones de Linux y Windows. Es la fase 14 del [roadmap](../../raw/roadmap.md).

## Intención

Nitu está hecha para Linux y adaptada a Windows, y la primera publicación espera a tener también macOS. Hoy no compila
en Mac y, aunque compilara, fallarían cosas básicas: cerrar terminales, la papelera, los atajos o encontrar lo instalado
con Homebrew.

La persona no tiene Mac, no paga la cuenta de desarrollador de Apple y no conoce a nadie que pueda probarla. Por eso la
de Mac sale como **Unstable**: se publica lo mejor comprobada posible desde GitHub, y quien la use cuenta los fallos. Las
de Linux y Windows salen como estables.

Además, la persona va a escribir ya el README y la página web.

Al acabar: Nitu compila y pasa los tests en los dos tipos de Mac, se instala con una orden, se actualiza sola y avisa de
que es Unstable. En Linux también se instala con una orden.

## Contexto

Todo lo que se dice de macOS sale de leer el código y de buscar en internet: **nada se ha probado en un Mac**. Las líneas
citadas son del 2027-01-01.

### Cómo trata el código las diferencias por sistema

- Rust: lo de Windows está en `src-tauri/src/windows/`, un fichero por tema, con gemelos `#[cfg(not(windows))]`. Lo de
  Linux va en el propio fichero con `#[cfg(target_os = "linux")]`, y en el resto hay funciones vacías. No hay
  dependencias por plataforma: las funciones del sistema se declaran con `extern`.
- Angular: `System = 'linux' | 'windows'` (`src/app/data/models.ts:41`), y `systemFor`
  (`src/app/data/values/system/system.ts`) lo saca del `userAgent`. Un Mac cuenta hoy como Linux.

### Instalar sin cuenta de Apple

- La firma ad hoc (`signingIdentity: "-"`) es gratis y [Tauri la admite](https://v2.tauri.app/distribute/sign/macos/).
  Apple Silicon la exige, pero no evita que haya que autorizar la app si se baja con el navegador.
- Lo descargado con `curl` no recibe la marca de cuarentena, así que no debería salir el aviso. Lo cuentan otros
  proyectos en macOS 26 ([CoWork-OS](https://github.com/CoWork-OS/CoWork-OS/pull/350),
  [ninebrains](https://github.com/Advance-Labs/ninebrains/pull/47)); no se ha encontrado documentación de Apple.
- El actualizador de Tauri admite macOS con `.app.tar.gz`. Su firma (minisign) es la que ya se usa y no depende de Apple.

### GitHub

- Hay máquinas de Apple Silicon y de Intel. La etiqueta de Intel conocida es `macos-15-intel`, que GitHub
  [retira en otoño de 2027](https://blog.github.com/changelog/2025-09-19-github-actions-macos-13-runner-image-is-closing-down/).
  Comprobar las etiquetas vigentes al aplicar.
- `checks.yml` y `release.yml` no se han ejecutado nunca en GitHub, según la wiki.
- Los resultados en Mac solo se ven tras un push a `develop`, y **el push solo se hace cuando la persona lo pide**.

### La página web

Está en la rama `gh-pages`, con sus propias reglas. Su `/macos` muestra hoy «Error 500». No se toca en este plan.

## Fases

Se aplican en orden. Al acabar cada una, Nitu sigue funcionando en Linux y Windows.

1. [Compilación en Mac](tareas-001.md): Nitu lista para compilar
   y pasar los tests en Mac con cada push a `develop`.
2. [Terminales, procesos y archivos](tareas-002.md): lo que hoy depende de Linux por dentro funciona también en macOS.
3. [Teclado, menú y ventana](tareas-003.md): atajos con `Cmd`, menú de macOS, cierre, Dock y textos.
4. [Instalar y actualizar](tareas-004.md): paquete para Mac, scripts de `curl` para Mac y Linux, actualización y prueba de
   arranque en GitHub.
5. [Unstable y cierre](tareas-005.md): aviso en «Acerca de», repaso del documento y roadmap al día.

### Cómo comprobar lo de Mac

Lo que solo se puede ver en un Mac queda pendiente del siguiente push. En la comprobación final de cada fase:

- Si en Linux todo pasa, la tarea está bien aunque falte ver Mac. Se le dice a la persona que hace falta un push y qué hay
  que mirar; no se hace sin que lo pida.
- Si ya hay un resultado de GitHub en Mac y falla, se arregla antes de seguir.
- Nunca se dice «probado en Mac» de algo que solo ha compilado o pasado tests.

## Decisiones

- **Solo se instala con `curl` en macOS, sin `.dmg`.** Evita el aviso de Apple y es una sola forma que explicar y mantener.
  Candidata a ADR, en `wiki/general/adr.md`.
- **Linux se instala solo con `curl`; se descarta `paru`/AUR.** Hace lo mismo y es una cosa menos que mantener. Los dos
  scripts entran en este plan. Candidata a ADR, en `wiki/general/adr.md` (reescribe la del 2026-12-31).
- **Los scripts se publican con cada release**, no en la web, para que correspondan siempre a esa versión. Candidata a ADR,
  en `wiki/general/adr.md`.
- **Apple Silicon e Intel**, como pide el roadmap, desde **macOS 14**, que trae el Safari 17 que la interfaz necesita.
- **La de Mac es Unstable y va en la misma release** que las demás, con el mismo número. Nadie la prueba a mano antes de
  publicar. Candidata a ADR, en `wiki/general/adr.md` (completa la del 2026-12-31).
- **Unstable se dice en «Acerca de», el README y la web.** El script no lo menciona.
- **GitHub compila y pasa los tests en Mac con cada push a `develop`**, y antes de publicar instala Nitu, la abre y guarda
  una captura. Es la única prueba que habrá.
- **Atajos con `Cmd` en Mac.** `Cmd + número` va a la pestaña y `Cmd + Alt + número`, al proyecto. `Alt + número` no sirve:
  en un teclado español de Mac escribe `@` y `#`. Candidata a ADR, en el `adr.md` donde estén las de atajos.
- **Teclado de la terminal en Mac:** `Cmd + C` copia, `Cmd + V` pega, `Ctrl + C` siempre interrumpe, `Ctrl + V` llega al
  agente y `Alt` escribe símbolos. Candidata a ADR, en `wiki/features/terminals/adr.md`.
- **Las terminales de Mac se abren como en la app Terminal** (shell de inicio de sesión), para leer `.zprofile`, donde
  Homebrew suele dejar su configuración. Candidata a ADR, en `wiki/features/terminals/adr.md`.
- **Barra de título del sistema en Mac**: es lo menos arriesgado sin un Mac delante.
- **Cerrar la ventana hace lo mismo que en Linux y Windows**: se esconde si el icono de la bandeja está activado y, si no,
  se cierra. El Dock la vuelve a mostrar y `Cmd + Q` sale guardando antes.
- **En Mac se instala en `/Applications`** y, sin permiso de escritura, en `~/Applications`. Nunca pide contraseña.
- **En Linux se instala en `~/.local/share/nitu-app/`**, la misma carpeta que usa `install:local`, para que solo haya una
  Nitu en el menú.
- **Con Nitu abierta, los scripts piden cerrarla y paran**, sin cambiar nada.
- **Nitu se actualiza sola en Mac**, desde «Acerca de», como en los otros sistemas.
- **El README y la web los hace la persona.** El documento de instalación que el plan dejaba en `raw/`
  se quitó porque el README y la web, ya escritos, explican la instalación y no hace falta repetirla.
- **El roadmap se cambia al aplicar el plan**, con permiso de la persona y solo en lo que dice la fase 5.

## Documentación

Al acabar cada fase, con su entrada en `wiki/log.md` y los índices que cambien:

- **Fase 1** · `wiki/general/apps-y-plataformas.md`: macOS en «Comprobaciones en GitHub» y en «Plataformas».
- **Fase 2** · `wiki/rust/terminales.md` (procesos, carpeta y cierre en macOS; quitar «macOS no lo comprueba»), las páginas
  de `wiki/rust/` de archivos, git y servidores de lenguaje, y `wiki/features/errors/limites.md` si cambia la orden que
  comprueba la descarga.
- **Fase 3** · `wiki/features/settings/atajos.md`, `wiki/features/terminals/pantalla.md`,
  `wiki/features/editor/pestanas.md`, `wiki/features/projects/panel.md`, `wiki/rust/app.md` (menú, Dock y salida) y
  `wiki/features/settings/apariencia.md` (barra de título).
- **Fase 4** · `wiki/general/apps-y-plataformas.md` (instaladores, scripts y publicación),
  `wiki/features/settings/actualizaciones.md` («Qué copias se actualizan solas») y `wiki/rust/actualizaciones.md`.
- **Fase 5** · `wiki/features/settings/ventana.md` («Acerca de») y `wiki/general/pruebas.md`, con un apartado «macOS» que
  separe lo comprobado en GitHub de lo que nadie ha probado.

ADR nuevos o reescritos, con la fecha del día en que se apliquen:

En `wiki/general/adr.md`, fase 4:

- **En Linux y macOS, Nitu se instala solo con una orden de `curl`** (reescribe la del 2026-12-31 sobre `curl` y `paru`). Se
  descartaron `.dmg`, AUR, Homebrew, `.deb`, `.rpm` y repositorios propios.
  *Por qué:* es una sola forma que explicar y mantener; en Mac evita el aviso de Apple, que un `.dmg` no evita sin pagar.
- **Los scripts de instalación se publican con cada release**, no en la página web.
  *Por qué:* así corresponden siempre a la versión que instalan.
- **La versión de macOS se publica como Unstable, en la misma release** (completa la del 2026-12-31 sobre la primera
  release).
  *Por qué:* nadie la ha probado en un Mac; quien la use cuenta los fallos.

En `wiki/features/terminals/adr.md`:

- Fase 2 · **En macOS, las shells se abren como de inicio de sesión.**
  *Por qué:* así lo hace la app Terminal, y Homebrew deja su configuración en `.zprofile`.
- Fase 3 · **En macOS, `Cmd` copia y pega, y `Ctrl` llega entero a la terminal.** `Alt` escribe símbolos, no hace de Meta.
  *Por qué:* es lo normal en Mac, y en un teclado español `@`, `#` y los corchetes se escriben con `Alt`.

En el `adr.md` donde estén las decisiones de atajos, fase 3:

- **En macOS los atajos usan `Cmd`; `Cmd + número` va a la pestaña y `Cmd + Alt + número`, al proyecto.**
  *Por qué:* `Alt + número` escribe símbolos, y macOS puede usar `Ctrl + número` para cambiar de escritorio.

## Dudas pendientes

Ninguna necesita una decisión ahora; se resuelven al ver los resultados de GitHub o con lo que cuente quien la use.

- Que con `curl` no salga el aviso de Apple en un Mac normal. Las máquinas de GitHub no bastan para asegurarlo.
- Si las notificaciones funcionan en una app con firma ad hoc.
- Cómo se portan en macOS los acentos y las teclas muertas dentro de una terminal.
- Si los clics en botones, que en macOS no siempre les dan el foco, afectan a los desplegables que se cierran al perderlo.
- Si las máquinas de GitHub dejan hacer la captura de pantalla sin pedir permiso.

## Descartado

- **`.dmg`**: bajado con el navegador, obliga a autorizar Nitu en Ajustes del Sistema.
- **`paru`/AUR**: `curl` ya sirve en cualquier distribución, y sería otra cosa que mantener.
- **Homebrew**: su catálogo oficial no admite apps sin verificar por Apple desde septiembre de 2026, y con uno propio Nitu
  seguiría en cuarentena.
- **Publicar solo para Apple Silicon**: el roadmap pide también Intel.
- **Una release aparte para Mac**: habría que publicar dos veces y darle su propia dirección de actualizaciones.
- **El script en la página web**: viviría en otra rama, aparte del código.
- **`Ctrl` para los atajos en Mac**: resulta raro allí y se los quita a la terminal.
- **`Ctrl + número` o `Alt + número` en Mac**: el primero puede cambiar de escritorio y el segundo escribe símbolos.
- **Barra de título integrada en Mac**: hay que ajustarla viéndola.
- **macOS 13**: depende de que Safari esté actualizado a la 17.
- **Instalar con Nitu abierta**: se perderían terminales y agentes, o fallaría la que sigue abierta.
- **Probarla con una versión previa o en el Mac de alguien**: no hay quien la pruebe.

## Fuera de alcance

- El README y la página web: los hace la persona.
- La cuenta de pago de Apple y la verificación (notarización) de la app.
- Publicar la primera release y pasar a `main`: es la fase 15.
- Linux en ARM: hoy solo se compila para x86_64.
