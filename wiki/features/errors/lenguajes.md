---
description: "Lenguajes instalados y permiso para buscar errores."
---

# Lenguajes instalados y permiso para buscar errores

## Lenguajes instalados

Nitu no trae ninguno: se instalan desde [Ajustes](../settings/agentes-y-lenguajes.md#lenguajes).

| Instalado | Qué se ve |
| --- | --- |
| Ninguno | Ningún error |
| TypeScript | `tsc` y servidor, sin los errores de `.js`, `.jsx`, `.mjs` y `.cjs` |
| JavaScript | Solo los de los `.js`, `.jsx`, `.mjs` y `.cjs` abiertos: no se ejecuta `tsc` |
| Los dos | Todo lo de TypeScript y JavaScript |
| [Angular](angular-y-web.md#angular), que necesita TypeScript | Además, los errores de las plantillas |
| HTML, CSS o SCSS, cada uno por su lado | [Lo de sus archivos](angular-y-web.md#html-css-y-scss), aunque no haya TypeScript |
| Java, o Spring Boot, que lo necesita | [Los de Java](java.md#java-y-spring-boot) |

- Al instalar o quitar, los errores aparecen o desaparecen sin reiniciar.
- Si el proyecto tiene archivos de un lenguaje sin instalar, la lista lo ofrece, haya o no permiso: «Este proyecto
  usa TypeScript.» (o los que sean) e «Instalar», que abre Ajustes en «Lenguajes». Se mira por la extensión de sus
  archivos: un proyecto TypeScript con algún `.js` suelto ofrece también JavaScript (los `.min.css` no cuentan).
  Angular, por si algún `package.json` suyo declara `@angular/core`; Java, por sus
  archivos de construcción, y Spring Boot, por si alguno nombra `org.springframework.boot`.

**Cómo se instalan** (`language_packages.rs`)

- Cada paquete va en `packages/<paquete>/`, en la carpeta de datos de cada app, con su versión en `nitu-version`.
  Hay seis:

  | Paquete | Lleva | De quién es |
  | --- | --- | --- |
  | `typescript` | `typescript-language-server` | TypeScript y JavaScript; se borra al quitar el último |
  | `angular` | `@angular/language-server` 22.3.4, con `@angular/language-service` 22.3.4 y TypeScript 6.0.3 (51 MB) | Angular |
  | `html` | `@angular/compiler` 22.3.4 | HTML |
  | `css` | `css-tree` 3.2.1 | CSS |
  | `scss` | `sass` 1.109.0 y `css-tree` 3.2.1 | SCSS |
  | `java` | `jdtls` 1.64.0 y Lombok 1.18.48 | Java y Spring Boot; se borra al quitar los dos |

- Angular no cuenta como instalado si falta TypeScript.
- Para los de `npm` se usa el `npm` de la persona: `npm ci --ignore-scripts`, con el `package.json` y el `package-lock.json` que van
  dentro de Nitu. La versión está en esos dos archivos y en `language_packages.rs`.
- El de Java se descarga con `curl`, solo por HTTPS, se comprueba con `sha256sum` (en macOS, `shasum`; en Windows, `certutil`) (su SHA-256 va en
  `language_packages.rs`) y se abre con `tar`.
- Se instala en una carpeta temporal que se renombra al final: una descarga cortada no parece instalada, y al
  actualizar la anterior se queda hasta que la nueva está entera.
- Al actualizar o quitar un paquete, antes se cierran sus servidores; mientras, ese lenguaje no cuenta como usable
  (HTML, CSS y SCSS comparten servidor) y después sus errores vuelven solos.
- En Windows, si falta Node o Java, el mensaje dice la orden de `winget` para instalarlo. En macOS, la de `brew`.
- La interfaz manda solo el id del lenguaje.
- Se puede cancelar. Recargar la página y salir de la app cortan la instalación con sus procesos, y al arrancar se
  borran los restos.

## Permiso

Comprobar ejecuta código que hay dentro de la carpeta. Aun así, los errores salen solos al abrir un proyecto, con
los lenguajes instalados. Se puede apagar en cada proyecto, y con «Preguntar por proyecto» (apagado al empezar) se pide
permiso antes. Sin permiso no se ejecuta nada del proyecto ni hay errores en ningún sitio.

| `checkErrors` | Qué enseña la lista |
| --- | --- |
| Sin elegir | Una tarjeta «Buscar errores» con «Se ejecuta código de esta carpeta.», «Buscar errores» y «Dejar de preguntar», que al pasar el ratón dice que vale para todas las carpetas que abras |
| `true` | Los errores |
| `false` | «Búsqueda apagada», «En este proyecto no se buscan errores.» y el botón «Volver a encenderla» |

- «Dejar de preguntar» da permiso a este proyecto y apaga «Preguntar por proyecto», en
  [Ajustes](../settings/agentes-y-lenguajes.md#lenguajes). Con él apagado, un proyecto sin elegir cuenta como permitido; uno
  apagado a mano sigue apagado.
- Se cambia también en [Ajustes](../settings/notificaciones-y-proyectos.md#proyectos), con «Buscar errores». Al apagarlo se corta la
  comprobación en marcha, se cierra el servidor y desaparecen los errores.
- Rust no ejecuta `tsc` ni las revisiones, ni arranca un servidor, sin comprobar antes el permiso en `data.json`, con la misma regla.
- Se guarda con el proyecto ([datos](../projects/datos.md#datos)): al quitarlo de la lista se pierde. Un
  [worktree](../projects/datos.md#worktrees) usa el de su proyecto.
- Si no se puede guardar al pulsar el botón, sale «No se ha podido guardar el ajuste.».
