---
description: "Mover archivos y carpetas y lo que sigue a la ruta nueva."
---

# Mover archivos y carpetas y lo que sigue a la ruta nueva

## Mover

Archivos y carpetas se mueven dentro del árbol del proyecto, de uno en uno, arrastrando o con cortar y pegar. No
pregunta. Lo ignorado por git también se puede mover.

### Arrastrar

Con el botón izquierdo, a partir de 5 px (`file-tree-drag.ts` y `file-tree-drop.ts`, con pointer events).

- Se suelta en una carpeta, en un archivo (va a su carpeta) o en el hueco libre (va a la raíz).
- El destino se marca con un borde discontinuo y un rótulo con el nombre sigue al puntero, sin salirse de la
  ventana. Mientras, no salen el nombre al pasar el ratón ni el borde del cursor.
- Donde no se puede soltar (su propia carpeta, o una carpeta dentro de sí misma) no se marca nada ni pasa nada.
- Parado 0,6 s sobre una carpeta plegada, se despliega. Junto al borde de arriba o de abajo, el árbol se desplaza.
- `Esc`, soltar fuera del árbol o que la ventana pierda el foco lo cancela. Un arrastre no cuenta como clic.

### Cortar y pegar

`Ctrl + X` y `Ctrl + V` con el foco en el árbol, o «Cortar» y «Pegar» en su menú.

- Lo cortado se ve atenuado, y los lectores de pantalla oyen «cortado». `Esc` lo cancela.
- «Pegar» solo está activo con algo cortado. Mueve a la carpeta elegida, o a la del archivo elegido. Pegar en
  su propia carpeta solo cancela el corte; si no se puede mover, sigue cortado.
- Cada proyecto recuerda lo suyo mientras la app está abierta. No usa el portapapeles del sistema.

### Aviso y «Deshacer»

El aviso flotante del espacio de trabajo dice qué se ha movido y a dónde, con «Deshacer» y una X, durante 10 s.
«Deshacer» lo devuelve a su sitio con sus pestañas, y solo vale para lo último movido. Si no se puede mover o
deshacer, el aviso dice por qué y no cambia nada. Con un aviso de
[enviar al agente](../terminals/enviar.md#enviar-al-agente) a la vista, el de mover no se ve hasta que aquel se va,
y sus 10 s siguen contando. Los lectores de pantalla lo oyen.

### Qué no deja

`move_entry` (`file_actions.rs`):

- Nunca pisa: si en el destino ya hay algo con ese nombre, no se mueve. Se hace en un solo paso, con `renameat2` en
  Linux y `renamex_np` en macOS; donde el sistema de archivos no lo admite, comprueba antes de mover.
- Solo dentro del proyecto, también a través de un enlace. No se mueven la raíz, `.git` ni nada de dentro, ni una
  carpeta dentro de sí misma.
- De un enlace simbólico se mueve el enlace, no lo que señala.
- A otro disco da error: no copia y borra.
- Lo que otro programa o una terminal tiene en uso no se mueve ni se renombra, y se dice.
- En Windows usa `MoveFileExW`.

## Lo que sigue a la ruta nueva

Al mover o renombrar un archivo o una carpeta:

- Sus [pestañas](../editor/pestanas.md#pestañas) cambian de ruta sin cerrarse, con sus
  [textos sin guardar](../editor/guardado.md#textos-sin-guardar) ([datos](../projects/datos.md#datos)).
- Una carpeta desplegada sigue desplegada, y lo cortado sigue cortado.
- Si los datos no se pueden guardar, se devuelve a su sitio y se avisa.

Límites:

- La carpeta de trabajo de las terminales abiertas no se actualiza.
- Solo cambia el proyecto en el que se hace. En otro que tenga abierto el mismo archivo, es como si desapareciera
  del disco; y un proyecto abierto dentro de la carpeta movida queda sin encontrarse.
- Solo sigue a lo que se mueve desde Nitu, no a lo que mueve otro programa o un agente.
