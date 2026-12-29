---
description: "Arrastrar, fijar y cambiar el nombre de las pestañas."
---

# Arrastrar, fijar y cambiar el nombre

En la barra de [pestañas](pestanas.md#pestañas). Cambiar el nombre y fijar son solo de las pestañas de terminal, con o
sin agente.

## Arrastrar

- Se ordenan dentro de su barra o se llevan a otra [zona](../projects/espacio-de-trabajo.md#zonas), también soltándolas
  sobre su contenido.
- Una copia de la pestaña sigue al ratón y las demás se apartan con animación para dejarle el hueco. No hay marcas en
  la barra: dónde cae lo dice el hueco. El borde de la zona que se va a dividir sí se señala.
- Al arrastrar junto a un lado de una barra con más pestañas de las que caben, la barra se desplaza.
- `Esc`, o soltar donde no puede ir, la devuelve a su sitio.
- Las fijadas y las sueltas no se mezclan: cada una solo se ordena entre las suyas, también al llegar a otra zona.
- Las animaciones respetan «Reducir animaciones».

## Fijar

- «Fijar» y «Desfijar», en el menú de la pestaña.
- La fijada va al principio de su zona, tras las ya fijadas. Al desfijarla queda la primera de las sueltas.
- En lugar de la ✕ lleva una chincheta, siempre a la vista, que al pulsarla la desfija. Los lectores de pantalla oyen
  «fijada».
- Cerrarla (`Ctrl + W`, `Supr` o el botón central) pregunta «¿Cerrar …?», con «Cancelar», «Cerrar» y «Dejar de
  preguntar», que se vuelve a activar en [Ajustes](../settings/editor-y-terminales.md#terminales).
- Si la shell termina sola, se cierra sin preguntar. Si termina su agente, queda como shell, fijada y con su nombre.

## Cambiar el nombre

- «Cambiar nombre», en el menú de la pestaña: el nombre se edita en la propia pestaña.
- `Intro` o perder el foco lo guarda; `Esc` lo cancela. Hasta 60 caracteres.
- El elegido manda sobre el automático, también sobre el de un agente. Vacío, vuelve al automático.
- Se conserva al terminar el agente.
- Una renombrada no cuenta en la numeración de las pestañas que se llaman igual.

Los dos se guardan al cerrar Nitu ([datos](../terminals/abrir.md#datos)).
