---
description: "Ficheros de código de editor."
---

# Código

En `src/app/features/editor/`. Datos: [contenido de archivos](../../data/files/contents.md) y [pestañas y zonas](../../data/projects/workspace.md). Rust: [archivos](../../rust/archivos.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `editor-tabs` | `nt-editor-tabs`: la barra de pestañas; `-labels` los nombres, `-menu` el menú y `-keys` el teclado. |
| `editor-view` | `nt-editor-view`: elige qué vista toca para la pestaña activa. |
| `code-editor` | `nt-code-editor`: CodeMirror; `-problem` el texto del cuadro de un error. |
| `editor-questions` | `nt-editor-questions`: preguntas de guardar, cerrar (también una fijada) y conflicto. |
| `markdown-editor` | `nt-markdown-editor`: Markdown con formato. |
| `file-preview` | `nt-file-preview`: vista previa de HTML y PDF. |
| `image-view` | `nt-image-view`: imágenes y su zoom. |

## logic/documents

| Fichero | Qué hace |
| --- | --- |
| `editor-documents` | `EditorDocuments`, lo que usan los demás: escribir, guardar, sobrescribir, recargar y mover. |
| `document-watch` | Parte de `EditorDocuments`: mirar qué ha cambiado en el disco. |
| `document-contents` | Parte de `EditorDocuments`: cargar un documento, ponerle el texto y guardar el borrador. |
| `document-registry` | Parte de `EditorDocuments`: los documentos abiertos, a quién se avisa y la cola. |
| `editor-document` | Los tipos (`EditorDocument`, `DiskOutcome`…) y `documentKey`. |
| `disk-reading` | Leer un archivo del disco con su sello y su lenguaje. |
| `document-saving` | `DocumentSaving`: guardar con sus preguntas. |
| `text-change` | Calcula el cambio mínimo entre dos textos. |
| `unreadable-reasons` | Texto de por qué no se puede abrir un archivo. |
| `relocate-failure` | `RelocateFailure`: por qué no se ha podido mover, con la frase en el idioma activo. |

## logic/tabs

| Fichero | Qué hace |
| --- | --- |
| `tab-closing` | `TabClosing`: cerrar una pestaña, preguntando si tiene cambios sin guardar o está fijada. |
| `tab-drag` | `TabDrag`: la copia que sigue al ratón y el hueco que abren las demás.
| `tab-drop` | Dónde cae la pestaña arrastrada, en una barra o en una zona. | |
| `editor-panel-ids` | Ids que unen cada pestaña con su panel. |

## logic/markdown

| Fichero | Qué hace |
| --- | --- |
| `markdown-document` | El documento de Markdown con formato y sus acciones. |
| `empty-items` | Los puntos de lista vacíos, sin `<br />`. |
| `marked-tasks` | Las tareas `[✅]` y `[❌]` como casillas. |
| `front-matter` | Separa el frontmatter del texto. |

## logic/view

| Fichero | Qué hace |
| --- | --- |
| `editor-views` | `EditorViews`: si cada archivo se ve como código o con su otra vista. |
| `editor-extensions` | Extensiones de CodeMirror del editor y del visor. |
| `editor-languages` | Qué lenguaje es cada archivo y cómo se carga. En los de comentarios con `#` sin lenguaje propio (`.gitignore`, `.env`, shell, `.toml`…), solo marca esas líneas. |
| `editor-phrases` | Los textos de CodeMirror y su etiqueta, que se reconfiguran al cambiar de [idioma](../../general/idiomas.md#qué-cambia-con-el-idioma). |
| `editor-problems` | Subrayados, cuadro de error y su botón. |
| `editor-reveal` | `EditorReveal`: ir a una línea de un archivo. |
| `editor-search-panel` | El panel de buscar dentro del archivo. |
| `cursor-visibility` | Arreglo del cursor en WebKitGTK al escribir. |
| `selection-release` | Suelta la selección al perder el foco. |
| `selected-passage` | El trozo seleccionado y sus líneas, para el agente. |
| `view-kind` | Qué vista corresponde a cada archivo. |
| `image-zoom` | El siguiente paso de zoom de una imagen. |

## Por parte

| Qué | Código |
| --- | --- |
| Pantalla | `src/app/features/editor/components/`: `editor-tabs`, `editor-view`, `code-editor` y `editor-questions` |
| Documentos, guardado y cierre | `src/app/features/editor/logic/` |
| Pestañas y textos sin guardar | `src/app/data/projects/workspace/tabs.ts` y `data/files/` |
| Disco | `src-tauri/src/text_file.rs` y `drafts.rs` |
