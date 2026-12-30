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
| «Revisar la ortografía» | Sí o no | Sí |
| «Idioma de la ortografía» | «Español», «Inglés» o «Los dos» | El de la app |

- Debajo del tamaño hay una muestra de código que cambia con él.
- A qué afectan las tres primeras, en el [editor](../editor/codigo-del-editor.md#opciones); las de ortografía, en
  [ortografía](../editor/ortografia.md).
- Mientras no se elige idioma, sigue al de la app. Elegir el que ya se ve no lo fija.
- Con la ortografía apagada, el idioma está desactivado.
- «Mis palabras» solo sale si hay alguna, cada una con una ✕ para quitarla. Al quitarla, el foco pasa a la ✕ siguiente
  o a la anterior, y sin ninguna, a «Revisar la ortografía».
- Todo se guarda con «Aplicar» o «Aceptar», también las palabras quitadas.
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
