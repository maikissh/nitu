---
description: "Leer, guardar y conservar el contenido de los archivos, y leer el portapapeles."
---

# contents

En `src/app/data/files/contents/`.
| Fichero | Qué hace |
| --- | --- |
| `text-files.ts` | Llamadas a Rust: leer, consultar, guardar y sobrescribir. |
| `text-contents.ts` | Saltos de línea y BOM. |
| `drafts.ts` | La lista de textos sin guardar. |
| `code-files.ts` | Qué Markdown se ha dejado en código. |
| `preview.ts` | Permiso para la vista previa. |
| `clipboard.ts` | `readClipboard`: pide a [Rust](../../rust/portapapeles.md) el HTML y el texto del portapapeles. |
