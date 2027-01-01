---
description: "Cambiar los atajos: qué teclas valen, cuáles están reservadas y cómo se restablecen."
---

# Atajos

Apartado «Atajos» de la [ventana de Ajustes](ventana.md). Código en `src/app/features/settings/components/shortcut-settings-list/`.

Las teclas de los 16 atajos de toda la app se cambian aquí, en seis grupos con su título: «General», «Buscar», «Pestañas y
terminales», «Editor», «Panel derecho» y «Zoom» (`shortcut-settings-list-groups.ts`). Las demás teclas, como copiar,
pegar o moverse, son fijas. En el resto de la wiki, las teclas de estos atajos son las de fábrica.

- Cada fila enseña sus teclas en un botón. Al pulsarlo pone «Pulsa las teclas», y la combinación nueva queda pendiente,
  con borde discontinuo, hasta «Aplicar» o «Aceptar».
- Mientras espera, ningún atajo de Nitu actúa, tampoco los del zoom.
- Pulsar solo un modificador sigue esperando. `Esc`, `Tab` o perder el foco cancelan; `Esc` no cierra Ajustes.
- Valen con `Ctrl` o `Alt`, con o sin `Shift`, y de `F1` a `F12`, solas o con modificadores.
- En «Ir a la pestaña» y «al proyecto o worktree» el número es la posición: se cambian los modificadores, pulsados con cualquier
  número del 1 al 9. También admiten `Shift`.
- Las teclas de fábrica de un atajo siempre valen para él, salvo que las tenga otro.

Si no se acepta, el motivo sale en la fila y se sigue esperando. Se comprueba también contra lo pendiente.

| Motivo | Cuándo |
| --- | --- |
| «Ya lo usa «…»» | Las tiene otro atajo |
| «Reservado» | Ver abajo |
| «Usa Ctrl o Alt» | La tecla va suelta o solo con `Shift` |
| «Tecla no válida» | Las demás teclas que no sirven, como `F13` o con la tecla `Super` |
| «Usa un número del 1 al 9» | En los de número, con otra tecla |

Reservadas:

- Con `Ctrl`, con o sin `Shift`: `C`, `V`, `X` e `Insert`.
- `Ctrl` con `Z`, `Y`, `A`, `M`, `B`, `I`, `E`, `Enter` o `Borrar`, y `Ctrl + Shift + Z`.
- `Ctrl` o `Alt` con las flechas.
- `F2`, `F3` y `F8` sin modificadores.
- En Windows, las que se queda el sistema: `Alt + F4`, `Alt + Espacio`, `Alt + Tab` y `Ctrl + Alt + Tab` (las cuatro
  también con `Shift`) y `Ctrl + Alt + Supr`.

Además:

- Cada atajo cambiado lleva «Restablecer». Si otro tiene ahora sus teclas de fábrica, no lo hace y dice cuál.
- «Restablecer todos», que sale si hay alguno cambiado, siempre funciona.
- Los cambios se guardan juntos, así que se pueden intercambiar dos atajos, pasando por unas teclas libres.
- Las teclas elegidas valen al momento en toda la app: menús, zona vacía, fila del zoom y terminales abiertas.
- `Ctrl + F` en el editor de código sigue siendo [su búsqueda](../editor/codigo-del-editor.md#editor-de-código), también
  siendo las teclas de «Filtrar el árbol».

## AltGr

Mientras se escribe con `AltGr` no actúa ningún atajo, aunque el sistema lo dé como `Ctrl + Alt`, y al elegir teclas
no cuenta como `Ctrl` ni como `Alt`. Sin probar con un teclado real en Windows.

## En macOS

- El modificador es `Cmd`. Las teclas se enseñan con `⌘`, `⌥`, `⌃` y `⇧`, sin «+».
- Los atajos de fábrica son los de Linux con `Cmd` en vez de `Ctrl`. Ir a la pestaña es `⌘1…9` y al proyecto o
  worktree, `⌥⌘1…9`. Este último, en el editor Markdown, gana a los encabezados `⌥⌘1…8` de Milkdown.
- Valen con `Cmd` o `Ctrl`, y las teclas de función. El motivo de una tecla suelta es «Usa ⌘ o ⌃».
- Con `Cmd + Alt` cuenta la tecla física, no el símbolo que escribe `Alt`.
- Reservadas: `⌘C`, `⌘V` y `⌘X`, con o sin `Shift`; `⌘Z`, `⇧⌘Z`, `⌘A`, `⌘B`, `⌘I`, `⌘E`, `⌘Enter` y `⌘Borrar`;
  `⌃C` y `⌃V`; `Cmd` o `Ctrl` con las flechas; `F2`, `F3` y `F8`.
- Las que se queda el sistema: `⌘Q`, `⌘H`, `⌘M`, `⌘Tab`, `⌘Espacio`, ``⌘` `` (`⌘Tab` y ``⌘` `` también con `⇧`) y `⇧⌘3`, `⇧⌘4` y `⇧⌘5`.
- Las teclas fijas también usan `Cmd` donde el resto de la wiki dice `Ctrl`: cortar, copiar y pegar en el árbol y los
  menús, buscar en el editor de código, `⌘Enter` en los formularios, `⌘` + clic en los enlaces y `⌘` con la rueda para
  el zoom. Las de la terminal, en [su página](../terminals/pantalla.md#en-macos).
