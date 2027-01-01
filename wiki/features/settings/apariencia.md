---
description: "Idioma, barra de título, tema, zoom, reducir animaciones e icono de la bandeja."
---

# Idioma, barra de título, tema, zoom, reducir animaciones e icono de la bandeja

En todo Ajustes solo actúa el control de cada fila (interruptor, desplegable o botón), no la fila entera.

## Idioma

La primera fila del apartado, antes del tema: un [desplegable](../../shared/select.md) con «English» y «Español», cada
uno escrito en el suyo. Al elegirlo cambia al momento toda la [interfaz](../../general/idiomas.md#qué-cambia-con-el-idioma), también la
ventana abierta. Se guarda sin «Aplicar»; si no se puede, lo avisa y sigue el anterior.

## Barra de título

- En macOS la ventana usa siempre la barra del sistema, sin opción para cambiarla.
- En Windows la ventana usa siempre la barra de Nitu: una franja con minimizar, maximizar o restaurar y cerrar, sin
  logo ni nombre. Se arrastra desde ella, y con doble clic se maximiza. La ✕ hace lo mismo que la del sistema.
- En Linux hay un desplegable bajo el idioma, «Sistema» (la inicial) o «Nitu». Se guarda al momento y **se aplica al
  volver a abrir Nitu**. El dato es `titleBar` de `data.json`.
- Si la elegida no es la que tiene la ventana, debajo del nombre lo dice y sale «Reiniciar», en verde, junto al
  desplegable. Con terminales abiertas avisa de que se cerrarán. Guarda lo pendiente antes de reiniciar.
- En Windows, durante la [primera apertura](primera-apertura.md) se ve la del sistema: sus ventanas tapan todo lo demás.
- Con otra ventana modal abierta (Ajustes, una confirmación) los botones de la barra de Nitu no responden.
- Con la de Nitu, Windows no ofrece las disposiciones al pasar por maximizar. `Win + flechas` y arrastrar a un borde
  siguen igual.

## Tema

- «Oscuro», «Claro» o «Sistema», cada uno con su miniatura (son radios).
- Cambia también el editor y las terminales.
- Al elegirlo, el nuevo se abre en un círculo desde su tarjeta hasta cubrir la ventana (600 ms,
  con View Transitions). Cambia de golpe si los colores no cambian, con las animaciones
  reducidas (por la opción o por el sistema) o si la vista web no tiene la API o falla. Tampoco se anima al arrancar
  ni cuando cambia el tema del sistema.
- El inicial es «Oscuro». «Sistema» sigue a `prefers-color-scheme`.
- El selector de carpetas del sistema sale con el tema de Nitu: se le pone a la ventana solo mientras está abierto
  (`window-theme.ts`).
- Con `gtk-application-prefer-dark-theme=true` en la configuración de GTK, WebKitGTK puede quedarse en oscuro
  con «Sistema». Sin comprobar en una sesión Wayland de KDE.
- El dato es `theme` de `data.json` ([datos](../../general/datos.md#datos)); la regla, en `data/settings/appearance/theme/theme.ts`.

## Zoom

Toda la interfaz, del 50 % al 250 % por los escalones habituales de un navegador, de fábrica con `Ctrl + +`,
`Ctrl + -` y `Ctrl + 0` ([atajos](atajos.md)). No tiene fila propia en Ajustes. Con «Zoom con la rueda» (desactivado al
empezar, con la tecla `Ctrl` al lado), también con `Ctrl` y la rueda. Se guarda como `zoom` y `wheelZoom` en `data.json`. Al cambiarlo sale un momento
el porcentaje abajo en el centro (`c-zoom-badge`), siempre del mismo tamaño. Dentro de la vista previa de HTML
estos atajos no actúan. En macOS es `⌘` en vez de `Ctrl`, también con la rueda; el pellizco del panel táctil llega
como `Ctrl` + rueda y por eso no hace zoom.

## Reducir animaciones

Desactivado al empezar. Deja sin movimiento la interfaz, como la preferencia del sistema
([tokens](../../design-system/color-y-letras.md#temas-y-letras)), y para el parpadeo del cursor de las terminales.

- El sistema sigue reduciendo el movimiento aunque la opción esté apagada. El cursor de las terminales solo atiende
  a la opción.
- Su interruptor sí se mueve al activarlo.
- Se guarda como `reduceMotion` en `data.json`.

## Icono de la bandeja

En macOS se llama «Icono de la barra de menús».

Las tres opciones están a la vista (son radios), solo con su imagen, en un azulejo gris que deja ver el blanco y el
negro en los dos temas. Su nombre es la etiqueta accesible y sale al pasar el ratón.

| Opción | Qué pone |
| --- | --- |
| «Negro» (al empezar) | La N verde sobre fondo negro, el icono de Nitu. |
| «Blanco» | La misma N sobre blanco, con la barra derecha oscura. |
| «Verde» | La N sobre fondo verde, el icono de `Nitu Beta`. |

- Son los mismos en las dos apps.
- Cambia al momento. Se guarda como `trayIcon` en `data.json` (`normal`, `logo-white` o `logo-green`), solo si no es
  «Negro». El antiguo icono en una tinta negra se lee como «Negro», y el blanco, como «Blanco».
- Los tres son de 66×66 px, con el dibujo de 48 px como los iconos del sistema, y están en `src-tauri/icons/tray/`. En Windows se les
  recorta el margen al ponerlos, para que el logo no salga diminuto.
- Las imágenes del selector son PNG en `public/icons/tray/`: si cambia un icono, se rehace la suya.
