---
description: Instalar, actualizar y quitar lenguajes en Windows, la copia de Java sin permisos especiales y las pruebas de cada lenguaje.
---

# Fase 5 · Errores y lenguajes

Deja los errores de todos los lenguajes funcionando en Windows, sin activar nada especial en el sistema. Usa los Job Objects de la fase 2 y las uniones de la fase 4. Antes de empezar se lee `wiki/features/errors/` y `wiki/rust/lenguajes.md`.

- [ ] **Comprobar la descarga con `certutil`.** En Windows, `language_packages.rs:292-297` usa `certutil -hashfile <archivo> SHA256` en vez de `sha256sum`, que no existe allí: hoy Java no se puede instalar. Su texto cambia con el idioma de Windows: se busca la línea de 64 cifras hexadecimales, sin mirar el resto. Un archivo que no coincide se rechaza como en Linux. Con test de la lectura (español e inglés) y de un archivo real.

- [ ] **Instalar los lenguajes.** Desde Nitu Beta abierta en PowerShell, instalar todos en Ajustes: TypeScript, JavaScript, HTML, CSS, SCSS, Angular, Java y Spring Boot. Arreglar lo que falle, también con una carpeta de usuario con espacios y con el `tar` y el `curl` de Git por delante en el `PATH`.
  - Los mensajes dicen qué falta y cómo arreglarlo en Windows: el de Java habla del gestor de paquetes (`es_failures.ts:137-140` y `en_failures.ts:134-137`). Tras instalar Node o Java hay que reabrir Nitu: decirlo ahí.

- [ ] **Actualizar y desinstalar en uso.** Windows no deja renombrar ni borrar una carpeta con archivos abiertos (`language_packages.rs:353-368`, `407-417`, `508-524`). Hoy la interfaz pide desinstalar sin esperar a que se cierren los servidores (`language-installs.ts:115-125`), y al actualizar no cierra ninguno. Antes se cierran los que usan ese paquete y se espera a que terminen; si aun así está ocupado, se reintenta unas pocas veces y se avisa. Después los errores vuelven solos. Con test de una carpeta ocupada un instante.

- [ ] **Copia de Java sin permisos.** En Windows, la copia que usa `jdtls` (`java_server.rs:89-133`) se hace con uniones para las carpetas y copias para los archivos sueltos.
  - `sync_java_mirror` (`:385-394`) pone las copias al día cuando cambia el original, por fecha y tamaño, y quita las que sobran: hoy salta lo que ya existe y solo limpia enlaces rotos. Un cambio en `pom.xml` o `build.gradle` se nota igual que en Linux.
  - En un worktree, `.git` es un archivo y no una carpeta: comprobar que no molesta.
  - Quitar una unión pide `remove_dir`, no `fs::remove_file` (`:108-109`, `:127-128`).
  - **Borrar la copia nunca borra nada del proyecto** (`:381`, `:406`). Test obligatorio con una unión y archivos dentro.
  - Nitu sigue sin escribir nada en el proyecto.

- [ ] **Procesos de Java.** Con los Job Objects, al cerrar no quedan `jdtls` ni el demonio de Gradle. En Windows `end_previous` (`java_server.rs:348-362`) no espera nada, porque no encuentra procesos marcados: antes de arrancar otro sobre los mismos datos hay que esperar a que el anterior termine, también al reconstruir y tras una caída (`java-errors.ts:199-203`, `:483-490`). `remove_java_data` (`:401-410`) borra de verdad o lo dice.

- [ ] **Rutas de los servidores.** Comprobar y arreglar si falla, con tests:
  - Que los errores salen aunque el servidor escriba la ruta con otras mayúsculas (`language-client.ts:216-217`, `web-errors.mjs:573-575` y `804-806`).
  - Que los de Java señalan el archivo del proyecto y no el de la copia, también en el texto del mensaje con `/` o como `file:///` (`java-diagnostics.ts:47-57`).
  - (?) Que si `jdtls` sigue la unión y devuelve la ruta real del proyecto, el error no se descarta (`:44-46`).
  - Que funciona con espacios y tildes, y que `C:\x` y `c:\X` no crean dos carpetas de datos (`java_server.rs:145-155`).

- [ ] **Script de HTML, CSS y SCSS.** `web-errors.mjs` va entero en la orden (`type_errors.rs:453-459`, `language_server.rs:357`): son 28.958 caracteres y Windows admite 32.767. Añadir un test que falle si lo que se lanza, ya escapado, pasa de 32.000. Si queda a menos de 2.000 del límite, en Windows pasarlo por archivo. Con un `node` que sea un `.cmd` (gestores de versiones) no cabe: usar el `node.exe` de verdad o decirlo.

- [ ] **Tests de Windows.** Que se ejecuten en Windows los de `language_server.rs:511-613`, `type_errors.rs:905-1173`, `java_server.rs` y `language_packages.rs` que hoy solo lo hacen en Linux y tengan sentido, cambiando solo la orden o el programa de mentira que lanzan (`.cmd` en vez de `sh`, y `certutil` en vez de `sha256sum`).

- [ ] **Worktrees con errores.** Con un proyecto de TypeScript y otro de Java, cada uno con un worktree: cada carpeta enseña sus errores, y borrar un worktree con su servidor en marcha lo cierra, no deja procesos ni datos de Java y no da «en uso».

- [ ] **Cada lenguaje, con errores de verdad.** En proyectos pequeños de prueba, fuera del repositorio: TypeScript, JavaScript, plantillas de Angular, HTML, CSS (avisos), SCSS y Java con Maven, con Gradle, con Spring Boot y con Lombok. En cada uno: sale en la lista y subrayado en el editor, cambia al escribir, desaparece al arreglarlo y el proyecto no tiene archivos nuevos. Si Maven o Gradle no están en el equipo ni en el proyecto de prueba, no se instalan: se dice. Lo que no se pueda ver va a la lista de la fase 6.

- [ ] **Comprobar la fase 5.** Todo lo de «Comprobar» del [plan](tareas-fase-13.md#tareas) pasa en Windows. Al salir de Nitu Beta no quedan procesos `node` ni `java` abiertos por ella, y desinstalar todos los lenguajes deja su carpeta vacía.
