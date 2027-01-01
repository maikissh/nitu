---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

- **2026-12-31** · En Windows, la copia de Java usa uniones para las carpetas y copias al día para los archivos sueltos.
  *Por qué:* los enlaces simbólicos piden el Modo de desarrollador.
- **2027-01-01** · En Windows, la copia de Java va fuera de las carpetas de la app.
  *Por qué:* el desinstalador, al borrar los datos, sigue las uniones y borraría el proyecto.
- **2026-12-27** · `jdtls` está en marcha mientras el proyecto Java está activo, y de él salen la lista y el editor.
  *Por qué:* ya da los errores de todo el proyecto; cerrarlo dejaría la lista sin poner al día.
- **2026-12-27** · `jdtls` trabaja sobre un espejo del proyecto en la caché de la app.
  *Por qué:* escribe carpetas de construcción en lo que abre, y en el proyecto no debe quedar nada.
- **2026-12-27** · Los avisos van en azul, y el número del botón cuenta solo errores.
  *Por qué:* el ámbar ya significa «modificado» en el árbol.
- **2026-12-27** · Se usa `sass` 1.109.0, no la 2.x.
  *Por qué:* la 2.x convierte en error cosas que antes valían.
- **2026-12-27** · Se usa el TypeScript de cada proyecto, no uno de Nitu.
  *Por qué:* con otra versión saldrían errores que al compilar no existen.
- **2026-12-27** · La lista sale de `tsc --noEmit`, en Angular de un guion propio sobre su compilador, y para HTML y
  estilos de otro guion; todos se cierran al terminar.
  *Por qué:* los servidores de lenguaje no dan los errores de todo el proyecto, y vigilando ocuparía cientos de MB.
- **2026-12-27** · En Angular no se usa `ngc`.
  *Por qué:* con errores de TypeScript no llega a dar los de plantilla.
- **2026-12-27** · La memoria de Angular no se ahorra cambiando lo que hace la app, salvo que la persona lo pida.
  *Por qué:* así lo ha decidido, con las medidas a la vista.
- **2026-12-27** · Los errores se buscan sin preguntar; el permiso por proyecto se activa en Ajustes.
  *Por qué:* la persona quiere verlos nada más instalar el lenguaje, sabiendo que se ejecuta código de cada carpeta.
- **2026-12-27** · Los paquetes se descargan con el `npm`, el `curl` y el `tar` del equipo, con versiones fijas y
  comprobadas.
  *Por qué:* descargar desde Rust pedía varias dependencias nuevas.
- **2026-12-27** · `tsc` va en modo incremental, con un `.tsbuildinfo` por configuración en la caché de la app, que se
  conserva entre comprobaciones y se borra si la comprobación falla o se cancela.
  *Por qué:* reutiliza la anterior, con menos memoria y menos de la mitad de tiempo. Además, con `composite`,
  `--incremental false` da TS6379 y escribe en el proyecto, y `--composite false` da TS5069 si hay `declarationMap`.
- **2026-12-27** · Se ahorra memoria sin cambiar lo que se ve: Node limpia más a menudo y el servidor espera a la
  primera comprobación.
  *Por qué:* en un proyecto grande la app pasaba de 1.300 MB.
- **2026-12-27** · Para lo abierto, un servidor de lenguaje: el de TypeScript 7 si el proyecto lo usa, y si no
  `typescript-language-server`, que se instala desde Nitu. Lo que diga manda sobre `tsc` en ese archivo.
  *Por qué:* TypeScript 6 y anteriores no hablan LSP, y el editor y la lista no pueden contradecirse. En
  Angular se suma su propio servidor, para las plantillas, y para HTML y estilos, el guion de Nitu.
- **2026-12-27** · Al agente se le envía un error cada vez, no todos los de un archivo juntos.
  *Por qué:* se ofreció y la persona no lo eligió.
- **2026-12-27** · El botón del cuadro del editor es propio, no una `action` de `@codemirror/lint`.
  *Por qué:* la de la librería añade para los lectores de pantalla una etiqueta siempre en inglés.
