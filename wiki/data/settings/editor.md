---
description: "Ajustes del editor y de la ortografía."
---

# editor

En `src/app/data/settings/editor/`.
| Fichero | Qué hace |
| --- | --- |
| `editor-settings.ts` | Tamaño de letra, ajuste de línea, tabulación y lo que se guarda de la ortografía. |
| `spelling-settings.ts` | Los idiomas que se revisan y las palabras propias: añadir, quitar y limpiar. |
| `spell-checker.ts` | Las llamadas a [Rust](../../rust/ortografia.md): revisar y sugerir. |

- En `editor` de `data.json` se guarda solo lo que difiere del valor inicial: `spellCheck` (encendido),
  `spellingLanguage` (sin elegir, el de la app) y `ownWords`.
- Las palabras propias van sin espacios alrededor, sin vacías y sin repetir, sin distinguir mayúsculas.
