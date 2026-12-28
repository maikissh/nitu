---
description: "Ajustes del editor y de las terminales."
---

# Ajustes del editor y de las terminales

## Editor

| Opción | Valores | Al empezar |
| --- | --- | --- |
| «Tamaño de letra» | De 10 a 24 px, de 2 en 2 | 14 px |
| «Ajuste de línea» | Sí o no | Sí |
| «Tabulación» | «Predeterminada», 2, 4 u 8 | «Predeterminada» |

- Debajo del tamaño hay una muestra de código que cambia con él.
- A qué afecta cada una, en el [editor](../editor/codigo-del-editor.md#opciones).
- Se guardan en `editor` de `data.json`, solo lo que difiere del valor inicial
  (`data/settings/editor/editor-settings.ts`).

## Terminales

| Opción | Valores | Al empezar |
| --- | --- | --- |
| «Preguntar antes de cerrar una pestaña fijada» | Sí o no | Sí |
| «Letra» | JetBrains Mono, la primera, y las de ancho fijo instaladas en el sistema | JetBrains Mono |
| «Tamaño de letra» | De 10 a 24 px, de 2 en 2 | 14 px |

- La primera es la pregunta de las [pestañas fijadas](../editor/ordenar-y-fijar.md#fijar) (`closePinnedUnasked`).
- Debajo hay una muestra de terminal que cambia con la letra y su tamaño.
- La lista se pide al abrir el apartado. Mientras llega, o si falla, solo están JetBrains Mono y la elegida; si
  falla, se dice: «No se han podido leer las letras instaladas.»
- Una letra elegida que ya no está instalada sigue en la lista, con «(No instalada)».
- Cómo se aplican, en las [terminales](../terminals/pantalla.md#letra-y-tamaño).
- La letra y su tamaño se guardan en `terminal` de `data.json`, solo lo que difiere del valor inicial
  (`data/settings/terminals/terminal-settings.ts`).
