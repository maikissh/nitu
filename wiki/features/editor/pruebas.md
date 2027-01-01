---
description: "Cómo se ha probado y sus medidas."
---

# Medidas y pruebas

En pantalla virtual (Xvfb):

- Un TypeScript de 50.000 líneas se ve en 121 ms.
- Memoria: 165 MB al arrancar, 220–230 MB con ese archivo y un pico de 486 MB recorriéndolo.

[Lo que cambia en el disco](guardado.md#cuando-cambia-en-el-disco), probado en Nitu Beta: un cambio desde una terminal
(con `sed`), el deshacer, la franja en código y en Markdown con formato, borrar y recrear, y una imagen. En
reposo, unos 615 MB y un 1 % de CPU, estable.

La persona probó la fase 3 en Linux el 2026-12-27.

Cambiar el nombre, arrastrar con animación y fijar pestañas: sin probar en la app de Tauri ni en Windows, y sin ver en
pantalla con «Reducir animaciones».

Sin probar con un IME, con teclas muertas ni con un lector de pantalla. En Windows, lo probado está [abajo](#windows).

## Markdown con formato: listas, menú y envío

Probado el 2026-12-30 en la app en Linux (X11, en Xvfb):

- Las doce opciones del menú, cortar, copiar, pegar y enviar a un agente de pega, en claro y en oscuro, en español y
  en inglés.
- El diff de `.md` reales tras guardar: solo cambian los bloques tocados; al editar una celda, la tabla entera.
- «Pegar», también en un Wayland aislado con KWin.

Sin probar: GNOME, un lector de pantalla, un agente real, ni «Copiar» y «Cortar» en Wayland. En Windows, solo copiar,
cortar y pegar ([abajo](#windows)).

## Ortografía

Probado el 2026-12-30 en la app en Linux, compilada en release, en Xvfb:

- Español, inglés y los dos; corregir, deshacer y rehacer; `Shift + F10`; añadir palabras; apagar y encender; reabrir.
- En claro y en oscuro, en español y en inglés.
- Los diccionarios van dentro del binario.

Sin probar: Windows, Wayland, GNOME, un lector de pantalla, IME, teclas muertas ni `npm run install:local`.

### Diccionarios

Medido antes de programarlo, con un prototipo en release (12 hilos, una hebra):

| Qué | Resultado |
| --- | --- |
| Cargar los dos idiomas | 19 ms, y 15 ms más los verbos de la regla |
| Memoria | +14 MB residentes |
| Revisar 1.000 palabras | 10 ms todas mal; 25 ms con 1.000 largas acabadas en «melo» |
| Una sugerencia, hasta 40 letras | 304 ms en el peor caso |
| Formas correctas con pronombre aceptadas | 315 de 315 (sin la regla se marcaban 116) |
| Faltas que siguen marcadas | 99,03 % |

Lo que se cuela es casi siempre otra forma bien construida («bórralo» por «bórralos»). La muestra de formas correctas
la escribió el agente.

### Memoria de la app

Compilada en release con el identificador de desarrollo, en Xvfb, a los 20 s de abrir, mediana de 3. PSS en MB, sumando
los procesos; entre paréntesis, el de Nitu.

| Documento | Apagada | Español | Inglés | Los dos |
| --- | --- | --- | --- | --- |
| Corto | 348 (131) | 343 (125) | 349 (131) | 359 (141) |
| 10.000 palabras en español | 387 (131) | 398 (140) | 439 (133), 4.926 marcas | 402 (143) |

Entre arranques hay hasta unos 20 MB de ruido. Los dos idiomas cuestan unos 10-15 MB más que tenerla apagada.

## Documentos muy largos

Al escribir en un `.md` con formato de unas 10.000 palabras, el Markdown se escribe tras una pausa de 300 ms y no en
cada tecla. Medido en la app (binario de depuración, Xvfb): mediana de 11 ms por tecla (antes, unos 185 ms). También se
comprobó que justo después de escribir se guarda con `Ctrl + S`, se conserva al cambiar de pestaña y a la vista de
código, se avisa al cerrar y queda la copia sin guardar en disco. La escritura de la pausa, unos 200 ms en ese tamaño,
no se ha medido en la app.

## Quitar del diccionario

Probado el 2026-12-31 en la app en Linux (X11, en Xvfb). Sin probar: Wayland, Windows y un lector de pantalla.

## Imágenes y enlaces en Markdown

Probado el 2026-12-31 en la app en Linux (X11, en Xvfb), en claro y en oscuro: una `<img>` con ancho, una imagen con
espacios en la ruta, dos de internet y una que no existe; un bloque centrado; la tarjeta de un enlace y
`Ctrl` + clic en uno a un apartado. Al editar y guardar solo cambia la línea editada. Con tests, pero sin probar en la
app: abrir una página en el navegador y otro archivo desde un enlace. Sin probar: Wayland y un lector de pantalla. En
Windows, [abajo](#windows).

## Windows

El 2027-01-01, en Nitu Beta en Windows 11: copiar, cortar y pegar en el código y en Markdown, pestañas, la vista previa
de `.html` y `.svg`, imágenes y enlaces de Markdown. Siguen sin probar en Windows el IME, las teclas muertas y `AltGr`
con un teclado real.
