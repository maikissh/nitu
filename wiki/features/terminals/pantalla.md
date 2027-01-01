---
description: "Pantalla, letra, teclado, portapapeles y enlaces."
---

# Pantalla, letra, teclado, portapapeles y enlaces

## Pantalla

- xterm.js, con 10.000 líneas de historial y colores de los tokens, en los dos temas
  ([catálogo](../../design-system/color-y-letras.md#funciones-de-color)).
- Se ajusta al hueco, también con el zoom. WebGL solo en las que se ven; si falla, dibujo normal.
- Los emojis y las tildes se miden con `addon-unicode-graphemes`
  ([lo que queda](../../general/avisos.md#lo-que-hay-que-tener-en-cuenta)).
- En Windows, xterm recibe `windowsPty` (ConPTY y el número de compilación) para ajustar las líneas como la consola.
- Lo que se teclea, y lo que contesta xterm, antes de que el proceso esté listo se guarda y se envía en orden.
- Al cambiar de proyecto con el ratón, el foco se queda en la tarjeta.

## Letra y tamaño

Se eligen en [Ajustes](../settings/editor-y-terminales.md#terminales), para todas las terminales. Al empezar, JetBrains Mono
a 14 px.

- Al aplicarlos cambian también en las abiertas, sin perder el texto ni el proceso: se espera a que la letra esté
  cargada, se ajustan las columnas y filas y el programa se entera del tamaño nuevo. Las ocultas se ajustan al
  volver a verse.
- JetBrains Mono va siempre detrás como alternativa: si la elegida ya no está instalada, se usa ella y la
  elección se conserva.
- La lista la da `list_monospace_fonts`, con `fontdb`: solo las familias que la propia letra marca como de ancho
  fijo, así que no coincide del todo con `fc-list`.

## Teclado y portapapeles

Con el foco en una terminal, Nitu solo se queda `Ctrl + T`, `Ctrl + W`, ir a una pestaña (`Alt + 1…9`; en
Windows, `Ctrl`) o a un [proyecto o worktree](../projects/panel.md#tarjetas) (`Ctrl + 1…9`; en Windows, `Alt`),
`Ctrl + Shift + F`, `Ctrl + ,` y el zoom. El resto va a la shell, también `Ctrl + P` y `Ctrl + S`.
`Ctrl + Shift + -` se lo queda el zoom. Son las teclas de fábrica: con las
[cambiadas](../settings/atajos.md), Nitu se queda los mismos atajos.

| Con | Qué hace |
| --- | --- |
| `Ctrl + C` | Con selección, copia y la quita; sin ella, interrumpe |
| `Ctrl + Shift + C` | Copia la selección |
| `Ctrl + V`, `Ctrl + Shift + V` | Pega el texto |
| `Ctrl + V` sin texto en el portapapeles | Se envía al programa, para que pegue él una imagen. En Windows, a Claude se le manda `Alt + V` |

En Windows:

- `Esc` se envía como tecla de consola (`win32-input-mode`): la consola retenía el `Esc` suelto y Claude no se
  interrumpía.
- En una shell (sin agente ni pegado con corchetes), `Shift + Intro` y los saltos de un comando rápido mandan la tecla
  `Shift + Intro` de la consola. Un texto de varias líneas pegado a mano se ejecuta línea a línea.

El botón central dentro de la terminal pega el portapapeles, el de `Ctrl + C`, no el texto seleccionado. Fuera de
ella y de los campos de texto [no pega nada](../../shared/mouse.md).

### En macOS

Nitu se queda los mismos atajos, [con `Cmd`](../settings/atajos.md#en-macos). `Ctrl` llega entero al programa,
también `Ctrl + C` y `Ctrl + V`, y `Alt` escribe símbolos, no hace de Meta (`macOptionIsMeta: false`).

| Con | Qué hace |
| --- | --- |
| `⌘C` | Copia la selección y la quita |
| `⌘V` | Pega el texto, por el evento `paste` del sistema, así que una sola vez |
| `⌘V` con solo una imagen en el portapapeles | Envía `\x16` al programa, para que la pegue él |
| `⌥Borrar` | Borra la palabra anterior |
| `⌘Borrar` | Borra la línea |

## Enlaces

Se abren con `Ctrl + clic` en el navegador predeterminado, solo `http` y `https`, también los que marca el
programa (OSC 8). Al pasar por encima se dice cómo abrirlo y a dónde va. El permiso de la ventana solo deja
abrir esas direcciones. En macOS es `⌘` + clic.
