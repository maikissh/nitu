---
description: Instalar, actualizar y quitar lenguajes en Windows, la copia de Java sin permisos especiales y las pruebas de cada lenguaje.
---

# Fase 4 · Errores y lenguajes

Deja los errores de todos los lenguajes funcionando en Windows, sin activar nada especial en el sistema. Antes de empezar se lee entera `wiki/features/errors/index.md`.

- [ ] **Comprobar la descarga con `certutil`.** En Windows, `language_packages.rs:290` usa `certutil -hashfile <archivo> SHA256` en vez de `sha256sum`. Su texto cambia con el idioma de Windows: se busca la línea de 64 cifras hexadecimales, sin mirar el resto. Un archivo que no coincide se rechaza como en Linux. Con test de la lectura (español e inglés) y de un archivo real.

- [ ] **Instalar los lenguajes.** Desde Nitu Dev abierta en PowerShell, instalar todos en Ajustes: TypeScript, JavaScript, HTML, CSS, SCSS, Angular, Java y Spring Boot. `npm.cmd`, `curl` y `tar` son los de Windows. Arreglar lo que falle, también con una carpeta de usuario con espacios. Los mensajes de error dicen qué falta y cómo arreglarlo en Windows (`NO_JAVA`, `java_server.rs:42`, habla del gestor de paquetes).

- [ ] **Actualizar y desinstalar en uso.** Windows no deja renombrar ni borrar una carpeta con archivos abiertos (`language_packages.rs:350-413`, `502-516`, `559-565`). Antes se cierran los servidores que usan ese paquete y se espera a que terminen; si aun así está ocupado, se reintenta unas pocas veces y se avisa. Después los errores vuelven solos. Con test de una carpeta ocupada un instante.

- [ ] **Copia de Java sin permisos.** En Windows, la copia que usa `jdtls` (`java_server.rs:84-128`) se hace con uniones para las carpetas y copias para los archivos sueltos.
  - Uniones: en `src-tauri/src/windows/`, con la API del sistema (`FSCTL_SET_REPARSE_POINT`).
  - Copias: `sync_java_mirror` (`:384`) las pone al día cuando cambia el original, por fecha y tamaño, y quita las que sobran. Un cambio en `pom.xml` o `build.gradle` se nota igual que en Linux.
  - Quitar un enlace de carpeta: `fs::remove_file` (`:103`, `:122`) no sirve en Windows; hace falta `remove_dir`.
  - **Borrar la copia nunca borra nada del proyecto.** Test obligatorio con una unión y archivos dentro.
  - Un proyecto en una carpeta de red dice que ahí no se pueden buscar errores de Java en Windows.
  - Nitu sigue sin escribir nada en el proyecto.

- [ ] **Procesos de Java.** Con los Job Objects de la parte 2, al cerrar no quedan `jdtls` ni el demonio de Gradle. `end_previous` (`java_server.rs:352`) no espera nada en Windows porque no encuentra procesos marcados: antes de arrancar otro sobre los mismos datos hay que esperar a que el anterior termine. `remove_java_data` (`:401`) borra de verdad.

- [ ] **Rutas de los servidores.** Comprobar y arreglar si falla: que los errores en lo abierto salen aunque el servidor escriba la ruta con otras mayúsculas (`language-client.ts:215`, `web-errors.mjs:575-577`); que los de Java señalan el archivo del proyecto y no el de la copia, también en el texto del mensaje con `/` o como dirección `file:///` (`java-diagnostics.ts:48` y `63`), y que un proyecto con espacios y tildes funciona. Con tests.

- [ ] **Script de HTML, CSS y SCSS.** `web-errors.mjs` va entero en la orden (`type_errors.rs:424`, `language_server.rs:348`), cerca del límite de Windows. Añadir un test que falle si lo que se lanza, ya escapado, pasa de 32.000 caracteres. Si ya con LF queda a menos de 2.000 del límite, en Windows pasarlo por archivo en vez de por la orden.

- [ ] **Tests de Windows.** Que se ejecuten en Windows los que hoy solo lo hacen en Linux y tengan sentido (`language_server.rs:502-604`, `type_errors.rs:901`, `961-1082` y `1103-1182`, `java_server.rs` y `language_packages.rs`), cambiando solo la orden que lanzan.

- [ ] **Cada lenguaje, con errores de verdad.** En proyectos pequeños de prueba, fuera del repositorio: TypeScript, JavaScript, plantillas de Angular, HTML, CSS (avisos), SCSS y Java con Maven, con Gradle, con Spring Boot y con Lombok. En cada uno: sale en la lista y subrayado en el editor, cambia al escribir, desaparece al arreglarlo y el proyecto no tiene archivos nuevos. Si Maven o Gradle no están en el equipo ni en el proyecto de prueba, no se instalan: se dice. Lo que no se pueda ver va a la lista de la parte 5.

- [ ] **Comprobar la parte 4.** Todo lo de «Comprobar» del [plan](tareas.md#tareas) pasa en Windows. Al salir de Nitu Dev no quedan procesos `node` ni `java` abiertos por ella, y desinstalar todos los lenguajes deja su carpeta vacía.
