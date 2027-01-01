---
description: "Dónde guarda Nitu sus datos."
---

# Datos

Se guardan en `data.json`, en la carpeta de datos de cada app, con el nombre de su
[identificador](apps-y-plataformas.md#las-dos-apps) (en Linux, normalmente `~/.local/share/<identificador>/`). Ahí va también lo
de la vista web. En Windows los datos van en `%APPDATA%\<identificador>` y la caché, con la vista web, en
`%LOCALAPPDATA%\<identificador>`; la copia de trabajo de Java, en
[una carpeta aparte](../features/errors/java.md#la-copia-en-windows). `data.json` no se crea hasta el primer cambio.
Los textos sin guardar van aparte, en `drafts/` ([editor](../features/editor/guardado.md#textos-sin-guardar)), y los
paquetes de los lenguajes, en `packages/` ([errores](../features/errors/lenguajes.md#lenguajes-instalados)). Los datos de
trabajo de Java van en la carpeta de caché de la app ([Java](../features/errors/java.md#java-y-spring-boot)).

| Qué guarda | Campos |
| --- | --- |
| Versión del formato | `version` (1) |
| Tema | `theme`: `dark`, `light` o `system` |
| Idioma | `locale`: `en` o `es`. Si falta, español, así que `en` siempre se escribe |
| Barra de título elegida en Linux | `titleBar`: `nitu`; si falta, la del sistema |
| Zoom | `zoom` y `wheelZoom` |
| Animaciones reducidas | `reduceMotion` |
| Editor y ortografía | `editor`: `fontSize`, `lineWrapping`, `tabSize`, `spellCheck`, `spellingLanguage` y `ownWords` |
| Terminales | `terminal`: `font` y `fontSize` |
| Atajos cambiados | `shortcuts` |
| Ancho de los bloques laterales y cuáles están escondidos | `panelWidths`, `hiddenPanels` |
| Ajustes de los agentes | `agents`, `agentsChosen` |
| Lenguajes elegidos y si ya se ha preguntado por ellos | `languages`, `languagesChosen` |
| Si se pide permiso en cada proyecto para buscar errores | `askErrorCheck` |
| Sonidos, volumen y notificaciones | `alerts` |
| Proyectos y cuál está activo | `projects`, `activeProject` |
| De cada worktree abierto, de qué proyecto es | `worktreeOf` |
| De cada proyecto, su color e icono | `color`, `icon` |
| De cada proyecto, si se buscan sus errores | `checkErrors` |
| De cada proyecto, su tablero de issues | `issueBoard` |
| De cada proyecto, sus pestañas (archivos, diff, terminales y agentes), la activa, las zonas y los agentes usados (y si se pregunta al cerrar una fijada) | `tabs`, `activeTab`, `zones`, `recentAgents`, `closePinnedUnasked` |

Las reglas de los proyectos, las pestañas y los anchos, en [proyectos](../features/projects/datos.md#datos).

- Rust escribe un archivo temporal y lo renombra sobre `data.json` (`src-tauri/src/storage/data_file.rs`). En Windows el
  renombrado se reintenta, porque un antivirus puede tener el archivo abierto un instante.
- Los cambios van en cola, uno detrás de otro. Si uno no se puede escribir, el estado no cambia.
- Un archivo está dañado si no es JSON en UTF-8, no es un objeto o su `version` no es 1 (también si es más
  nueva). Se aparta como `data.damaged-<milisegundos>.json`, se avisa y se empieza de cero.
- Si no se puede leer o apartar, se avisa y no se guarda nada en esa sesión.
- Un `theme` desconocido toma el inicial, y un `locale` desconocido, el español. Sin `data.json`, o dañado o
  ilegible, el [idioma](idiomas.md#cuál-toca-al-abrir) es el inglés.
- Los campos desconocidos se descartan.
