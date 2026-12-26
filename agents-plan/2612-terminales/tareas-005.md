---
description: "Fase 5 del plan: dividir el centro hasta en cuatro zonas, cada una con sus pestañas, y recordarlas."
---

# Fase 5 · Zonas

Se ven a la vez el agente, otra terminal y un archivo. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **5.1 El modelo.** Funciones puras en `data/projects/` para dividir, mover una pestaña, cerrar una zona, cambiar tamaños y elegir la activa.
  - De una a cuatro zonas por proyecto, divididas a la derecha o abajo. Cada pestaña está en una sola zona y cada zona tiene la suya activa.
  - Sin zonas guardadas, todo está en una: los datos anteriores siguen valiendo.
  - Una zona sin pestañas se cierra y la vecina ocupa su sitio, salvo que sea la única.
  - Al leer, lo que no cuadre (pestaña repetida, en ninguna zona, tamaños imposibles o más de cuatro) se arregla sin perder pestañas.
  - Tests de cada operación, sus límites y los datos mal formados.
- [✅] **5.2 El editor, varias veces.** Hoy hay un solo editor con un identificador fijo y una sola pestaña activa. Cada zona tiene su barra y su contenido.
  - Abrir un archivo que ya está en otra zona lleva a ella: un archivo no se edita en dos sitios a la vez.
  - Guardar, conflictos, preguntas, Markdown con formato y vista previa funcionan en cualquier zona. Los arreglos de WebKitGTK del editor siguen puestos en todos.
  - El árbol marca el archivo de la zona activa.
  - Hecho cuando con una sola zona todo se comporta como antes.
- [✅] **5.3 Las zonas en pantalla.** Cada una es un bloque redondeado y separado, como los laterales. La activa se distingue con un detalle, sin fondos verdes.
  - Botón en la barra de pestañas para dividir a la derecha o abajo. La zona nueva empieza con una shell en la carpeta del proyecto. Con cuatro, el botón se desactiva y dice por qué.
  - El tamaño se ajusta con `shared/resize-handle/`, también con el teclado, con un mínimo que deje leer.
  - Mover o dividir no reinicia ninguna terminal: se reajusta a su hueco.
  - `Ctrl + T`, `Ctrl + W`, `Alt + número`, el menú «+», el árbol y las búsquedas actúan en la zona activa, que es la última en la que se hizo clic o se escribió.
  - Con la ventana al mínimo (900 × 500) y los laterales abiertos no se sale nada.
- [✅] **5.4 Arrastrar pestañas.** Dentro de su barra, para ordenarlas, y a la de otra zona. Se ve dónde va a caer, y `Esc` lo cancela.
  - Con el teclado: un menú contextual en la pestaña con «Mover a la zona siguiente», «Dividir a la derecha» y «Dividir abajo».
  - Seguir la forma de arrastrar que ya usa la lista de proyectos. Comprobarlo en Wayland y sobre una terminal, que también recibe el ratón.
- [✅] **5.5 Lo que depende de qué se ve.** Los avisos y «Ha terminado» cuentan como vista la pestaña activa de cualquier zona a la vista, no solo la de la zona activa. Las terminales visibles usan WebGL; las demás no.
- [✅] **5.6 Comprobación.** Regla 6 y, según la 7: cuatro zonas con dos terminales, un agente y un archivo; mover, cambiar tamaños, cerrar zonas, cambiar de proyecto y reabrir. Abrir también un `data.json` de la fase anterior. Anotar la memoria.
