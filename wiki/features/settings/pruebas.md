---
description: "Cómo se han probado los ajustes y lo que falta por probar."
---

# Pruebas

## Acerca de

Probado el 29/12/2026 en Linux, con `Nitu Beta` en pantalla virtual (Xvfb):

- En claro y en oscuro, en español: la pantalla, la licencia (`Esc` la cierra sin cerrar los ajustes) y los ajustes
  sin botones en «Apariencia» y «Acerca de».
- En inglés, con la ventana al mínimo y con el zoom al máximo, antes de cambiar las filas; no se ha repetido.

Visto y sin arreglar:

- Con el zoom al máximo y la ventana al mínimo, toda la ventana de Ajustes se ve mal: palabras partidas y el menú
  sobre el título.

A 1280 × 800 y en claro, la pantalla cabe entera.

Sin probar: Windows, un escritorio real y el lector de pantalla.

## Lenguajes, tablero y enlaces

La rejilla de lenguajes, el orden y los botones del tablero y los enlaces de «Acerca de», probados el 2026-12-31 en la
app en Linux (X11, en Xvfb). Sin probar: Wayland, Windows y un lector de pantalla.

## Actualizaciones

Probado el 29/12/2026 en Linux, con `Nitu Beta` en pantalla virtual y versiones simuladas en un servidor local:

- Sin versiones, al día, versión nueva que abre GitHub y sin conexión.
- El aviso y «Ver»; en claro y en oscuro, en español y en inglés, y con la ventana de 900 × 500.
- Con la dirección real, «No se ha encontrado ninguna versión publicada».

La búsqueda cada 24 horas solo está probada en los tests.

Después, en Linux con AppImage de prueba y un servidor local:

- La actualización completa: buscar, descargar, instalar y reiniciar.
- Un archivo con la firma mal se rechaza.
- Instalar al cerrar Nitu.
- Las terminales reciben el entorno original, sin el del AppImage.

Sin probar: una actualización con una versión publicada en GitHub ni el lector de pantalla. En Windows,
[abajo](#windows).

## Atajos

Probado el 2026-12-30 en Linux, con el binario de depuración en Xvfb, con teclado español en claro y estadounidense en
oscuro:

- Los 15, cambiados y usados.
- Una repetida, una reservada y una suelta; intercambiar dos; restablecer uno y todos; reabrir; símbolos.
- Con el foco en una terminal, los que se queda Nitu actúan.

Sin probar: Windows, un gestor de ventanas real (KDE puede quedarse combinaciones), un lector de pantalla y un agente
real.

## El foco al guardar

Probado en la app el 2026-12-30: tras «Aplicar» el foco pasa a «Aceptar», y tras «Seguir editando» vuelve donde estaba.

## Inglés y español

Probado el 29/12/2026 en Linux, con `Nitu Beta` aislada y en pantalla virtual:

- La primera apertura y Ajustes en los dos idiomas, en claro y en oscuro.
- Con datos sin idioma, sale en español.
- Al cambiar el idioma, una terminal abierta sigue viva.

Sin probar: Windows, un escritorio real, y los radios de idioma con lector de pantalla y con teclado.

## Windows

El 2027-01-01, en Windows 11: una actualización en local con dos instaladores de Nitu Beta y una clave de prueba (firma
mala rechazada, «Reiniciar ahora» e instalar al cerrar). Los atajos reservados, con tests.
