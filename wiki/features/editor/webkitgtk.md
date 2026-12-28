---
description: "Cursor y selección en WebKitGTK."
---

# Cursor y selección en WebKitGTK

| Fallo | Arreglo |
| --- | --- |
| La memoria sube a varios GB si se escribe con el cursor fuera de la vista | `revealCursor` lo trae antes (`cursor-visibility.ts`) |
| El cursor cambia de columna al moverse por líneas sin pintar | `cursor-visibility.ts`. La causa está en `posAtCoordsImprecise` de `@codemirror/view` 6.44.5: revisar al actualizarlo |
| Al perder el foco, la selección seguía puesta y teclear en otro sitio escribía en el archivo | El editor la suelta (`selection-release.ts`) |
