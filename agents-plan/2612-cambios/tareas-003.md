---
description: Los archivos abiertos se actualizan solos cuando cambian en el disco, conservan el deshacer y avisan si hay algo sin guardar.
---

# Fase 3 · El editor se pone al día

Deja el editor enseñando siempre lo que hay en el disco, sin que la persona tenga que salir y volver a la ventana, y sin
tocar nunca lo que no ha guardado.

- [✅] **Rust: saber si un archivo ha cambiado sin leerlo.** Un comando en `src-tauri/src/text_file.rs` que recibe varias rutas y
  devuelve, de cada una, su fecha de modificación (con toda la precisión del sistema) y su tamaño, que falta, o que no se
  ha podido mirar.
  - La huella de los textos sin guardar no cambia: esto solo decide si merece la pena releer.
  - No poder mirar un archivo (permisos, disco desconectado) nunca se toma por borrado.
  - Hecho si pasan los tests de archivo igual, cambiado, borrado, sin permisos y enlace simbólico.
- [✅] **Releer conservando el deshacer.** En `editor-documents.ts`, lo que llega del disco se aplica como una transacción sobre el
  estado que ya hay, con `Transaction.addToHistory.of(false)`, en vez de crear otro.
  - Función pura que compara por líneas y da varios cambios separados, para que una edición arriba y otra abajo no
    arrastren lo de en medio. Con límite de trabajo: si se pasa, un solo bloque, como `findTextChange`.
  - El cursor, lo marcado y la posición se conservan. El documento no queda como «sin guardar» ni crea un texto en
    `drafts/`. Vale igual con la pestaña a la vista o no. Se actualizan la huella, la BOM y el final de línea.
  - Cargar el del disco tras un conflicto usa el mismo camino.
  - Hecho si los tests cubren: editar, guardar, cambio del agente en otro sitio y `Ctrl + Z` deshace solo lo propio;
    varios cambios separados; el cursor entre dos cambios; archivo muy distinto; y que no aparece como sin guardar.
- [✅] **Comprobar cada 2 s.** Con la ventana delante, mirar fecha y tamaño de los documentos cargados del proyecto activo y releer
  solo los que hayan cambiado desde la última lectura, estén o no a la vista.
  - Funciona también con el bloque derecho escondido. No empieza si la comprobación anterior no ha acabado, y va por la
    cola de guardados y movimientos que ya existe.
  - Guardar desde Nitu no cuenta como cambio de fuera.
  - Un archivo que falta en dos comprobaciones seguidas, sin cambios propios, cierra su pestaña; si vuelve antes, se relee.
    Con cambios propios, la pestaña se queda, como hoy. Las pestañas de un proyecto que no se encuentra no se tocan.
  - Imágenes, PDF, vista previa de HTML y Markdown con formato se vuelven a montar solo si su archivo ha cambiado: sin
    parpadeos.
  - Al volver a la ventana y con «Actualizar» se sigue releyendo todo, como ahora.
  - Hecho si los tests cubren igual, cambiado, borrado una vez, borrado dos veces, recreado, con cambios propios y recién
    guardado.
- [✅] **Franja de aviso.** Si cambia en el disco un archivo con cambios sin guardar, no se toca, y bajo la cabecera del archivo sale
  «Este archivo ha cambiado en el disco», con «Cargar el del disco» y «Seguir con el mío».
  - Solo sale si la huella es distinta de la que se leyó, no con un cambio de fecha. También al reabrir la app con un texto
    sin guardar cuyo archivo cambió mientras tanto.
  - «Cargar el del disco» usa lo mismo que el diálogo de conflicto. Si el del disco no se puede mostrar, se conserva el
    propio y se dice.
  - «Seguir con el mío» quita la franja hasta que el disco vuelva a cambiar. No actualiza la huella: `Ctrl + S` sigue
    preguntando.
  - Desaparece al guardar, al sobrescribir o si el disco vuelve a coincidir. No quita el foco, los lectores de pantalla la
    oyen, y sale en código y en Markdown con formato.
- [✅] **Comprobar que todo funciona.** Las mismas órdenes que en la fase 1. Y una prueba en Nitu Dev, con tope de memoria y avisando
  antes: con un archivo abierto al lado de una terminal, cambiarlo desde ella y verlo al día en unos 2 s sin perder
  cursor, posición ni deshacer; lo mismo con cambios sin guardar y los dos botones de la franja; borrarlo; borrarlo y
  recrearlo deprisa; un Markdown con formato y una imagen; y dejar la app quieta unos minutos con varios archivos abiertos
  para ver que ni la memoria ni la CPU suben. Si la persona lo permite, repetir lo primero con Claude cambiando el archivo.
