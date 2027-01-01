# Registro

## [2027-01-01] update | actualización de la 1.0.0 a la 1.0.1 probada
- `general/apps-y-plataformas.md`: probada en Linux.

## [2027-01-01] update | versión 1.0.1: notas de cada versión desde CHANGELOG.md
- `general/apps-y-plataformas.md`: de dónde salen las notas de una release, y `main` ya con la 1.0.0.

## [2027-01-01] update | primera versión: capturas retiradas y estado de macOS
- `general/apps-y-plataformas.md` y `general/pruebas.md`: sin `raw/caps/`, y la compilación y el arranque en Mac, comprobados.

## [2027-01-01] update | componentes y módulos grandes divididos
- `rust/`, `errors/`, `issues/` y `terminals/`: rutas de los módulos de Rust que ahora son carpetas.

## [2027-01-01] update | ficheros grandes divididos en piezas
- `editor/codigo.md`, `terminals/codigo.md`, `errors/codigo.md`: terminales, documentos y errores, en servicios de una sola cosa.

## [2027-01-01] update | el estado, en servicios independientes
- `data/data-store.md`, `projects/datos.md`, `shared/shortcuts.md`: `StoreState` y un servicio por tema, sin herencia.

## [2027-01-01] update | carpetas por tema en Rust
- Rutas al día tras repartir `src-tauri/src/` en carpetas, sin cambiar lo que hace Nitu.

## [2027-01-01] update | carpetas por tema en Angular
- Rutas al día tras repartir el código en subcarpetas, sin cambiar lo que hace Nitu.

## [2027-01-01] update | sin las guías por sistema ni el script de capturas
- `general/app.md`, `general/apps-y-plataformas.md`: fuera los enlaces a lo borrado (`raw/so/`, `scripts/caps/`).

## [2027-01-01] fix | editor: la selección de un .md con formato solo pinta el texto
- `editor/markdown.md`: ya no se rellenan márgenes ni huecos (`logic/markdown/text-selection.ts`).

## [2027-01-01] update | settings: «Acerca de» pide una estrella
- `settings/ventana.md`: fila que abre el repositorio en GitHub.

## [2027-01-01] update | fase 14: Unstable en «Acerca de» y pruebas de macOS
- `features/settings/ventana.md`: en macOS, «Unstable» y enlace a las issues. `general/pruebas.md`: apartado «macOS»;
  `general/apps-y-plataformas.md` lo enlaza.

## [2027-01-01] fix | files: lo ignorado ya no sale también como nuevo
- `files/marcas.md`: en una carpeta nueva, lo que git ignora solo lleva la **I**.

## [2027-01-01] update | fase 14: instalar y actualizar en Linux y macOS
- `general/apps-y-plataformas.md` (instaladores, scripts y publicación), `features/settings/actualizaciones.md` y
  `rust/actualizaciones.md` (actualizarse en macOS), y tres ADR en `general/adr.md`. Nada probado en Mac.

## [2027-01-01] update | fase 14: teclado, menú y ventana en macOS
- `features/` (atajos, apariencia, terminales, pestañas, panel; ADR de `Cmd`), `rust/app.md` (menú, Dock y salida),
  `data/` (`app-menu.ts`, `command-key.ts`) y `general/apps-y-plataformas.md`. Nada probado en Mac.

## [2027-01-01] update | general: sin documento de instalación aparte
- `general/apps-y-plataformas.md`: la instalación remite al README. El documento de `raw/` se quitó porque el README y la web, ya escritos, explican la instalación y no hace falta repetirla.

## [2027-01-01] update | fase 14: terminales, procesos y archivos en macOS
- `rust/` (terminales, archivos, git-y-github, lenguajes), `features/` (terminals con su ADR, errors, files) y
  `general/apps-y-plataformas.md`. Nada compilado ni probado en Mac.

## [2027-01-01] update | general: readme
- Nuevos `README.md` y `README.es.md`, con un banner y tiras de iconos en `.github/readme/`.

## [2027-01-01] update | fase 14: Nitu preparada para compilar en macOS
- `general/apps-y-plataformas.md`: macOS a medias (lo que no funciona), máquinas de Mac en las comprobaciones.
  `general/adr.md`: las comprobaciones incluyen macOS.
- `files/mover.md`: en macOS tampoco se pisa al mover (`renamex_np`). Nada se ha compilado ni probado en Mac.

## [2027-01-01] update | settings: la barra de título en Linux se aplica al volver a abrir
- Con la de Nitu salían dos barras en Wayland. Las opciones pasan a ser «Sistema» y «Nitu».
- Botón «Reiniciar» para aplicar el cambio.

## [2027-01-01] update | settings: icono de la bandeja en Windows
- `apariencia.md`: sin el margen transparente, así que se ve más grande.

## [2027-01-01] update | terminals: Alt + F4
- `abrir.md`: dentro de una terminal ya cierra la ventana; antes se lo quedaba el programa.

## [2027-01-01] update | instalador de Windows con el logo y editor
- `general/apps-y-plataformas.md`: icono e imágenes propias en el asistente y «Daniel (@maikissh)» como editor.

## [2027-01-01] update | settings: barra de título propia
- En Windows, siempre; en Linux, a elegir en Apariencia. Cambia el ADR de la barra del sistema.

## [2027-01-01] update | terminals: PowerShell y CMD como iconos
- `abrir.md`: en el menú «+» de Windows son dos iconos, con el de CMD en un recuadro (`square-terminal`).

## [2027-01-01] update | la ventana ya no rebota
- `general/app.md`: la interfaz entera no se desplaza al hacer scroll más allá del final.

## [2027-01-01] update | CMD en Windows
- El menú «+» ofrece en Windows «PowerShell» y «CMD»: `features/terminals/abrir.md`, `rust/terminales.md` y
  `rust/windows.md`.

## [2027-01-01] update | fase 13: repaso de lo probado en Windows
- Las páginas de pruebas y `rust/ortografia.md` ya no dan por sin probar en Windows lo probado en la fase 13.

## [2027-01-01] update | fase 13: Nitu en Windows
- Terminales, procesos, agentes, archivos, papelera, worktrees, lenguajes, Java, instalador, `install:local` y atajos en
  Windows, con lo propio en `src-tauri/src/windows/`. Nueva página `terminals/hooks-en-windows.md`.
- `checks.yml` comprueba cada push a `develop`. Sin revisar por la persona; Linux sin compilar ni probar.

## [2027-01-01] update | sin README por ahora
- Retirados `README.md` y `README.es.md`; vuelve a estar pendiente para la fase 15. Las capturas y su script se quedan.

## [2026-12-31] update | editor: imágenes en Markdown
- En Markdown con formato se ven las imágenes del proyecto y las etiquetas `<img>`; las de internet enseñan su texto. Lo que va en `<div align="center">` sale centrado, sin las etiquetas.

## [2026-12-31] update | editor: enlaces y aspecto del Markdown
- Un clic en un enlace enseña su tarjeta y `Ctrl` + clic lo abre. Columna centrada, letra de 16 px y títulos, código y tablas nuevos.

## [2026-12-31] update | settings: Lenguajes de dos en dos
- Tarjetas anchas con la acción a la derecha y una papelera para desinstalar. Capturas rehechas.

## [2026-12-31] update | script de las capturas
- `scripts/caps/` rehace las capturas. Descrito en `general/apps-y-plataformas.md`.

## [2026-12-31] update | capturas nuevas en raw/caps
- Rehechas con la app actual, en `raw/caps/en/` y `raw/caps/es/`, con siete vistas más y los agentes en marcha. Fuera las seis antiguas.

## [2026-12-31] update | página web, preparada antes de la release
- Cambiada la decisión del 29/12 en `general/adr.md` y en el roadmap: se escriben ya, se publican con la release y su parte de macOS pasa a la fase 14.

## [2026-12-31] update | cómo se instalará en Linux
- Decidido: solo con `curl` o `paru`, a partir del AppImage. En `general/adr.md` y en la fase 15 del roadmap; sin hacer todavía.

## [2026-12-31] update | Acerca de más junto
- Los bloques van con la misma separación, sin repartirse por toda la ventana, y la licencia se abre desde toda su
  fila, con la flecha de las demás.

## [2026-12-31] update | logo nuevo
- La diagonal de la N arranca y acaba a la altura de las barras, con curva. Cambiados `raw/svg/logo.svg`, el logo de la app, los iconos de Nitu y Nitu Beta y los tres de la bandeja.

## [2026-12-31] update | guías y capturas a raw
- `docs/linux.md` y `docs/windows.md` pasan a `raw/so/`, y `docs/caps/` a `raw/caps/`. Enlaces actualizados y fuera la fila `docs/` de `CLAUDE.md`.
- `logo.svg` y `paletas.svg` están en `raw/svg/`: ajustados `raw/statement.md` y `scripts/install-local.mjs`.

## [2026-12-31] update | bandeja: menú sin iconos
- «Abrir» y «Cerrar» ya no llevan icono.
- Opción nueva, «Buscar actualizaciones»: abre «Acerca de» y busca.

## [2026-12-31] update | texts: carpetas por tema
- `texts/es/` y `texts/en/` se reparten en `general/`, `workspace/`, `code/` y `settings/`.

## [2026-12-31] schema | naming: prefijo de idioma en los textos
- Los archivos de `texts/es/` y `texts/en/` son la excepción al kebab-case: empiezan por `es_` y `en_`.

## [2026-12-31] update | texts: el idioma en el nombre de los archivos
- Los archivos de `texts/es/` y `texts/en/` empiezan por `es_` y `en_`, también los índices.

## [2026-12-31] update | projects: aviso de borrado más corto
- El aviso de «Borrar worktree» queda en una frase corta, sin mencionar lo que Git ignora.

## [2026-12-31] update | projects e issues: retoques de los worktrees
- Las tarjetas cuelgan del proyecto con líneas de árbol, «Nuevo worktree» ya no pregunta el agente, la ruta y la rama del borrado van en `c-code` y el detalle de una issue pierde el recuadro. Capturas rehechas.

## [2026-12-31] update | issues: empezar en un worktree
- «Empezar en un worktree»: worktree, GitHub y agente, con «Reintentar». Decisión sobre el orden en `features/issues/adr.md`.
- Pruebas y capturas en `features/projects/pruebas.md`. Borrada `features/projects/pendiente.md`, sin nada pendiente.

## [2026-12-31] update | projects: crear y borrar worktrees
- Ventana «Nuevo worktree», copia de `.worktreeinclude` y borrado con avisos, cerrando antes lo que usa la carpeta. Nueva `features/projects/worktrees.md`.
- Comandos de Rust para ramas, crear, borrar y cerrar procesos. Desaparece la ventana vacía de Worktrees. Decisiones y pruebas.

## [2026-12-31] update | projects: ver los worktrees
- Una tarjeta por worktree bajo su proyecto, con pestañas propias y ajustes compartidos (`worktreeOf`, `git_worktrees`, `ProjectWorktrees`). Nueva `data/projects/worktrees.md`.
- `Ctrl + número` cuenta tarjetas, los avisos dicen la rama y añadir una carpeta que es worktree abre su tarjeta. Decisiones y pruebas.

## [2026-12-31] update | shared, editor y settings: botón central y Ajustes
- El botón central solo pega en terminales y campos de texto (`shared/mouse.md`). «Mis palabras» sale de Ajustes y el editor ofrece «Quitar del diccionario».
- Ajustes: lenguajes en rejilla (`l-grid`), «Buscar errores» antes del tablero, botones compactos y enlaces en «Acerca de». Decisiones y pruebas.

## [2026-12-30] update | projects: once colores
- Cinco colores nuevos (rojo, lima, violeta, rosa y gris), con las gamas `lime`, `violet` y `pink`. Con «Sin color» son doce, como los iconos.

## [2026-12-30] update | settings: abrir Ajustes con el teclado y atajos en grupos
- Nuevo atajo `open-settings` (`Ctrl + ,`), también desde el editor y las terminales. La lista de atajos, en seis grupos.

## [2026-12-30] schema | tablero del flujo de issues
- `git/` y la skill `do-create-issue`: el Project se llama «Nitu IDE - Issues».

## [2026-12-30] update | settings: tablero público en «Acerca de»
- Nueva fila «Tablero de issues de Nitu», que abre el tablero de GitHub. Las filas usan `--compact` para que quepa sin desplazarse.

## [2026-12-30] update | settings y terminals: proyectos y alcance de un comando
- Ajustes: una tarjeta por proyecto, con «Tablero de issues» y «Buscar errores» como filas (`c-setting-row`).
- Comandos rápidos: fuera «Avanzado»; el alcance se elige a la vista, en dos tarjetas. «Guardar» enseña `Ctrl + Enter`.
- Avisos de `gh`: la orden se copia, los botones van juntos y la comprobación se ve en su botón. «Cargando…», con `c-loading`.
- Issues sin tablero: el repositorio se nombra dentro del aviso, no suelto arriba. Mientras se consulta, gira «Actualizar».
- `c-empty`: menos margen a los lados, para que la orden de `gh` quepa en una línea.

## [2026-12-30] update | fuentes ordenadas
- `public/fonts/`: una carpeta por fuente y un índice de licencias (`LICENSES.md`).

## [2026-12-30] update | settings, editor e iconos
- Ajustes: solo actúa el control de cada fila; fuera la fila «Zoom» y la ayuda de «Preguntar por proyecto».
- Markdown: «Casilla» con icono propio y en el menú con su nombre.
- Todos los iconos, en `public/icons/`, un archivo cada uno y por uso.

## [2026-12-30] schema | carpeta de iconos
- `arch/frontend.md` y `arch/recipes.md`: dónde va cada icono, cómo se añade y su revisión.

## [2026-12-30] update | editor y settings: tirones, foco, AltGr y licencias
- El Markdown se escribe tras una pausa (`edit-reports`, `settle`). Foco de Ajustes tras «Aplicar» y «Seguir editando». `AltGr` no dispara atajos. Licencias de los diccionarios en los instaladores.

## [2026-12-30] update | settings: cambiar los atajos
- Los 15 atajos se cambian en Ajustes, con teclas reservadas y sin repetir; toda la app usa y enseña los elegidos. Fuera «Próximamente», `upcoming-setting` y `shortcut-list`. Última parte de la fase 11.
- Nuevas `settings/atajos.md` y `data/settings/shortcuts.md`; borrada `shared/shortcut-list.md`. Al día `settings`, `shared/shortcuts`, `data`, `general`, `design-system`, `terminals`, `editor/pestanas`, `search` y `projects/adr`. ADR en `settings`.

## [2026-12-30] update | editor: ortografía en Markdown con formato
- Subrayado, sugerencias, palabras propias y ajustes, en español e inglés, con `spellbook` en Rust y regla propia para los verbos con pronombre. Medidas, pruebas y tirones en documentos muy largos.
- Nuevas `editor/ortografia.md` y `rust/ortografia.md`. Al día `editor`, `settings`, `data/settings/editor.md`, `shared/context-menu`, `general` y `design-system`. ADR en `editor`.

## [2026-12-30] update | editor: Markdown con formato, menú, enviar al agente y pegar
- Títulos por el nivel escrito, tamaños y código en línea, `Enter` y `Borrar` en listas, casillas vacías, menú del clic derecho, `Ctrl + L` y «Pegar» leyendo el portapapeles desde Rust (también en el código).
- Nuevas `editor/markdown.md` (sale de `otras-vistas`) y `rust/portapapeles.md`. Al día `editor`, `terminals/enviar`, `shared/context-menu`, `data/files/contents` y `design-system`. ADR en `editor` y `rust`.

## [2026-12-30] update | projects: ofrecer el repositorio de Git al abrir una carpeta
- «Crear repositorio» (`git_init`), «Abrir sin Git» y «Dejar de preguntar», con su interruptor en Ajustes. `dialog--wide`. Nueva `projects/pruebas.md` y ADR en `projects`.

## [2026-12-29] update | fallos pendientes (fase 10)
- Agente que no se abre, `/resume` en Claude, aviso fijo de terminal, fondo de la vista previa, puntos vacíos en Markdown, pestañas que se desplazan al arrastrar, deshacer lo cargado del disco y motivo de los fallos al actualizar. Sin probar en la app.
- Fase 10 marcada en el roadmap. Fuera `docs/publicar.md` y su enlace.
- Quitado el chat de `general/avisos.md` y borrado `editor/pendiente.md`.

## [2026-12-29] update | settings: la licencia se lee mejor
- Ventana mediana con columna de lectura, `NOTICE` y apartados separados por líneas, listas sangradas y plantillas con sus saltos de línea.

## [2026-12-29] update | instaladores, publicación y entorno del AppImage
- AppImage y `.exe` firmados y proceso de publicación en `general/apps-y-plataformas.md`. `environment.rs` y `open_link` en `rust`; fuera el plugin `opener` de Angular.
- Probada la actualización completa con AppImage de prueba (`settings`). ADR en `general` y `rust`.

## [2026-12-29] update | licencia GPL 3.0, `.svg` como imagen e ignorados con «I»
- GPL 3.0 con `NOTICE` en vez de MIT, y «Creado por» en «Acerca de». Los `.svg` se abren como imagen. Lo ignorado por git lleva una «I».
- Repositorio público, fases de Windows (13) y macOS (14). ADR en `general`, `editor` y `files`; corregido `EditorViews` en `editor/codigo.md`.

## [2026-12-29] update | settings: buscar y actualizar
- Creadas `features/settings/actualizaciones.md` y `rust/actualizaciones.md`: el botón, el aviso, qué copias se actualizan solas e instalar. ADR en `settings` y `rust`.
- Al día `ventana`, `codigo`, `pruebas` y `pendiente` de `settings`, `rust/app.md` (qué se cierra al salir), `rust/terminales.md`, `data`, `general/app.md`, `design-system` y los iconos del stack en `shared/icon.md`.

## [2026-12-29] update | settings: cambios en «Acerca de» tras revisarlo
- Versión 1.0.0, archivo `LICENSE` y su ventana, «Stack» con logos y el perfil del autor con su foto, «Nitu 1.0.0» en una línea, logo al lado del nombre y «Actualizaciones» en su tarjeta, sin desplazarse; fuera los datos técnicos y `read_platform`.
- Ajustes: botones sin línea ni panel propio, y ninguno en «Apariencia» y «Acerca de» si no hay nada pendiente.

## [2026-12-29] update | settings: «Acerca de» nuevo
- `settings`: pantalla con logo y enlaces al proyecto, sin «Aplicar»; «Buscar actualizaciones» sigue en «Próximamente», ahora como botón. Componente `about-settings` y lo probado.
- Al día `data/settings/about.md` y `design-system` (`about-settings`, filas enlace, `--gap-8`, `logo-glow`).

## [2026-12-29] update | arreglos tras revisar los dos idiomas
- Un archivo o carpeta nuevos se crean al pulsar fuera, una carpeta vacía se despliega sin texto y el menú del clic derecho no se sale al moverlo.
- El tema se abre en círculo como antes, sin el retraso, el foco solo se pinta al usar el teclado, bandeja con tres iconos a color (negro de inicio, blanco y verde), sin rótulo «Nombre» en Proyectos y el paso entre pantallas de la primera apertura en un solo movimiento.
- «Atrás» en agentes y lenguajes también sin la intro; con datos dañados no sale la primera apertura; lenguajes dice para qué son.
- El selector de carpetas sigue el tema, Issues avisa de la carpeta borrada, «Sustituir» no se pliega al cambiar de idioma y los avisos de GitHub llevan «Abrir terminal» y un icono de actualizar.

## [2026-12-29] update | inglés y español: Rust, errores web y bandeja
- Nuevas `rust/errores.md` y `rust/adr.md` (Rust devuelve códigos y Angular pone la frase); la bandeja en `rust/app.md`.
- `general/idiomas.md` queda con lo que no se traduce. Al día `app.md`, `pruebas.md`, `errors`, `files` y un límite en `issues`.

## [2026-12-29] update | inglés y español: el resto de pantallas
- Toda la interfaz de Angular en los dos idiomas: `general/idiomas.md` recoge qué cambia al momento y lo que sigue en español.
- Al día `general/app.md` y `pruebas.md`, y las páginas de `editor`, `files`, `changes`, `search`, `terminals` y `settings` afectadas.

## [2026-12-29] update | inglés y español: textos, bienvenida y Ajustes
- Nuevas `general/idiomas.md`, `shared/locale.md` y `features/settings/pruebas.md`. Idioma guardado (`locale`), elegido en la primera apertura y en «Apariencia».
- ADR nueva en `settings`: inglés por defecto y español para los datos sin idioma. El resto de pantallas sigue en español.

## [2026-12-28] update | shared: desplegable propio y ajustes de agentes
- `shared/select.md` nueva: `nt-select` sustituye a todos los `select`. Catálogo: `select`, `c-disclosure` y `c-footnote`; fuera `c-select`.
- `settings`: icono de la bandeja con tres opciones («Normal», «Blanco», «Negro») sin texto; fuera las N sin fondo.
- `settings`: en Agentes, interruptor en la cabecera, «Opciones avanzadas» plegadas y aviso de qué agentes están probados.

## [2026-12-28] update | bandeja: el icono normal, al tamaño de los otros
- «Normal» lleva el mismo margen que las tres tintas, en la bandeja y en el selector.

## [2026-12-28] update | ajustes: comando de cada agente e iconos de la bandeja a la vista
- «Agentes» enseña el comando de cada uno. «Icono de la bandeja» pasa de desplegable a cuatro radios con su imagen (`public/tray/`).

## [2026-12-28] update | editor: casillas `[✅]` y `[❌]` en Markdown con formato
- Se ven como casilla marcada y casilla con ✕, sin cambiar lo escrito en el archivo.

## [2026-12-28] update | editor: cambiar el nombre, arrastrar y fijar pestañas
- Las de terminal se renombran y se fijan (cerrar una fijada pregunta). Al arrastrar, una copia sigue al ratón y las demás se apartan; fuera las marcas verdes de la barra.
- Nueva `features/editor/ordenar-y-fijar.md`. ADR nueva: sin marcas de destino en la barra.

## [2026-12-28] update | terminals: avisos y retomar en DeepSeek Harness, ZCode y Muse
- Los 15 enseñan estado, avisan y retoman. ZCode y Muse escriben en su carpeta; DeepSeek Harness, no.
- ADR nuevas: los hooks de ZCode y el `--patch` de DeepSeek Harness. Límites de Cursor, ZCode, Muse y DeepSeek en `pendiente.md`.

## [2026-12-28] update | terminals: avisos y retomar en Cursor, Grok, Antigravity y Kimi
- Doce agentes enseñan estado, avisan y retoman. Cursor no avisa de los permisos.
- Nueva `features/terminals/carpetas.md` (lo que Nitu escribe en su carpeta). ADR nueva: quién puede llamar al mensajero desde ella.

## [2026-12-28] update | terminals: avisos y retomar en Gemini, Qwen Code, GitHub Copilot, Pi y OpenCode 2
- Ocho agentes enseñan estado, avisan y retoman. Gemini y Qwen Code pueden escribir en su carpeta.
- `NITU_HOOK_AUTH` pasa a `NITU_HOOK_CODE`. Argumentos prohibidos al día. ADR nueva: el plugin de OpenCode 2.

## [2026-12-28] update | terminals: avisos y retomar para cualquier agente, y Codex
- Nueva `features/terminals/conexion.md` (sale de `agentes.md`). Codex enseña estado, avisa y retoma.
- ADR: reescrita la de la configuración de la persona; nuevas la del mensajero y la de la confianza en Codex.

## [2026-12-28] update | terminales y ajustes: 15 agentes
- Los 15 se abren, con su logo; 13 sin estado ni retomar, y «Enviar al agente» pega en ellos. Argumentos prohibidos por agente.
- «Agentes» separa instalados y no instalados; sin ninguno, la primera apertura lleva a Ajustes. Los menús largos y la zona vacía se desplazan.
- Nueva `features/terminals/catalogo.md`; reescrita la ADR de los agentes sin soporte.

## [2026-12-28] update | ajustes: icono de la bandeja
- En «Apariencia» se elige entre el icono normal, el logo en blanco, la N blanca (al empezar) o la N negra.

## [2026-12-28] update | terminales: el agente escrito a mano da nombre a la pestaña
- `claude` u `opencode` en una shell ponen su nombre y su logo en la pestaña.

## [2026-12-28] update | editor: los `.md` se abren con formato
- Antes se abrían en código. Ahora se recuerda el que se deja en código (`codeFiles`, en lugar de `formattedFiles`).

## [2026-12-28] schema | carpetas por tema y wiki por páginas
- Estilos, `data/` y `editor/logic/` en carpetas por tema; `DataStore`, `EditorDocuments` y el árbol, divididos sin cambiar lo que hacen.
- La wiki pasa a carpetas con `index.md` que solo enumeran, `adr.md`, `pruebas.md` y `codigo.md`, y documenta `data/`, `shared/` y Rust. Las entradas anteriores nombran las páginas antiguas.
- Nueva `schema/arch/wiki.md`; al día `read.md`, `update.md`, `frontend.md`, `styles.md`, `recipes.md` y `CLAUDE.md`.

## [2026-12-28] update | menú de la bandeja y programas
- Quitar un proyecto pide confirmación, con «Dejar de preguntar» (se reactiva en Ajustes → Proyectos), y su menú contextual tiene «Eliminar».
- El botón del uso de Claude se quita del panel de proyectos, para más adelante.
- El menú de la bandeja lleva un icono en cada opción y un separador.
- «¿Con qué programas?» solo pone el título «Lenguajes» con «Ver todos».

## [2026-12-28] update | botones de la zona vacía alineados
- Icono y texto a la izquierda y el atajo a la derecha.

## [2026-12-28] update | «Lenguajes» arriba y pestaña más discreta
- El título «Lenguajes» encabeza sus dos filas y la pestaña nueva solo aparece con un desplazamiento corto. `settings`.

## [2026-12-28] update | animaciones más pausadas y pestaña que entra por la izquierda
- Las animaciones cortas y medias de la app suben un paso (100 ms más). La pestaña nueva se desliza desde la izquierda.

## [2026-12-28] update | estado de fallo y rama teñida
- El agente tiene «Ha fallado» y el nombre de la rama se tiñe al terminar, preguntar o fallar. `terminals` y `design-system.md`.

## [2026-12-28] update | icono de proyecto
- Sin elegir, el icono de un proyecto es la carpeta. `projects`.

## [2026-12-28] update | volver atrás en la primera apertura
- «Atrás» en los tres pasos, los lenguajes se instalan al terminar, la tarjeta ya no se recorta y «Ahora no» y «Abrir carpeta» miden lo mismo. `settings` y `design-system.md`.

## [2026-12-28] update | botones unificados
- Todos los botones salen de `ntButton` (normal, `primary`, `icon`, `row`, `tab` y `mode`), con un redondeo común. `design-system.md` y `docs/botones.html`.

## [2026-12-28] update | apariencia al momento, botones de la primera apertura y catálogo
- «Apariencia» ya no tiene «Aplicar». Botones más grandes en la primera apertura, la tarjeta de lenguaje ya no se corta y la pregunta de dependencias entra con animación. `docs/botones.html`: catálogo de botones y piezas.

## [2026-12-28] update | buscadores y menú más ancho
- Los buscadores de los dos bloques, más bajos y ligeros; el menú del clic derecho, más ancho.

## [2026-12-28] update | primera apertura como la web
- Fondo común con rejilla y brillo, pasos sin caja que se funden, sin descripciones, solo los agentes instalados y «Ver todos» animado. `settings` y `design-system.md`.

## [2026-12-28] update | intro más vistosa
- Doce letras y cambio más rápido, textos grandes con el lema, y los tres pasos en ventanas grandes, numeradas y con entradas lentas. `settings`, `design-system.md` y `schema/arch/styles.md` (tamaños 17 y 18).

## [2026-12-28] update | Nitu Dev pasa a llamarse Nitu Beta
- Nombre nuevo e icono propio, para no confundirla con la de diario. `overview.md`, `settings`, `errors`, `editor`, `issues`, `terminals`, `docs/` y `schema/arch/stack.md`.

## [2026-12-28] update | intro, pantallas vacías, árbol y menú del clic derecho
- Primera apertura con intro y pregunta por el proyecto; el inicio y las zonas vacías cambian la lista de atajos por botones. El árbol, con filas más altas y borde en la elegida; el menú, con atajos. Cuatro fuentes nuevas.
- `projects`, `settings`, `design-system.md` y `schema/arch/styles.md` (fuentes).

## [2026-12-28] update | tests de Angular aislados
- Cada archivo de test se ejecuta aislado (`angular.json`): los de sonido ya no dependen del orden.

## [2026-12-27] update | instalar desde la lista de errores
- «Instalar» ya no abre Ajustes: instala lo que falta.

## [2026-12-27] update | errores sin preguntar
- «Preguntar por proyecto» empieza apagado.

## [2026-12-27] update | panel de errores en tarjetas
- Permiso y lenguajes que faltan, cada uno en una tarjeta; la de lo que falta sale también con los errores a la vista.

## [2026-12-27] update | retoques de las pantallas de lenguajes y errores
- «¿Con qué programas?» con «Ver todos», botones del mismo ancho, textos más cortos, cuadro del error y espera de Java.

## [2026-12-27] update | errores de Java y Spring Boot
- `errors`: `jdtls` y Lombok, espejo del proyecto, ciclo de vida, requisitos, mensajes, límites, medidas, pruebas y decisiones. `settings` y `editor` al día.
- `overview.md`, `index.md` y `schema/arch/stack.md`.

## [2026-12-27] update | errores de HTML, CSS y SCSS
- `errors`: revisión de HTML, CSS y SCSS, avisos en azul, tercer servidor, paquetes, mensajes, límites, medidas y decisiones. `editor`, `files`, `terminals` y `settings` al día.
- `design-system.md` (color `info`), `overview.md`, `index.md` y `schema/arch/stack.md`.

## [2026-12-27] update | errores de Angular
- `errors`: plantillas en todo el proyecto y en lo abierto, segundo servidor, paquete `angular`, mensajes, límites, memoria y decisiones. `editor` y `settings` al día.
- `overview.md`, `files`, `terminals`, `index.md` y `schema/arch/stack.md`.

## [2026-12-27] update | lenguajes que se instalan
- `errors`: paquetes, «Dejar de preguntar», oferta en la lista, fuentes y gravedad; `typescript-language-server` ya no va incluido. `settings`: «Lenguajes», «Idioma» y la ventana «¿Con qué programas?».
- `overview.md`, `editor`, `projects`, `design-system.md`, `index.md`, `schema/arch/stack.md`, `docs/linux.md` y `raw/roadmap.md`.

## [2026-12-27] update | posición en el Markdown con formato
- `editor`: cada pestaña recuerda por dónde se iba en la vista con formato.

## [2026-12-27] update | usuario de GitHub
- El usuario de GitHub pasa a ser `maikissh`: enlaces, «Acerca de» e identificadores `io.github.maikissh.nitu` y `.dev`, que cambian el nombre de la carpeta de datos.

## [2026-12-27] update | búsqueda propia en el editor
- Sustituye al panel de CodeMirror: opciones dentro del campo, flechas y sustituir plegado. Sin el botón «todas».

## [2026-12-27] update | más aire en errores, issues y las ventanas de agentes y nueva issue
- Estados vacíos con `c-empty`, filas de issues más altas y detalle en tarjeta, opciones como tarjetas y la ventana
  sin botón de cerrar ya no enseña el borde de foco.

## [2026-12-27] update | issues: empezar, abrir agente y terminar
- `issues`: «Empezar», «Abrir agente» y «Terminar», el texto que recibe el agente, mensajes, pruebas y dos decisiones. `terminals`: abrir un agente con un texto escrito.
- `overview.md` e `index.md` al día.

## [2026-12-27] update | issues: crear issues
- `features/issues/index.md`: ventana «Nueva issue», etiquetas, fallos a medias, mensajes, lo que falta probar y dos decisiones.
- `overview.md`, `design-system.md` (`issue-form`) e `index.md`: descripción.

## [2026-12-27] update | issues: tablero y lista de issues de GitHub
- Creada `features/issues/index.md`: requisitos, avisos, tablero, columnas, lista, datos, límites y cuatro decisiones.
- `projects`, `settings`, `changes`: cuarta vista, `issueBoard` y el tablero en Ajustes. `overview.md`, `design-system.md` e `index.md`.

## [2026-12-27] update | changes: la fila plegada del diff
- Pasa a ser una banda redondeada con `↕` en el margen, que también despliega.

## [2026-12-27] update | nuevo orden de las fases
- Windows pasa a la fase 8, macOS sigue en la 9 y la distribución oficial es la 10. Fase 4 cerrada.
- `overview.md` y `docs/windows.md`.

## [2026-12-27] update | errores con menos memoria
- `tsc` conserva su archivo incremental, Node limpia más a menudo y el servidor espera a la primera comprobación.
- Medidas nuevas en errores, con un proyecto de 1.492 archivos.

## [2026-12-27] update | errors: enviar un error al agente
- `errors`: envío desde la lista y desde el cuadro, límites, pruebas y dos decisiones. `editor`: el botón y su teclado.
- `terminals`: formato del error. `overview.md` e `index.md`: descripciones.

## [2026-12-27] update | errors: errores en el editor
- `errors`: servidor de lenguaje, ciclo de vida, memoria y una decisión. `editor`: subrayado, cuadro y `F8`.
- El límite de los archivos fuera de todo `tsconfig.json` ya no es el de la fase 1.
- `overview.md`, `design-system.md` y `schema/arch/stack.md` (`@codemirror/lint` y `typescript-language-server`).

## [2026-12-27] update | errors: errores de TypeScript del proyecto
- Creada `features/errors/index.md`: permiso, `tsc`, cuándo se comprueba, lista, límites y cuatro decisiones. `files` y `editor`: el rojo. `changes` y `projects`: tres vistas en el bloque derecho. `settings` y `projects`: «Buscar errores» y `checkErrors`.
- `overview.md`: qué hace hoy y datos. `design-system.md`: `errors-list`, `circle-alert`, `g--text-align-center` y los modificadores `--errors`. `index.md`: página nueva.

## [2026-12-27] update | fase 3 cerrada
- Probada por la persona en Linux. `changes`, `editor` y `overview.md`: al día con lo probado.

## [2026-12-27] update | changes: número del botón de cambios
- El número pasa de una etiqueta a una marca en la esquina del botón. `design-system.md`.

## [2026-12-27] update | editor: se pone al día con el disco
- `editor`: comprobación cada 2 s, franja de aviso, releer conserva el deshacer, pruebas y dos decisiones.
- `overview.md`: qué hace hoy. `design-system.md`: `c-notice--strip`. `index.md`: descripción del Editor.

## [2026-12-27] update | projects: animación al plegar la tarjeta
- `projects`: la línea de la rama se anima al plegar y desplegar; probado el foco en archivo y diff con `Ctrl + número`.
- `design-system.md`: `project-list__fold` y `__fold-content`.

## [2026-12-27] update | changes: diff y envío al agente
- `changes`: pestaña de diff, plegados, casos, envío, pruebas y tres decisiones. `terminals`: formato `(diff)`. `editor`, `projects` y `files`: la pestaña de diff y cómo se guarda.
- `overview.md`: qué hace hoy y datos. `design-system.md`: `diff-added`, `diff-removed`, `c-view-header` y `_code-diff.scss`. `index.md`: descripción de Cambios.
- `projects`: el foco al cambiar con `Ctrl + número` y lo probado. `settings`: lo probado del enlace de «Acerca de».

## [2026-12-27] update | changes: lista de archivos modificados
- Creada `features/changes/index.md`, con su decisión. `files`: datos comunes y botón. `projects`: el bloque derecho. `editor`: `Ctrl + Shift + G`. `settings`: atajos con la ventana abierta.
- `overview.md`: qué hace hoy. `design-system.md`: `changes-list`, `l-stack`, `file-diff` y usos de `danger` y `c-tag`. `index.md`: página nueva.

## [2026-12-27] update | projects: cambiar de proyecto con el teclado
- `projects`: `Ctrl + número` y una decisión. `terminals`: la tecla se la queda Nitu. `overview.md`.

## [2026-12-27] update | settings: autoría en «Acerca de»
- «Creado por Daniel (@ilymaiki)», con el nombre enlazado a su GitHub.

## [2026-12-26] update | projects: nombre propio y ajustes desde el clic derecho
- `projects`: menú «Ajustes del proyecto» y el dato `name`. `settings`: campo de nombre en «Proyectos».

## [2026-12-26] update | projects: botones para abrir una terminal al lado o debajo
- `projects`: junto al «+», dos botones dividen la zona y abren una shell a la derecha o debajo.

## [2026-12-26] update | editor: fuera la línea bajo las pestañas
- `design-system.md`: `editor-tabs__bar` ya no separa con una línea; solo se pinta al soltar una pestaña en ella.

## [2026-12-26] update | settings: aplicar y aceptar, ventana más pequeña y zoom del 50 % al 250 %
- `settings`: cambios pendientes hasta «Aplicar» o «Aceptar», pregunta al salir, tamaño de la ventana y zoom. `design-system.md`: `dialog--medium`.

## [2026-12-26] update | files y editor: mover archivos
- `files`: mover arrastrando o con cortar y pegar, «Deshacer», el clic en el hueco, lo que cambia al renombrar, límites y una decisión. `editor`: pestañas, vistas y textos sin guardar siguen la ruta. `projects`: datos.
- `overview.md`: el árbol. `design-system.md`: `file-tree`, `c-notice`, opciones desactivadas del menú y `shared/drag`. `index.md`: descripción de Archivos.

## [2026-12-26] update | settings y terminals: notificaciones
- `settings`: «Avisos» pasa a «Notificaciones», con sonidos, volumen, probarlos y notificación según el caso. `terminals`: avisos, datos de `alerts`, pruebas pendientes y una decisión. `overview.md`: datos.
- `design-system.md`: `c-range` y `disabled` en `button`, `c-select` y `c-switch`. `index.md`: descripción de Ajustes.

## [2026-12-26] update | settings y projects: color e icono de los proyectos
- `settings`: apartado Proyectos. `projects`: color e icono en la lista y los datos, una decisión y un pendiente menos. `overview.md`: datos.
- `design-system.md`: funciones `project-*`, `project-settings-list`, nueve iconos, `focus-ring` y `--keyboard`, que arregla el foco entre radios, también en `c-theme-picker`. `index.md`: descripción de Proyectos.

## [2026-12-26] update | settings y terminals: letra y tamaño de las terminales
- `settings`: apartado Terminales. `terminals`: letra y tamaño, lista de letras, datos y una decisión. `overview.md`: datos.
- `design-system.md`: `c-select--wide`, `c-code-sample` y la letra de las terminales. `index.md`: descripciones de Ajustes y Terminales.

## [2026-12-26] update | settings: animaciones y editor
- `settings`: reducir animaciones, transición entre claro y oscuro y apartado Editor. `editor`: tamaño de letra, ajuste de línea y tabulación. `overview.md`: `reduceMotion` y `editor`. `design-system.md`: `c-select`, `c-code-sample`, `c-switch--always-moves` y `nt-theme-reveal`.

## [2026-12-26] update | settings: ventana nueva
- `settings`: se cierra con la X, filas en tarjetas, interruptores, miniaturas del tema, apartado Proyectos y opciones «Próximamente»; cambia la decisión sobre lo que no funciona. `projects`: Worktrees se cierra con la X. `design-system.md`: sus piezas.

## [2026-12-26] update | editor y terminales: modo de los .md, PDF y comandos rápidos
- `editor`: el modo de cada `.md` se recuerda y los `.pdf` se ven. `terminals`: comandos rápidos. `design-system.md`: sus estilos y el icono `play`.

## [2026-12-26] update | editor: zoom en imágenes
- El clic amplía la imagen, con el puntero en lupa.

## [2026-12-26] update | editor: imágenes; files: árbol al día
- Las imágenes se ven en su pestaña y los `.svg` tienen vista previa.
- El árbol y las marcas de git se actualizan solos con la ventana delante.

## [2026-12-26] update | fase 2 cerrada
- La persona da por finalizada la fase de terminales; marcada en el roadmap.

## [2026-12-26] update | terminals: Shift + Intro
- Baja de línea sin enviar.

## [2026-12-26] update | terminals: tildes
- Las teclas muertas ya no repiten texto en las terminales en Linux.

## [2026-12-26] update | files: marcas de carpeta como en Orca
- Todas las carpetas se marcan; lo modificado manda sobre lo nuevo y lo borrado no cuenta.

## [2026-12-26] update | files: marcas solo en las carpetas de arriba
- Las carpetas anidadas no llevan color ni letra.

## [2026-12-26] update | files: colores de los cambios
- Solo el nombre lleva color; una carpeta con algo nuevo dentro sale como nueva.

## [2026-12-26] update | files: iconos en el árbol
- Carpetas y archivos con icono; sin flecha en las carpetas vacías.

## [2026-12-26] update | pestañas en píldora
- Sin raya verde: la activa lleva fondo y borde. Iconos más pequeños.

## [2026-12-26] update | la ✕ esconde en la bandeja
- Se sale desde el icono. La carpeta de las shells y los textos pendientes se guardan también al esconder.

## [2026-12-26] update | laterales animados
- Se deslizan al esconderlos y al mostrarlos. Catálogo: `l-panels__rail` y `__handle--hidden`.

## [2026-12-26] update | icono en la bandeja
- Con «Mostrar» y «Cerrar». `docs/Linux.md` pide `libayatana-appindicator`.

## [2026-12-26] update | aviso de enviar al agente
- Flota abajo, se cierra con ✕ y se quita solo a los 5 s.

## [2026-12-26] update | editor: Markdown nuevo vacío
- Al cerrarlo vacío va a la papelera.

## [2026-12-26] update | sin «Recargar»
- El menú del sistema ya no sale en los huecos de la app.

## [2026-12-26] update | aspecto, animaciones y búsqueda de archivos
- Bloques más juntos, menús y pestañas animados, menú «+» y panel de uso al estilo de Orca. La búsqueda de archivos está siempre visible y `Ctrl + F` la enfoca fuera del editor y de las terminales.

## [2026-12-26] update | terminals: uso de Claude
- El límite de 5 horas y el semanal, en el panel de proyectos. Catálogo: `agent-usage` y `c-panel__body`.

## [2026-12-26] update | cambios de interfaz
- Sin confirmaciones al cerrar, división arrastrando al borde (sin botón), ✕ solo en la activa, botón central en el árbol, `Ctrl + L`, `Ctrl + Retroceso`, menú «+» más grande y animado, y cabeceras alineadas.

## [2026-12-26] update | zonas y enviar al agente
- `projects`: zonas, sus datos y su decisión. `terminals`: enviar al agente, shell de la cuenta, permisos, medidas, pruebas y pendientes. `editor`: zonas, menú del clic derecho y pendientes.
- `overview.md`, `files` y `design-system.md` (`c-choice`, `zone-grid`, `floating-menu`), al día.

## [2026-12-26] update | terminals: estado y avisos, menú «+» y agentes habilitados
- `terminals`: estados, sonido y notificación. `settings`: «Avisos» y la pregunta «¿Qué agentes usas?». `projects`, `editor`, `overview.md` y `design-system.md`, al día.
- Se quitan el historial de lo cerrado y el buscador del menú, con su decisión reescrita. «Nuevo archivo» crea `sin-titulo.md` y los agentes llevan sus logos.

## [2026-12-26] update | terminals: menú «+» y agentes
- `terminals`: menú «+», Claude y OpenCode, retomar, historial, preguntas al cerrar, datos y decisiones. `settings`: apartado «Agentes».
- `projects`, `editor` y `overview.md`: agentes y campos nuevos. `design-system.md`: `new-tab-menu` e iconos.

## [2026-12-26] update | terminals: shells en pestañas
- `terminals` describe la feature, con dos decisiones nuevas. `projects`, `editor` y `search`: pestañas compartidas, datos y atajos.
- `overview.md`: qué hace hoy y el fallo del emoji. `design-system.md`: `terminal-view`, colores de la terminal, `__bar` e icono.

## [2026-12-26] update | dos apps: Nitu y Nitu Dev, con una sola instancia de cada una
- La de diario se instala fuera del repositorio con `npm run install:local`. Datos aparte.
- `overview.md`: las dos apps, datos, instancia única y sus decisiones. `settings`: nombre en «Acerca de».

## [2026-12-26] update | agentes solo por CLI
- El chat sale de las fases. `terminals` y `overview.md`, al día.

## [2026-12-26] update | fase 1 cerrada
- Revisada en la app. `overview.md`: estado de las pruebas y memoria.

## [2026-12-26] update | zoom: del 25 % al 500 %, con aviso del porcentaje
- Sale un momento en el centro al cambiarlo.

## [2026-12-26] update | zoom, carpetas desplegadas y tamaño de la ventana
- Zoom con teclas y, si se activa, con la rueda. Vuelven las carpetas desplegadas y el tamaño de la ventana.

## [2026-12-26] update | letra de la interfaz: Figtree
- Sustituye a Geist. La del código no cambia.

## [2026-12-26] update | files: renombrar en el árbol y eliminar sin preguntar
- Se quitan las ventanas de renombrar y eliminar.

## [2026-12-26] update | editor: Markdown con formato, vista previa de HTML y clic central
- Los `.md` se leen y editan con formato; los `.html` tienen vista previa; el botón central cierra la pestaña.

## [2026-12-26] update | menú de clic derecho compacto
- Filas y letra más pequeñas; si no cabe desde el puntero, se abre hacia arriba o hacia la izquierda.

## [2026-12-26] update | files: crear en el propio árbol
- El nombre del archivo o carpeta nuevos se escribe en una fila del árbol, sin diálogo.

## [2026-12-24] update | files: menú de cada entrada
- Copiar ruta, duplicar, abrir carpeta contenedora, renombrar y eliminar (a la papelera).

## [2026-12-24] update | menú de clic derecho y cierre animado
- Crear pasa al menú de clic derecho del árbol. «Descartar» pasa a «No guardar». `Esc` también anima la salida.

## [2026-12-24] update | files: crear archivos y carpetas
- El panel de archivos crea archivos y carpetas. Deja de ser de solo ver.

## [2026-12-24] update | files: buscar y actualizar
- El panel de archivos tiene una lupa y un botón de actualizar.

## [2026-12-24] update | entrada de los diálogos
- Todos los diálogos entran y salen con la misma animación.

## [2026-12-24] update | ajustes más grande
- La ventana de Ajustes ocupa casi toda la de la app.

## [2026-12-24] update | editor: ajuste de línea
- Las líneas largas pasan a la línea de abajo.

## [2026-12-24] update | botones dentro de sus paneles
- Sin barra de arriba: plegar va en cada panel y Ajustes en el de proyectos.

## [2026-12-24] update | barra del espacio de trabajo
- Sin logo ni nombre: una barra con botones para esconder cada lateral y el engranaje de Ajustes.

## [2026-12-24] update | projects: ordenar
- Los proyectos se pueden mover arrastrando o con `Alt` y las flechas.

## [2026-12-24] update | files y projects: cambios sin commit y plegar
- El árbol marca lo modificado y lo nuevo según `git status`. Cada proyecto se puede plegar.

## [2026-12-24] update | projects: aspecto del panel
- Buscador con lupa, iconos de añadir carpeta y worktrees (ventana vacía) y cada proyecto con su tarjeta de rama.

## [2026-12-24] update | projects: rama y buscador
- El panel deja de tener subcarpetas: muestra la rama de cada proyecto y un buscador. Desaparecen `expanded` y `folder`.

## [2026-12-24] schema | rust 1.94
- `schema/arch/stack.md` pide Rust 1.94: lo exige `tauri-plugin-dialog`.

## [2026-12-24] update | settings, recuperación y repaso de estilos
- Creada `features/settings/index.md`. `projects` y `editor`: recuperación al reabrir, textos huérfanos y pendientes.
- `overview.md`: Ajustes, recorrido de la fase 1 y límite de dos instancias. `design-system.md`: al día con los estilos (mixins, `c-detail-row`, `settings-dialog`, `l-page`, tokens).

## [2026-12-24] update | search: búsquedas por nombre y por texto
- Creada `features/search/index.md`, con su decisión. `projects`, `files` y `editor`: enlaces a las búsquedas.
- `overview.md`: las búsquedas ya funcionan. `design-system.md`: `search-panel`, `dialog--large` y `list-window`.

## [2026-12-24] update | editor: pestañas, guardado y textos sin guardar
- Creada `features/editor/index.md`, con sus decisiones. `projects`: pestañas por proyecto y pregunta al quitar uno. `files`: ya abre.
- `overview.md`: qué hace hoy, datos y fallos de WebKitGTK resueltos. `design-system.md`: `editor-tabs`, colores de sintaxis y estilos de CodeMirror.

## [2026-12-24] update | projects y files: proyectos y árbol
- Creadas `features/projects/index.md` (con la pantalla de inicio, que sale de `overview.md`) y `features/files/index.md`.
- `overview.md`: qué hace hoy, datos guardados y pruebas. `design-system.md`: bloques, layouts, utilidades y piezas nuevas.

## [2026-12-24] update | base y pantalla de inicio
- Creado `design-system.md`. `overview.md`: la app ya existe, qué hace, sus datos y tres decisiones globales.

## [2026-12-24] schema | linux primero
- Se desarrolla primero en Linux y Windows se adapta después de la fase 4 (`CLAUDE.md` y roadmap).
- El stack pasa a `schema/arch/stack.md`, todo decidido.

## [2026-12-24] update | cierre de la fase 0
- Wiki creada con las conclusiones y las decisiones de terminales.
- Borrado `prototype/`; las guías de `docs/` quedan en instalar y clonar.

## [2026-12-29] update | comentarios en verde
- La ventana de la licencia destaca los títulos y sangra las listas (`license-text`).
- Los comentarios del código y de los `.md` van en el verde de la app. También las líneas con `#` de `.gitignore`, `.env`,
  `Dockerfile`, `Makefile`, shell, `.toml`, `.properties` y `.conf`.

## [2027-01-01] update | `claude` escrito a mano
- Una terminal normal también tiene estado y avisos cuando en ella se escribe `claude`, en Linux, macOS y Windows.
- Probado en la app en Linux con fish y un `claude` simulado; la función, además, en bash y zsh. Sin probar en Windows
  ni en macOS.
