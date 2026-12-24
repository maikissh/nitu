---
description: "Fase 3 del plan: editor con pestañas por proyecto, colores, guardado, conflictos y textos sin guardar."
---

# Fase 3 · Editor y pestañas

Deja la app sirviendo para editar de verdad, sin perder lo de la persona ni pisar lo de un agente. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **3.1 Leer y guardar archivos desde Rust.** Leer devuelve el texto y la huella de su contenido, o el motivo por el que no se puede mostrar: no es texto, no es UTF-8, pasa de 10 MB, no existe o no hay permiso.
  - Guardar recibe el texto y la huella esperada. Relee el archivo justo antes de escribir: si no coincide, no escribe y devuelve «conflicto». Para sobrescribir se pide expresamente. Si el archivo ya no existe, lo crea.
  - Si se guarda un archivo que es un enlace, se escribe en su destino. Se conservan sus permisos.
  - La huella sale de los bytes, con la biblioteca estándar u otra función propia sencilla, estable entre versiones de Nitu porque se guarda en disco. No se añade una dependencia.
  - Hecho cuando hay tests de Rust para cada motivo, conflicto, sobrescribir, archivo borrado, enlace, permisos, BOM y CRLF.
- [✅] **3.2 Datos de pestañas y textos sin guardar.** Funciones puras y métodos de `DataStore`: abrir, cerrar, activar e ir a la pestaña N, por proyecto.
  - Cerrar la activa pasa a la siguiente, o a la anterior si era la última. `Alt + 9` va a la novena, si existe.
  - Cada texto sin guardar va en su archivo, con la ruta y la huella del original. Se escribe poco después de dejar de teclear y al cerrar la app, y se borra al guardar o descartar.
  - Hecho cuando hay tests de todo ello, incluidos cerrar la única pestaña y dos proyectos con el mismo archivo abierto.
- [✅] **3.3 Editor.** CodeMirror 6 en `features/editor/`: números de línea, deshacer, línea activa, pares de llaves, `Ctrl + F` dentro del archivo y sus textos en español.
  - Al cambiar de pestaña se conservan el historial de deshacer, el cursor y la posición. Recargar o abrir un archivo no se puede deshacer hasta dejarlo vacío.
  - Se guarda con los finales de línea y la BOM del original. Si los mezcla, se usan los más frecuentes.
  - Traer el arreglo de memoria de WebKitGTK (`revealCursor`, ver el Contexto del plan), sin sus comentarios.
  - Los textos en español de CodeMirror, su letra y sus colores salen de un solo sitio. Sus clases se estilan en `s02_vendor/_code-editor.scss`.
  - Hecho cuando se abre un TypeScript de 50.000 líneas en menos de 1 s, y escribir tras bajar con la rueda no dispara la memoria.
- [✅] **3.4 Lenguajes y colores.** El lenguaje sale de la extensión, con una función pura y test. Los lenguajes se cargan solo cuando hacen falta.
  - Los `.html` usan la sintaxis de Angular. JavaScript y TypeScript, también con JSX en `.jsx` y `.tsx`.
  - Colores en verdes y grises con funciones `syntax-*` en los dos temas, comprobando 4,5:1. Al cambiar de tema cambian sin reabrir el archivo.
  - Hecho cuando se ha mirado un archivo de cada lenguaje en claro y en oscuro.
- [✅] **3.5 Pestañas.** Barra con las pestañas del proyecto activo: icono, nombre, punto de cambios y cerrar. La activa lleva el detalle verde.
  - Dos archivos con el mismo nombre muestran además su carpeta. Si no caben, la barra se desplaza y la activa queda a la vista.
  - Un clic en el árbol abre el archivo o va a su pestaña. El árbol marca el archivo activo.
  - Lo que no se puede mostrar enseña su aviso en la pestaña.
  - Atajos `Ctrl + W` y `Alt + número`, desde la lista única. Funcionan con el foco en el editor y no se pisan con los del navegador ni con los de CodeMirror. Con un diálogo abierto no actúan.
  - Hecho cuando se maneja entera con ratón y teclado, y accesible como lista de pestañas.
- [✅] **3.6 Guardar, conflictos y cierres.** `Ctrl + S` y los diálogos de [Editor](tareas.md#editor), con la pieza de `shared/dialog/`.
  - «Cargar el del disco» sustituye el texto propio; «Sobrescribir» escribe el propio; «Cancelar» no cambia nada.
  - Si guardar falla, la pestaña sigue con cambios y se dice por qué. Si al cerrar se elige «Guardar» y falla o hay conflicto, no se cierra. Lo tecleado mientras se guarda sigue contando como cambio.
  - Al volver a la ventana se releen los archivos sin cambios propios. Si uno de ellos se borró, se cierra su pestaña.
  - Conectar la pregunta al quitar un proyecto con textos sin guardar: «Quitar y descartar» o «Cancelar».
  - Hecho cuando se ha probado cada opción de cada diálogo, cambiando y borrando el archivo desde fuera.
- [✅] **3.7 Comprobar la fase.** Pasar las comprobaciones de la regla 5 y probar el ejecutable según la regla 6.
  - Con archivos temporales: editar y guardar, CRLF, tildes, `ñ` y emojis, un binario, uno de más de 10 MB, conflicto, archivo borrado y cambio de proyecto con textos sin guardar.
  - Comprobar si el cursor cambia de columna tras recorrer un archivo, pendiente de la fase 0. Anotar tiempos y memoria.
  - Hecho cuando todo pasa en los dos temas, sin errores en la consola.
