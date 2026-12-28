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

Sin probar en Windows, con un IME, con teclas muertas ni con un lector de pantalla.
