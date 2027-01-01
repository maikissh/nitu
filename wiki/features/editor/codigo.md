---
description: "Ficheros de código de editor."
---

# Código

En `src/app/features/editor/`. Datos: [contenido de archivos](../../data/files/contents.md), [pestañas y zonas](../../data/projects/workspace.md) y [ajustes del editor](../../data/settings/editor.md). Rust: [archivos](../../rust/archivos.md), [portapapeles](../../rust/portapapeles.md) y [ortografía](../../rust/ortografia.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `editor-tabs` | `nt-editor-tabs`: la barra de pestañas; `-labels` los nombres, `-menu` el menú y `-keys` el teclado. |
| `editor-view` | `nt-editor-view`: elige qué vista toca para la pestaña activa. |
| `code-editor` | `nt-code-editor`: CodeMirror; `-problem` el texto del cuadro de un error. |
| `editor-questions` | `nt-editor-questions`: preguntas de guardar, cerrar (también una fijada) y conflicto. |
| `markdown-editor` | `nt-markdown-editor`: Markdown con formato. |
| `link-card` | `nt-link-card`: la tarjeta con la dirección de un enlace. |
| `file-preview` | `nt-file-preview`: vista previa de HTML y PDF. |
| `image-view` | `nt-image-view`: imágenes y su zoom. |

## logic/documents

| Fichero | Qué hace |
| --- | --- |
| `registry/editor-documents` | `EditorDocuments`, lo que usan los demás; cada cosa la hace uno de los de abajo. |
| `registry/open-documents` | `OpenDocuments`: los documentos abiertos y a quién se avisa. |
| `registry/document-queue` | `DocumentQueue`: lo que toca disco, de uno en uno. |
| `disk/document-watch` | `DocumentWatch`: mirar qué ha cambiado en el disco. |
| `disk/document-loading` | `DocumentLoading`: abrir y cargar un documento. |
| `disk/document-writing` | `DocumentWriting`: guardar, sobrescribir y volver a lo del disco. |
| `contents/document-edits` | `DocumentEdits`: lo escrito y su borrador. |
| `contents/document-states` | `DocumentStates`: el estado de CodeMirror de cada documento. |
| `contents/document-updates` | `DocumentUpdates`: aplicar lo del disco y avisar si hay algo más nuevo. |
| `contents/document-appearance` | `DocumentAppearance`: ajustes e idioma en los documentos abiertos. |
| `contents/editor-document` | Los tipos (`EditorDocument`, `DiskOutcome`…) y `documentKey`. |
| `disk/disk-reading` | Leer un archivo del disco con su sello y su lenguaje. |
| `disk/document-saving` | `DocumentSaving`: guardar con sus preguntas. |
| `contents/text-change` | Calcula el cambio mínimo entre dos textos. |
| `disk/unreadable-reasons` | Texto de por qué no se puede abrir un archivo. |
| `moving/document-moving` | `DocumentMoving`: llevar los documentos abiertos a su ruta nueva. |
| `moving/relocate-failure` | `RelocateFailure`: por qué no se ha podido mover, con la frase en el idioma activo. |

## logic/tabs

| Fichero | Qué hace |
| --- | --- |
| `tab-closing` | `TabClosing`: cerrar una pestaña, preguntando si tiene cambios sin guardar o está fijada. |
| `tab-drag` | `TabDrag`: la copia que sigue al ratón y el hueco que abren las demás. |
| `tab-drop` | Dónde cae la pestaña arrastrada, en una barra o en una zona. |
| `editor-panel-ids` | Ids que unen cada pestaña con su panel. |

## logic/markdown

| Fichero | Qué hace |
| --- | --- |
| `markdown-document` | El documento de Markdown con formato y sus acciones. |
| `editing/edit-reports` | Avisa de cada edición al momento y manda escribir el Markdown tras una pausa, o antes si se pide. |
| `blocks/empty-items` | Puntos, casillas y líneas vacías sin `<br />`, respetando los escritos. |
| `editing/marked-tasks` | Las tareas `[✅]` y `[❌]` como casillas, y la casilla vacía. |
| `blocks/centered-blocks` | Centra lo que va entre etiquetas `align="center"` y las esconde, solo al verlo. |
| `resources/linked-path` | De la dirección de una imagen o un enlace a la ruta del archivo, o nada si es remota o está fuera del proyecto. |
| `blocks/heading-anchor` | El ancla de cada título, como en GitHub, y a cuál lleva una. |
| `resources/shown-images` | Las imágenes y las etiquetas `<img>`, solo al verlas. |
| `blocks/heading-rule` | `#` y un espacio ponen el nivel escrito. |
| `editing/list-keys` | `Enter` y `Borrar` en las listas. |
| `blocks/marked-blocks` | Los bloques que toca la selección, su sitio en el archivo y su texto. |
| `selection/marked-passage` | Esos bloques convertidos en líneas del archivo y su texto. |
| `editing/pointer-and-clipboard` | El cursor del menú, la palabra que hay bajo él, cortar, copiar y pegar. |
| `blocks/front-matter` | Separa el frontmatter del texto. |
| `spelling/spelled-words` | Las palabras del documento que se revisan, con su sitio, y la que hay en una posición. |
| `spelling/spelling-marks` | El subrayado de las mal escritas y la que hay bajo el menú o el cursor. |
| `spelling/checked-words` | `CheckedWords`: pregunta a Rust, recuerda lo respondido y descarta las palabras propias. |
| `editing/word-replacement` | Cambia una palabra por una sugerencia. |

## logic/view

| Fichero | Qué hace |
| --- | --- |
| `setup/editor-views` | `EditorViews`: si cada archivo se ve como código o con su otra vista. |
| `setup/editor-extensions` | Extensiones de CodeMirror del editor y del visor. |
| `panels/editor-menu` | «Cortar», «Copiar», «Pegar» y «Enviar al agente», del menú del código y del de Markdown (este añade delante «Casilla»). |
| `setup/editor-languages` | Qué lenguaje es cada archivo y cómo se carga. En los de comentarios con `#` sin lenguaje propio (`.gitignore`, `.env`, shell, `.toml`…), solo marca esas líneas. |
| `setup/editor-phrases` | Los textos de CodeMirror y su etiqueta, que se reconfiguran al cambiar de [idioma](../../general/idiomas.md#qué-cambia-con-el-idioma). |
| `panels/editor-problems` | Subrayados, cuadro de error y su botón. |
| `panels/editor-reveal` | `EditorReveal`: ir a una línea de un archivo. |
| `panels/editor-search-panel` | El panel de buscar dentro del archivo. |
| `selection/cursor-visibility` | Arreglo del cursor en WebKitGTK al escribir. |
| `selection/selection-release` | Suelta la selección al perder el foco. |
| `selection/selected-passage` | El trozo seleccionado y sus líneas, para el agente. |
| `setup/view-kind` | Qué vista corresponde a cada archivo. |
| `setup/image-zoom` | El siguiente paso de zoom de una imagen. |

## Por parte

| Qué | Código |
| --- | --- |
| Pantalla | `src/app/features/editor/components/`: `editor-tabs`, `editor-view`, `code-editor` y `editor-questions` |
| Documentos, guardado y cierre | `src/app/features/editor/logic/` |
| Pestañas y textos sin guardar | `src/app/data/projects/workspace/tabs.ts` y `data/files/` |
| Disco | `src-tauri/src/files/text_file.rs` y `drafts.rs` |
