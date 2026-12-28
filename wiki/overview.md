---
description: "Qué es Nitu, qué hace hoy, dónde guarda sus datos, decisiones globales y lo aprendido en la fase 0."
---

# Nitu

**Native IDE for Terminal Users:** IDE de escritorio, ligero y de código abierto (MIT), para trabajar con
agentes de código en terminales. Con Tauri y Angular. El stack está en [stack.md](../schema/arch/stack.md).

## Lo que hace hoy

La app está en la raíz del repositorio (`src/` y `src-tauri/`). Cómo arrancarla y compilarla, en
[linux.md](../docs/linux.md) y [windows.md](../docs/windows.md). Sus estilos y piezas comunes, en el
[catálogo](design-system.md).

- Pone un icono en la bandeja del sistema con «Abrir» y «Cerrar», cada uno con su icono y separados por una línea (`tray.rs`). La ✕ de la ventana la
  esconde ahí, con las terminales y los agentes en marcha; para salir, «Cerrar». Sin icono, la ✕ cierra la app.
- Abre una ventana de 1280 × 800 (mínimo 900 × 500), con la barra del sistema.
- Sin proyectos se ve el inicio; con alguno, el espacio de trabajo. Se abren y se quitan carpetas y se cambia
  entre ellas, también con `Ctrl + número` ([proyectos](features/projects/index.md)).
- Muestra el árbol de archivos del proyecto, donde también se crean, mueven, renombran y eliminan
  ([archivos](features/files/index.md)).
- Cambia el árbol por la [lista de archivos modificados](features/changes/index.md) desde el último commit, con
  sus líneas, y enseña el [diff](features/changes/index.md#diff) de cada uno en una pestaña.
- Con permiso, busca los [errores](features/errors/index.md) de TypeScript, JavaScript, Angular, HTML, CSS, SCSS y Java del
  proyecto, y avisa de lo mal escrito en CSS, si se han
  [instalado esos lenguajes](features/errors/index.md#lenguajes-instalados): los lista, marca en rojo o en azul
  sus archivos, carpetas y pestañas, y los subraya en los archivos abiertos mientras se escribe.
- Con `gh`, enseña en el bloque derecho las [issues](features/issues/index.md) de GitHub del proyecto que están en su
  tablero. Desde ahí se [crean](features/issues/index.md#crear), se
  [empiezan](features/issues/index.md#empezar-y-abrir-agente) con un agente que las recibe escritas y sin enviar, y se
  [terminan](features/issues/index.md#terminar).
- Abre archivos en pestañas y los edita y guarda ([editor](features/editor/index.md)). Se ponen al día solos
  cuando [cambian en el disco](features/editor/index.md#cuando-cambia-en-el-disco), y avisan si hay algo sin
  guardar.
- Abre shells, Claude y OpenCode en pestañas junto a los archivos, y retoma sus conversaciones
  ([terminales](features/terminals/index.md)).
- Divide el centro hasta en cuatro [zonas](features/projects/index.md#zonas), cada una con sus pestañas.
- Manda lo marcado en el editor o en el diff, o un error,
  [al agente](features/terminals/index.md#enviar-al-agente), sin enviar el mensaje.
- Enseña qué agente trabaja, pregunta o ha terminado, y avisa con sonido y notificación
  ([estado y avisos](features/terminals/index.md#estado-y-avisos)).
- Busca en el proyecto archivos por nombre y texto ([búsquedas](features/search/index.md)).
- En [Ajustes](features/settings/index.md) se elige el tema, se reducen las animaciones, se ajustan el editor, las
  terminales, los agentes, los [lenguajes](features/settings/index.md#lenguajes), las notificaciones y, de cada proyecto, su color, icono y tablero de issues, y se ven los atajos y la versión.
- Al reabrirla vuelven los proyectos, las pestañas (las terminales, sin su texto) y los textos sin guardar
  ([cómo](features/editor/index.md#al-cerrar-y-reabrir)).
- El menú del clic derecho del sistema solo sale donde se copia o se pega (campos de texto, terminales y texto
  marcado): el resto lo ofrecía «Recargar», que corta las terminales y los agentes.
- Los atajos salen de una sola lista, `SHORTCUTS` (`shared/shortcuts/`), con las teclas de cada sistema.
- Temas oscuro, claro y el del sistema. El inicial es el oscuro.
- Zoom de la interfaz ([Ajustes](features/settings/index.md#zoom)).
- El tamaño de la ventana y si estaba maximizada se guardan al cerrarla, en `window.json` junto a `data.json`
  (`window_size.rs`).

## Las dos apps

Del mismo código salen dos apps, para usar Nitu a diario mientras se cambia. Cómo instalar, actualizar y
quitar la de diario, en [linux.md](../docs/linux.md).

| | Nitu (diario) | Nitu Beta (pruebas) |
| --- | --- | --- |
| Configuración de Tauri, en `src-tauri/` | `tauri.conf.json` y encima `tauri.daily.conf.json` | `tauri.conf.json`, la de por defecto |
| Ejecutable | `nitu`, en `~/.local/share/nitu-app/` | `nitu-dev`, en `src-tauri/target/` |
| Cómo se abre | Desde el menú de aplicaciones | `npm run tauri dev` |
| Identificador, que da nombre a su carpeta de datos | `io.github.maikissh.nitu` | `io.github.maikissh.nitu.dev` |

- El título de la ventana y [«Acerca de»](features/settings/index.md) dicen cuál es.
- Nitu Beta lleva el icono con los claros y oscuros invertidos (`src-tauri/icons/beta/`); la configuración de la de
  diario vuelve a poner el normal. El identificador y el ejecutable siguen con `dev`, para no perder sus datos.
- `npm run install:local` (`scripts/install-local.mjs`) compila la de diario y la copia fuera del repositorio,
  con su icono y su `nitu.desktop`. En Windows todavía no está hecho: avisa sin tocar nada.
- El binario `nitu-dev` se define en `Cargo.toml` porque `tauri dev` ignora `mainBinaryName`.

### Una sola instancia

Cada app se abre una vez, y las dos conviven (`tauri-plugin-single-instance`). Abrirla otra vez trae al frente
la ventana que ya había (`src-tauri/src/window_front.rs`).

- En Wayland, KWin solo activa la ventana sin foco si se esconde y se vuelve a mostrar. Se conserva el tamaño,
  pero la posición puede cambiar.
- En X11 bajo XWayland, si la persona está en otra ventana, la de Nitu solo pide atención.

## Datos

Se guardan en `data.json`, en la carpeta de datos de cada app, con el nombre de su
[identificador](#las-dos-apps) (en Linux, normalmente `~/.local/share/<identificador>/`). Ahí va también lo
de la vista web. `data.json` no se crea hasta el primer cambio.
Los textos sin guardar van aparte, en `drafts/` ([editor](features/editor/index.md#textos-sin-guardar)), y los
paquetes de los lenguajes, en `packages/` ([errores](features/errors/index.md#lenguajes-instalados)). Los datos de
trabajo de Java van en la carpeta de caché de la app ([Java](features/errors/index.md#java-y-spring-boot)).

| Qué guarda | Campos |
| --- | --- |
| Versión del formato | `version` (1) |
| Tema | `theme`: `dark`, `light` o `system` |
| Zoom | `zoom` y `wheelZoom` |
| Animaciones reducidas | `reduceMotion` |
| Editor | `editor`: `fontSize`, `lineWrapping` y `tabSize` |
| Terminales | `terminal`: `font` y `fontSize` |
| Ancho de los bloques laterales y cuáles están escondidos | `panelWidths`, `hiddenPanels` |
| Ajustes de los agentes | `agents`, `agentsChosen` |
| Lenguajes elegidos y si ya se ha preguntado por ellos | `languages`, `languagesChosen` |
| Si se pide permiso en cada proyecto para buscar errores | `askErrorCheck` |
| Sonidos, volumen y notificaciones | `alerts` |
| Proyectos y cuál está activo | `projects`, `activeProject` |
| De cada proyecto, su color e icono | `color`, `icon` |
| De cada proyecto, si se buscan sus errores | `checkErrors` |
| De cada proyecto, su tablero de issues | `issueBoard` |
| De cada proyecto, sus pestañas (archivos, diff, terminales y agentes), la activa, las zonas y los agentes usados | `tabs`, `activeTab`, `zones`, `recentAgents` |

Las reglas de los proyectos, las pestañas y los anchos, en [proyectos](features/projects/index.md#datos).

- Rust escribe un archivo temporal y lo renombra sobre `data.json` (`src-tauri/src/data_file.rs`).
- Los cambios van en cola, uno detrás de otro. Si uno no se puede escribir, el estado no cambia.
- Un archivo está dañado si no es JSON en UTF-8, no es un objeto o su `version` no es 1 (también si es más
  nueva). Se aparta como `data.damaged-<milisegundos>.json`, se avisa y se empieza de cero.
- Si no se puede leer o apartar, se avisa y no se guarda nada en esa sesión.
- Un `theme` desconocido toma el inicial. Los campos desconocidos se descartan.

## Decisiones

- **2026-12-26** · La app de diario se instala fuera del repositorio, y la de pruebas es Nitu Beta, con sus datos.
  Nitu Beta es la configuración por defecto.
  *Por qué:* Nitu se cambia desde Nitu, y una compilación no puede pisar la que se está usando; olvidar una
  opción nunca toca los datos de diario.
- **2026-12-26** · Solo hay una instancia de cada app.
  *Por qué:* dos se pisan los datos y podrían abrir la misma conversación.
- **2026-12-26** · En Wayland, al traer la ventana al frente puede cambiar su posición, y se deja así.
  *Por qué:* la alternativa pide otra dependencia y no está probada.
- **2026-12-26** · Los datos de las dos apps no se separan con `cfg!(debug_assertions)` ni con `XDG_DATA_HOME`.
  *Por qué:* lo primero no separa los de la vista web; lo segundo lo heredan las terminales.
- **2026-12-24** · Los datos propios los escribe Rust, sin el plugin `store` de Tauri.
  *Por qué:* el plugin escribe directamente sobre el archivo, y un corte lo puede estropear.
- **2026-12-24** · La app solo carga recursos propios (CSP en `tauri.conf.json`): nada remoto ni `data:`.
  Se permiten los estilos en línea, así que Tauri no toca `style-src`, y en `angular.json` van desactivados
  `inlineCritical` y las fuentes remotas.
  *Por qué:* con los nonces de Tauri se anula `'unsafe-inline'` y CodeMirror se rompe; las dos opciones de
  Angular chocan con la CSP.
- **2026-12-24** · La ventana usa la barra de título del sistema.
  *Por qué:* una propia da problemas en Wayland.

## Plataformas

Se desarrolla y se prueba primero en Linux. Windows se adapta en la fase 8 del [roadmap](../raw/roadmap.md), con la app ya completa.

## Fase 0 · Prueba rápida

Cerrada el 24/12/2026. Probada en CachyOS (KDE, Wayland, Intel y RTX 3050) y en Windows 11.

| Pregunta | Linux | Windows |
| --- | --- | --- |
| ¿Van fluidos la terminal y el editor? | Sí | Sí |
| ¿Se copia, se pega y se escribe bien? | Sí, con fallos menores | Sí, con fallos menores |
| ¿Se sabe cuándo Claude termina o espera? | Sí | Trabajando y terminado, sí. La espera de un permiso, mal |
| ¿Se pasa de CLI a chat sin perder la conversación? | Sí | Sí |

### Cifras en Linux

Con un TypeScript de 50.000 líneas y 100.000 líneas de salida en la terminal, con y sin WebGL:

- Abrir el archivo: 32–49 ms.
- Recorrerlo: 54–58 FPS de media, con tirones sueltos de hasta 103 ms.
- 100.000 líneas: 0,25–0,46 s.
- Memoria de la app: unos 470 MB recién abierta y 510 MB con el archivo grande, casi todo de la vista web.
  Medida en pantalla virtual, sin GPU. Cada sesión de Claude gasta aparte.

En Windows no se tomaron cifras.

## Estado de las pruebas de la app

- Memoria en reposo, con solo la pantalla de inicio: unos 170 MB, en pantalla virtual (Xvfb) sin GPU. Se
  midió de otra forma que en la fase 0, así que no se comparan.
- Abriendo proyectos y recorriendo el árbol, el pico fue de 175–210 MB, también en Xvfb.
- Las ocho funciones de la fase 1 del [roadmap](../raw/roadmap.md) funcionan en un recorrido con el ejecutable,
  en Xvfb. Memoria del cgroup: 149 MB recién abierta, 197 MB con tres archivos y un pico de unos 360 MB. Se
  mide de otra forma que en la fase 0, así que no se comparan.
- La memoria con terminales y agentes, en [terminales](features/terminals/index.md#medidas-y-pruebas).
- `node scripts/measure-apps.mjs [segundos]` mide la memoria (PSS), la CPU y la GPU de la Nitu de diario y de
  Orca, abiertas, sin contar shells ni agentes. Solo en Linux.
- Una carpeta con 5.000 archivos se lista en unos 100 ms como mucho.
- Fase 1 cerrada el 26/12/2026, revisada por la persona en su sesión Wayland. Sin probar en Windows ni con un
  lector de pantalla.
- Fase 2 (terminales) dada por cerrada por la persona el 26/12/2026, que ya trabaja desde Nitu. Lo que queda
  sin probar está en [terminales](features/terminals/index.md#medidas-y-pruebas).
- Fase 3 (cambios) cerrada el 27/12/2026, probada por la persona en Linux. Sin probar en Windows ni con un
  lector de pantalla.
- Fase 4 (errores de TypeScript y JavaScript) dada por cerrada por la persona el 27/12/2026. Lo que queda sin probar
  está en [errores](features/errors/index.md#pruebas).
- En una sesión real, en modo desarrollo y con recargas, la memoria del cgroup pasó de 900 MB, casi la mitad
  memoria gráfica compartida. Sin medir con la app compilada.
- Las medidas del editor y de las búsquedas, en sus páginas ([editor](features/editor/index.md#medidas-y-pruebas),
  [búsquedas](features/search/index.md#medidas-y-pruebas)).
- Traer al frente la ventana con la instancia única se probó en un KWin virtual, no en la sesión de la persona.
- La ventana tiene fondo negro para evitar un destello blanco al abrir. Con el tema claro se ve un instante
  oscuro.

## Lo que hay que tener en cuenta

| Qué | Dónde | Fase |
| --- | --- | --- |
| Con un emoji compuesto (unido con ZWJ), bash cuenta 4 columnas y la terminal 2. Los simples van bien, también tras `ñ` o tildes | Linux | Sin fase |
| Los emojis se ven superpuestos en PowerShell | Windows | Al adaptar Windows |
| Las imágenes se pegan en Claude con `Alt + V`, no con `Ctrl + V` | Windows | Al adaptar Windows |
| El historial del chat sale de los `.jsonl` de Claude, cuyo formato no está documentado | Los dos | Sin fase |

Los dos fallos de WebKitGTK en el editor que venían de esta fase (la memoria y la columna del cursor) están
resueltos: ver [editor](features/editor/index.md#cursor-y-selección-en-webkitgtk).

Sin probar en Windows: seleccionar con el ratón capturado, interrumpir con `Esc`, los hooks propios del
usuario y, en el chat, el permiso denegado.
