---
description: "Errores de Java y Spring Boot."
---

# Java y Spring Boot

Los errores de Java de todo el proyecto y de lo abierto salen de un solo servidor, `jdtls` 1.64.0, con Lombok
1.18.48 (`java-errors.ts` y `java-diagnostics.ts`; en Rust, `java_server.rs`). Spring Boot usa el mismo paquete: no
añade errores propios de Spring.

**Qué pide**

- Java (o Spring Boot) instalado en Nitu y [permiso](lenguajes.md#permiso) en el proyecto.
- Java 25 o posterior: el de `JAVA_HOME` y, si ahí no hay ninguno, el del `PATH`. Nitu no lo descarga.
- Un `pom.xml`, `build.gradle` o `build.gradle.kts` que git no ignore. Sin ninguno no arranca.
- Internet la primera vez, para las dependencias, que van donde las dejan Maven y Gradle (`~/.m2`, `~/.gradle`).

**Cuándo está en marcha**

- Mientras el proyecto está activo, haya o no un `.java` abierto. Arranca cuando acaba la primera comprobación del
  proyecto y se le da 1 GB de montón como mucho (`-Xmx1G`).
- Se cierra al cambiar de proyecto, apagar la búsqueda, quitar el proyecto,
  [borrar su worktree](../projects/worktrees.md#cerrar-antes-de-borrar), desinstalar, recargar o salir. Si se
  cierra solo, se reintenta una vez; a la segunda se dice y «Actualizar» lo vuelve a intentar.
- El demonio de Gradle que arranca es propio de Nitu: se cierra tras 30 s en reposo y, en Linux, con `jdtls`.

**No escribe en el proyecto**

`jdtls` deja carpetas de construcción (`target/`, `bin/`, `build/`, `.gradle/`), así que se le abre un espejo del
proyecto en la caché de la app (`java/` dentro, en Linux, de `~/.cache/<identificador>/`): carpetas de verdad para los
módulos y enlaces simbólicos a todo lo demás, sin esas salidas. Los datos de un proyecto se borran al quitarlo, y los
de todos, al desinstalar Java.

**Qué se ve**

- Solo errores, sin avisos.
- Los de un archivo abierto se actualizan tras 300 ms sin escribir.
- El de un módulo entero (una dependencia que no existe, por ejemplo) sale en su `pom.xml` o `build.gradle`, línea 1.
- Mientras carga, «Preparando el proyecto de Java…» con un círculo que gira (`c-loading`). Al volver a un proyecto se ven los últimos errores mientras tanto.
- Los cambios de fuera le llegan por los archivos que git da por cambiados. «Actualizar» le pide además reconstruir y
  releer los archivos de construcción.
- En un proyecto con archivo de construcción, el aviso del permiso dice que se ejecuta también el código de su
  construcción y que se pueden descargar sus dependencias.
