---
description: "Límites de la revisión de errores."
---

# Límites

- `tsc` solo da la línea donde empieza un error: el rango de líneas (`:12-20`) se envía con los archivos abiertos, por
  el servidor. En los cerrados va la primera.
- En una pestaña con texto sin guardar que aún no se ha cargado, la línea es la de `tsc`, que mira el disco, y el código
  que se envía es el del texto sin guardar: pueden no coincidir.
- `F8` se salta un error contenido en el rango de otro. Con el ratón salen los botones de los dos; con el teclado, ese se
  envía desde la lista.
- Angular se ha probado, con el guion y el servidor, en las versiones 15, 16, 17, 20 y 22 (18, 19 y 21 sin
  probar); en la app, solo con la 22.
- No se revisan los `.min.css`, los archivos de más de 2 MB ni un parcial `_` que nadie importa.
- Si un SCSS no compila, no salen sus avisos de CSS.
- Los valores con funciones no se comprueban.
- Pueden salir errores falsos con alias `@/…` en SCSS, con variables que añade `additionalData` y en plantillas Jinja
  o PHP que abren etiquetas dentro de un `if`.
- Con la plantilla mal formada, Angular no llega a revisar sus tipos.
- Tras pulsar un error en la lista, `Ctrl + L` en el editor manda las líneas, sin el error.
- Los `.js` se revisan solo si la configuración del proyecto lo pide.
- Un archivo que no entra en ninguna configuración solo se revisa mientras está abierto. Sin ningún `tsconfig.json` ni
  `jsconfig.json`, sus errores salen en la lista.
- El servidor de TypeScript instalado pide Node 22.22.2 o posterior; el de Angular, `^22.22.3`, `^24.15.0` o
  `>=26`.
- Instalar pide internet y `npm`; Java, `curl`, `tar` y `sha256sum` (en macOS, `shasum`; en Windows, `certutil`).
- Sin internet, con Maven el error sale en el `pom.xml`; con Gradle, «No se ha podido cargar el proyecto de Java».
- En un proyecto sin git, los cambios hechos fuera de Nitu probablemente no llegan a `jdtls`.
- En Windows, si TypeScript se instala en el proyecto (`npm ci`) con él ya abierto, la lista sigue diciendo que no
  está hasta reabrirlo. No se ha comparado con Linux.
- Sin git, o con lo que git ignora (un `npm install` de tipos, por ejemplo), el servidor de TypeScript no se entera de los cambios en
  archivos que no están abiertos.
- Renombrar el único archivo TypeScript o JavaScript abierto reinicia su servidor (~1 s).
- En un proyecto con referencias `composite` sin compilar, `tsc` da TS6305, que sale tal cual, y los tipos que vienen
  de ahí no se comprueban.
- Con git, lo que no toca ningún archivo de los que da por cambiados no se detecta solo: un `git pull` que deja el
  árbol limpio, o un cambio en algo que git ignora. Se ve al guardar, con «Actualizar» o al cambiar de proyecto.
- En un repositorio sin `git` instalado, los cambios hechos fuera de Nitu no se detectan solos.
