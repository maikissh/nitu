---
description: "Tema, zoom y reducir animaciones."
---

# Tema, zoom y reducir animaciones

## Tema

- «Oscuro», «Claro» o «Sistema», cada uno con su miniatura (son radios).
- Cambia también el editor y las terminales.
- Al elegirlo, el nuevo se abre en un círculo desde su tarjeta hasta cubrir la ventana (600 ms,
  con View Transitions). Cambia de golpe si los colores no cambian, con las animaciones reducidas (por la opción o
  por el sistema) o si la vista web no tiene la API o falla. Tampoco se anima al arrancar ni cuando cambia el tema
  del sistema.
- El inicial es «Oscuro». «Sistema» sigue a `prefers-color-scheme`.
- Con `gtk-application-prefer-dark-theme=true` en la configuración de GTK, WebKitGTK puede quedarse en oscuro
  con «Sistema». Sin comprobar en una sesión Wayland de KDE.
- El dato es `theme` de `data.json` ([datos](../../general/datos.md#datos)); la regla, en `data/settings/appearance/theme.ts`.

## Zoom

Toda la interfaz, del 50 % al 250 % por los escalones habituales de un navegador, con `Ctrl + +`, `Ctrl + -` y
`Ctrl + 0`. Su fila enseña las teclas y el porcentaje actual. Con «Zoom con Ctrl y la rueda» (desactivado al
empezar), también con la rueda. Se guarda como `zoom` y `wheelZoom` en `data.json`. Al cambiarlo sale un momento
el porcentaje abajo en el centro (`c-zoom-badge`), siempre del mismo tamaño. Dentro de la vista previa de HTML
estos atajos no actúan.

## Reducir animaciones

Desactivado al empezar. Deja sin movimiento la interfaz, como la preferencia del sistema
([tokens](../../design-system/color-y-letras.md#temas-y-letras)), y para el parpadeo del cursor de las terminales.

- El sistema sigue reduciendo el movimiento aunque la opción esté apagada. El cursor de las terminales solo atiende
  a la opción.
- Su interruptor sí se mueve al activarlo.
- Se guarda como `reduceMotion` en `data.json`.
