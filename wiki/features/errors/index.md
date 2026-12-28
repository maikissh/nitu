---
description: "Errores: los de TypeScript, JavaScript, las plantillas de Angular, HTML, CSS, SCSS y Java, del proyecto y de lo abierto, avisos de CSS, lenguajes instalados, permiso, lista, subrayado, envío al agente, memoria, límites y decisiones."
---

# Errores

Los errores de TypeScript, JavaScript, [Angular](#angular), [HTML, CSS y SCSS](#html-css-y-scss) y
[Java](#java-y-spring-boot) del proyecto activo,
y los avisos de CSS: una lista en el bloque derecho del
[espacio de trabajo](../projects/index.md#espacio-de-trabajo), y en rojo (en azul si solo hay avisos) los archivos y
carpetas del [árbol](../files/index.md#errores-en-el-árbol) y las [pestañas](../editor/index.md#pestañas) que los tienen. En los
archivos abiertos, además, [subrayados en el editor](../editor/index.md#errores-subrayados) mientras se escribe. Cada
error se puede [enviar al agente](#enviar-al-agente). No tiene ruta propia.

Salen de dos sitios: lo que mira todo el proyecto ([`tsc`](#de-dónde-salen), en Angular [su compilador](#angular), y la
[revisión de HTML y estilos](#html-css-y-scss)) y los [servidores de lenguaje](#servidor-de-lenguaje) para lo abierto.
En [Java](#java-y-spring-boot), un solo servidor hace las dos cosas. Todo depende de los
[lenguajes instalados](#lenguajes-instalados).

| Qué | Código |
| --- | --- |
| Lista | `src/app/features/errors/components/errors-list/` (`nt-errors-list`) |
| Subrayado, cuadro y su botón | `src/app/features/editor/logic/editor-problems.ts` |
| Texto que recibe el agente | `src/app/data/terminals/agent-message.ts` |
| Cuándo se comprueba y qué se guarda | `src/app/features/errors/logic/project-errors.ts` |
| Llamadas a Rust, repetidos, orden y marcas | `src/app/data/files/type-errors.ts` |
| Permiso | `src/app/data/projects/error-check.ts`; en Rust, `is_allowed` de `type_errors.rs` |
| Instalar y quitar paquetes | `src-tauri/src/language_packages.rs`, `src-tauri/packages/`, `data/settings/language-packages.ts` y `features/settings/logic/language-installs.ts` |
| Buscar las configuraciones y ejecutar `tsc` o el guion de Angular | `src-tauri/src/type_errors.rs` |
| Errores de Angular de todo el proyecto | `src-tauri/scripts/angular-errors.mjs`, incluido en el binario |
| Revisar HTML, CSS y SCSS, en el proyecto y en lo abierto | `src-tauri/scripts/web-errors.mjs`, incluido en el binario |
| Saber si un `package.json` usa Angular | `errors-list-manifest.ts`, junto a la lista |
| Errores de lo abierto, y cliente LSP propio, sin librería | `src/app/features/errors/logic/`: `server-errors.ts`, `server-kinds.ts`, `language-client.ts`, `language-text.ts` y `disk-changes.ts` |
| Llamadas del servidor y rutas `file://` | `src/app/data/files/language-server.ts` y `data/values/paths/file-uris.ts` |
| Arrancar los servidores y pasarles mensajes | `src-tauri/src/language_server.rs` |
| Java: `jdtls`, su espejo y sus datos | `java-errors.ts`, `java-diagnostics.ts` y `src-tauri/src/java_server.rs` |

## Lenguajes instalados

Nitu no trae ninguno: se instalan desde [Ajustes](../settings/index.md#lenguajes).

| Instalado | Qué se ve |
| --- | --- |
| Ninguno | Ningún error |
| TypeScript | `tsc` y servidor, sin los errores de `.js`, `.jsx`, `.mjs` y `.cjs` |
| JavaScript | Solo los de los `.js`, `.jsx`, `.mjs` y `.cjs` abiertos: no se ejecuta `tsc` |
| Los dos | Todo lo de TypeScript y JavaScript |
| [Angular](#angular), que necesita TypeScript | Además, los errores de las plantillas |
| HTML, CSS o SCSS, cada uno por su lado | [Lo de sus archivos](#html-css-y-scss), aunque no haya TypeScript |
| Java, o Spring Boot, que lo necesita | [Los de Java](#java-y-spring-boot) |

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
- El de Java se descarga con `curl`, solo por HTTPS, se comprueba con `sha256sum` (su SHA-256 va en
  `language_packages.rs`) y se abre con `tar`.
- Se instala en una carpeta temporal que se renombra al final: una descarga cortada no parece instalada, y al
  actualizar la anterior se queda hasta que la nueva está entera.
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
  [Ajustes](../settings/index.md#lenguajes). Con él apagado, un proyecto sin elegir cuenta como permitido; uno
  apagado a mano sigue apagado.
- Se cambia también en [Ajustes](../settings/index.md#proyectos), con «Buscar errores». Al apagarlo se corta la
  comprobación en marcha, se cierra el servidor y desaparecen los errores.
- Rust no ejecuta `tsc` ni las revisiones, ni arranca un servidor, sin comprobar antes el permiso en `data.json`, con la misma regla.
- Se guarda con el proyecto ([datos](../projects/index.md#datos)): al quitarlo de la lista se pierde.
- Si no se puede guardar al pulsar el botón, sale «No se ha podido guardar el ajuste.».

## De dónde salen

Con TypeScript instalado en Nitu, los da `tsc`, el TypeScript instalado en el propio proyecto, ejecutado con Node
(en las configuraciones con Angular, [el compilador de Angular](#angular)). Termina y se cierra: no se queda
vigilando. Lee lo que hay en el disco, no lo que está sin guardar: eso lo ven los
[servidores](#servidor-de-lenguaje), en los archivos abiertos.

**Qué se comprueba**

- Cada `tsconfig.json` del proyecto y de sus subcarpetas, sin `.git`, `node_modules` ni lo que git ignora. Un
  `jsconfig.json` vale igual si en su carpeta no hay `tsconfig.json`.
- También lo que sus `references` señalan dentro del proyecto. El que tiene `references` y `files: []` no se comprueba
  él, solo sus referenciados. Se admiten comentarios y comas finales.
- Para cada uno, `node_modules/typescript` de su carpeta o de una superior, sin salir de la del proyecto.
- Node se busca en el `PATH` de la shell de la persona, que se guarda para las siguientes veces.

**Cómo se ejecuta**

- `node --max-semi-space-size=1 tsc --noEmit --incremental true --tsBuildInfoFile <archivo en la caché de la app> --pretty false -p <config>`,
  desde la carpeta de la configuración. Ese archivo, uno por configuración, se conserva para la siguiente vez: no se escribe nada en el proyecto.
- Una configuración detrás de otra, nunca a la vez, para no sumar memoria.
- La comprobación se corta, con sus procesos hijos, al cambiar de proyecto, apagar la búsqueda, quitar el proyecto,
  recargar la página o salir de la app.
- Un error sin archivo (una opción que no vale, por ejemplo) sale en su `tsconfig.json`, línea 1.
- Solo salen los errores de archivos de dentro del proyecto. El que aparece en dos configuraciones cuenta una vez.

## Angular

**Todo el proyecto**

- Con Angular instalado en Nitu, en las configuraciones que tienen `@angular/compiler-cli` (en su carpeta o en una
  superior, sin salir del proyecto) se ejecuta `angular-errors.mjs` en lugar de `tsc`, con el Node de la persona.
- Usa el `@angular/compiler-cli` y el TypeScript del proyecto, da en una pasada los errores de TypeScript y los de
  plantilla, en `.html` y en línea, y no escribe nada en el proyecto. No es incremental.
- Solo errores, sin los avisos de Angular. Los códigos de Angular salen como `NG8002`.
- Lo demás es igual que con `tsc`: una configuración detrás de otra, se corta con sus hijos, solo archivos de dentro
  del proyecto y sin repetidos.
- Si un `package.json` declara `@angular/core` pero falta el compilador, se dice y esa configuración se comprueba
  con `tsc`.

**Lo abierto**

- El [servidor](#servidor-de-lenguaje) de Angular mira los `.html` y los `.ts`. Un `.ts` está a la vez en el de
  TypeScript y en el de Angular; un `.html`, solo en el de Angular.
- Solo arranca si por encima del archivo, dentro del proyecto, hay `node_modules/@angular/core`.
- Usa el TypeScript del proyecto. Si es anterior a 5.0 o es el 7, el 6.0.3 de su paquete.

## HTML, CSS y SCSS

Se revisan en cualquier proyecto, sea o no de Angular y tenga o no `tsconfig.json`. Los hace un guion propio
(`web-errors.mjs`), con el Node de la persona y los [paquetes instalados](#lenguajes-instalados).

| Archivo | Error (rojo) | Aviso (azul) |
| --- | --- | --- |
| `.html` | Etiqueta sin cerrar, mal anidada o cortada, cierre que sobra, bloque `@` mal escrito y atributo repetido | |
| `.css` | Falta una llave, un paréntesis, un `:`, unas comillas o el cierre de un comentario | Propiedad o valor que no existe |
| `.scss` | No compila | Propiedad o valor que no existe en el CSS que sale |

- **HTML:** vale para páginas sueltas, plantillas de Angular y de Thymeleaf. Se trata como plantilla de Angular si un
  `package.json` por encima declara `@angular/core` y no es una página entera (sin `<!doctype>` ni `<html>`). No se
  pide cerrar lo que HTML deja sin cerrar (`li`, `p`, `td`, `option`…).
- **SCSS:** se compila en memoria cada archivo que no empieza por `_`, con el `sass` del proyecto si lo tiene y si no
  con el de Nitu, y con los `includePaths` de `angular.json`. El error sale en el archivo donde está, aunque sea
  importado. Se traducen el import que no se encuentra, la variable, el mixin o la función sin definir y lo que
  falta; el resto sale con «Sass:» y el texto de Sass.
- **Avisos:** en el `.scss` señalan su línea, y el que sale de un mixin usado muchas veces sale una vez. Ante la duda
  se calla: variables, funciones como `var()`, prefijos de navegador y lo que `css-tree` no conoce con seguridad.

**Todo el proyecto**

- Va después de `tsc`, sobre los archivos de los lenguajes instalados, sin `.git`, `node_modules` ni lo que git ignora.
- No escribe nada en el proyecto y se cancela como `tsc`.

**Lo abierto**

- Un [servidor](#servidor-de-lenguaje) propio, el mismo guion en marcha. Uno por proyecto.
- Mira los `.html`, `.css` y `.scss` abiertos. Al escribir en un parcial (`_`), recompila lo que lo importa, con el
  texto sin guardar de los abiertos.
- En un `.html` de Angular, el fallo de estructura que ya da esta revisión no se repite con el de Angular (`NG5002`).

## Java y Spring Boot

Los errores de Java de todo el proyecto y de lo abierto salen de un solo servidor, `jdtls` 1.64.0, con Lombok
1.18.48 (`java-errors.ts` y `java-diagnostics.ts`; en Rust, `java_server.rs`). Spring Boot usa el mismo paquete: no
añade errores propios de Spring.

**Qué pide**

- Java (o Spring Boot) instalado en Nitu y [permiso](#permiso) en el proyecto.
- Java 25 o posterior: el de `JAVA_HOME` y, si ahí no hay ninguno, el del `PATH`. Nitu no lo descarga.
- Un `pom.xml`, `build.gradle` o `build.gradle.kts` que git no ignore. Sin ninguno no arranca.
- Internet la primera vez, para las dependencias, que van donde las dejan Maven y Gradle (`~/.m2`, `~/.gradle`).

**Cuándo está en marcha**

- Mientras el proyecto está activo, haya o no un `.java` abierto. Arranca cuando acaba la primera comprobación del
  proyecto y se le da 1 GB de montón como mucho (`-Xmx1G`).
- Se cierra al cambiar de proyecto, apagar la búsqueda, quitar el proyecto, desinstalar, recargar o salir. Si se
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

## Cuándo se comprueba

Solo el proyecto activo, haya o no una lista a la vista.

| Cuándo | Cuánto tarda en empezar |
| --- | --- |
| Al abrir o activar el proyecto, o dar el permiso | Al momento |
| Al guardar desde Nitu | Al momento |
| Con «Actualizar», con la lista a la vista | Al momento |
| Cambia en el disco un archivo de los que git da por cambiados, o cuáles son | 2,5 s sin más cambios |
| Al volver a la ventana, sin git o si la última vez faltó algo o falló | Al momento |

- Los cambios del disco se miran con la [lectura de cada 2 s](../changes/index.md#cuándo-se-relee), comparando fecha y
  tamaño (`stat_files`).
- Con git, al volver a la ventana y sin nada que faltara, solo se comprueba si ha cambiado algo de eso.
- Si hace falta otra comprobación mientras hay una en marcha, se deja acabar y se repite una vez.
- Los errores de cada proyecto se guardan en memoria: al volver a él se ven los últimos mientras se comprueba de
  nuevo. Al reabrir la app se empieza de cero.
- Mientras se comprueba siguen a la vista los anteriores. Si una configuración falla, se conservan los suyos y se dice.

## Servidor de lenguaje

Miran los archivos abiertos, con lo que haya sin guardar. Además del de [Java](#java-y-spring-boot), hay tres: el de TypeScript, el de [Angular](#angular)
(`@angular/language-server`, el [paquete instalado](#lenguajes-instalados)) y el de [HTML y estilos](#html-css-y-scss).
Los dos últimos mandan ellos sus errores.

El de TypeScript depende de la versión del proyecto:

| TypeScript del archivo | Qué se ejecuta, con Node | Cómo llegan los errores |
| --- | --- | --- |
| 6 o anterior | `typescript-language-server` 6.1.0, el [paquete instalado](#lenguajes-instalados), sobre el `tsserver` del proyecto | Los manda él, sin número de versión |
| 7 o posterior | `tsc --lsp --stdio`, del propio proyecto | Se le piden (`textDocument/diagnostic`) |

- Rust decide qué se ejecuta a partir del proyecto; la interfaz no le manda órdenes ni ejecutables. Solo separa los
  mensajes (`Content-Length`), sin interpretarlos.
- Los instalados se buscan solo en la carpeta de paquetes de la app, nunca en el `PATH` ni en el proyecto.
- A Node se le pide limpiar memoria más a menudo (`--max-semi-space-size=1`, por `NODE_OPTIONS`, delante de las
  opciones que ya traiga).
- Al de la 6 se le pide un solo `tsserver` (`useSyntaxServer: 'never'`): unos 165 MB menos.
- El de TypeScript no descarga tipos por su cuenta, sea cual sea (`disableAutomaticTypingAcquisition`; en TypeScript 7,
  `userPreferences.disableAutomaticTypeAcquisition`).

**Cuándo está en marcha**

- No arranca hasta que acaba la primera comprobación del proyecto, para no sumar su memoria a la de `tsc`.
- Solo en el proyecto activo y con permiso. Hay uno por cada instalación (de TypeScript o de Angular) de sus
  archivos abiertos, y uno de HTML y estilos.
- En el de TypeScript se abren los `.ts`, `.tsx`, `.js`, `.jsx`, `.mts`, `.cts`, `.mjs` y `.cjs` que el editor ya
  ha cargado, si su lenguaje está instalado. En el de Angular, los `.ts` y `.html`; en el de HTML y estilos, los
  `.html`, `.css` y `.scss`. Un `.md` no arranca ninguno.
- Se cierra al cerrar su último archivo, desinstalar, cambiar de proyecto, apagar la búsqueda, recargar la página o salir de la
  app: se le pide que acabe y, si no responde, se mata con sus hijos.
- Si se cierra solo o no arranca, se reintenta una vez. A la segunda se dice en la lista y en esos archivos quedan los
  errores de `tsc`, hasta cambiar de proyecto, apagar y encender la búsqueda o instalar o quitar un lenguaje.

**De qué se entera**

- Lo tecleado se le manda tras 300 ms sin escribir.
- Guardar, y que un archivo abierto cambie en el disco, se le avisa al momento.
- Los demás cambios del disco se les avisan por los archivos que git da por cambiados, con la misma
  [lectura de cada 2 s](../changes/index.md#cuándo-se-relee). El de TypeScript no vigila el disco; el de Angular
  lo vigila además él solo.
- Al cambiar un componente se ponen al día los errores de su plantilla abierta.

**Qué manda**

- Cada error lleva su gravedad y su fuente, y un archivo puede tener varias fuentes a la vez, cada una con su
  servidor: `typescript`, `angular` y `web` (`server-kinds.ts`), y `java`. Los errores van en rojo y los avisos, en azul.
- En un archivo abierto, lo que diga cada servidor sustituye a lo de la comprobación del proyecto de su misma fuente, en la lista, el árbol,
  la pestaña y los números. Hasta su primera respuesta valen los de la comprobación.
- Los únicos avisos son los de CSS: de TypeScript y Angular solo cuentan los errores, sin avisos ni sugerencias.
- Al cerrar un archivo vuelven los de la comprobación. Si no le quedaba nada sin guardar, y se guardó o cambió en el disco
  sin que haya habido comprobación desde entonces, se mantienen los del servidor hasta que acabe la siguiente.

## La lista

**Abrirla**

- En el título del panel, un botón junto al de [cambios](../changes/index.md) alterna entre el árbol y los errores. El
  título pasa a «Errores».
- El botón lleva el número de errores, sin los avisos, hasta «99+». Sin errores o sin permiso no sale: con solo
  avisos la lista los enseña igual.
- `Ctrl + Shift + M` («Mostrar los errores») solo la muestra. Enseña el bloque derecho si está escondido, pone el foco
  en la lista y vacía el buscador de archivos. No actúa con un diálogo abierto ni con el foco en una terminal.

**Qué enseña**

- Agrupada por archivo, ordenada por ruta, y dentro por línea y columna.
- De cada archivo: icono, nombre en rojo, carpeta en gris y número de errores, y aparte el de avisos en azul. Con
  solo avisos, el nombre va en azul. Primero los errores y después los avisos. Se pliega con un clic.
- De cada error o aviso: su icono (círculo rojo o triángulo azul, que también oyen los lectores de pantalla), la
  primera línea de su mensaje, recortada, y su línea. Al pasar el ratón sale el mensaje entero, con su código si
  lo tiene (`TS2322` o `NG8002`).
- Pulsar un error, o `Intro`, abre el archivo en su línea y su columna.
- El clic derecho sobre un error, `Ctrl + L` y las demás formas de [enviarlo](#enviar-al-agente).
- `↑` `↓` `Inicio` `Fin` mueven la selección. `←` pliega el archivo o sube desde un error a él; `→` despliega o entra;
  `Intro` sobre un archivo pliega o despliega.
- Al actualizarse conserva la posición, la fila elegida y lo plegado. Lo plegado no se guarda al cerrar la app.

## Enviar al agente

Se manda un error o un aviso cada vez, y se pega sin mandar el mensaje. El
[formato y a qué agente va](../terminals/index.md#enviar-al-agente), en terminales.

| Desde | Cómo |
| --- | --- |
| La lista | Clic derecho sobre un error (también `Shift + F10` o la tecla de menú) y «Enviar al agente», o `Ctrl + L` con él elegido. La fila de un archivo no tiene envío |
| El editor | El botón «Enviar al agente» del [cuadro del error](../editor/index.md#errores-subrayados) |

El código que acompaña al error sale de lo que hay en el editor, guardado o no. Si el archivo aún no se ha cargado, de
su texto sin guardar y, si no tiene, del disco.

## Mensajes

| Cuándo | Texto |
| --- | --- |
| Comprobando, sin errores que enseñar | «Comprobando…» |
| Sin errores | «No hay errores de TypeScript»; solo con JavaScript instalado, «No hay errores de JavaScript»; con Angular, HTML, CSS o SCSS instalado, o en un proyecto de Java, «No hay errores» |
| Nada instalado que revise este proyecto, y nada que ofrecer | «No hay nada que revisar» |
| El proyecto usa un lenguaje sin instalar | La tarjeta «Te falta por instalar», con cada lenguaje y su icono, y «Instalar», que instala ahí mismo todo lo que falta («Instalando…») y al acabar retira la tarjeta |
| Sin `tsconfig.json` ni `jsconfig.json`, y sin HTML, CSS ni SCSS instalado | «Este proyecto no tiene configuración de TypeScript» |
| Ninguna configuración tiene TypeScript | «No hay TypeScript instalado en este proyecto: ejecuta «npm install»» |
| Solo le falta a algunas | «No hay TypeScript instalado en «carpeta»: ejecuta «npm install».», y se comprueba el resto |
| Falta Angular en alguna carpeta que lo declara | «No hay Angular instalado en «carpeta»: ejecuta «npm install».» |
| Sin Node | «No se encuentra Node» |
| La revisión de HTML y estilos falla | «La revisión de estilos y HTML ha fallado: » y la primera línea de lo que dice |
| No se puede ejecutar | «No se han podido revisar los estilos y el HTML: » y el motivo |
| `tsc` falla sin dar errores | «TypeScript ha fallado: » y la primera línea de lo que dice |
| `tsc` no se puede ejecutar | «No se ha podido ejecutar TypeScript: » y el motivo |
| El compilador de Angular falla | «Angular ha fallado: » y la primera línea de lo que dice (con un TypeScript que no le encaja, «The Angular Compiler requires TypeScript…») |
| El compilador de Angular no se puede ejecutar | «No se ha podido ejecutar Angular: » y el motivo |
| Cargando el proyecto de Java | «Preparando el proyecto de Java…» |
| Sin Java | «Falta Java 25 o posterior para ver los errores de Java: instálalo con el gestor de paquetes de tu sistema y vuelve a abrir Nitu.» |
| Java anterior a 25 | «Tienes Java 17 y hace falta Java 25 o posterior: instálalo con…» |
| `jdtls` se cierra solo por segunda vez | «El servidor de Java se ha cerrado dos veces: pulsa «Actualizar» para volver a intentarlo.» |
| El proyecto de Java no carga | «No se ha podido cargar el proyecto de Java: » y «no hay conexión a internet para descargar sus dependencias.», «mira el error en su archivo de construcción.» o «comprueba que se construye desde una terminal.» |
| No se puede preparar el espejo o los datos de `jdtls` | «No se ha podido preparar: » y el motivo |
| Un servidor se cierra solo por segunda vez (igual con «Angular» y con «HTML y estilos») | «El servidor de TypeScript se ha cerrado dos veces: los errores salen solo al comprobar el proyecto.» |
| Un servidor no se puede arrancar, por segunda vez | «El servidor de TypeScript no funciona. » y el motivo |

## Límites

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
- Instalar pide internet y `npm`; Java, `curl`, `tar` y `sha256sum`.
- Sin internet, con Maven el error sale en el `pom.xml`; con Gradle, «No se ha podido cargar el proyecto de Java».
- En un proyecto sin git, los cambios hechos fuera de Nitu probablemente no llegan a `jdtls`.
- En Windows, los enlaces del espejo piden permisos y el demonio de Gradle no se cierra con `jdtls`: se verá en la
  fase 8 del [roadmap](../../../raw/roadmap.md).
- Sin git, o con lo que git ignora (un `npm install` de tipos, por ejemplo), el servidor de TypeScript no se entera de los cambios en
  archivos que no están abiertos.
- Renombrar el único archivo TypeScript o JavaScript abierto reinicia su servidor (~1 s).
- En un proyecto con referencias `composite` sin compilar, `tsc` da TS6305, que sale tal cual, y los tipos que vienen
  de ahí no se comprueban.
- Con git, lo que no toca ningún archivo de los que da por cambiados no se detecta solo: un `git pull` que deja el
  árbol limpio, o un cambio en algo que git ignora. Se ve al guardar, con «Actualizar» o al cambiar de proyecto.
- En un repositorio sin `git` instalado, los cambios hechos fuera de Nitu no se detectan solos.

## Medidas

En Linux, con un proyecto de 1.492 archivos TypeScript (unas 82.000 líneas, uno de 10.000) y TypeScript 6. La memoria
es la de todo el grupo de procesos de la app, sin el agente.

| Caso | Memoria |
| --- | --- |
| Búsqueda de errores apagada | ~330 MB |
| Al abrir el proyecto, la primera vez | pico de ~760 MB |
| Al abrirlo las siguientes | pico de ~660 MB |
| En reposo con un archivo abierto | 650–750 MB (`tsserver`, ~340) |
| Al volver a comprobar tras un cambio | pico de ~1.000 MB |
| Un cambio que rompe 14.470 referencias | pico de ~1.070 MB |

Un error aparece o desaparece unos 2,7 s después de que cambie el archivo en el disco. Teclear en el archivo de 10.000
líneas cuesta lo mismo con la búsqueda encendida que apagada (21–25 ms de mediana, en pantalla virtual).

**Angular**, en Linux:

| Caso | Tiempo y memoria |
| --- | --- |
| Comprobar la app de ejemplo | 1,1 s y 215 MB |
| Comprobar 300 componentes | 5,4 s y 488 MB (`tsc`: 1,0 s y 151 MB) |
| Los dos servidores con un archivo abierto | ~680 MB (Angular ~370, TypeScript ~305) |
| La app con un `.ts` y un `.html` abiertos | 848–1.008 MB |
| Al volver a comprobar | picos de 1.242 y 1.316 MB |
| Con 300 componentes | servidores 833 MB y compilador 488 MB; la app entera, estimada en más de 1,5 GB |

Tras un cambio en el disco, los errores de un archivo abierto se quitan en unos 2 s, y los de uno cerrado, en unos 6.

**HTML, CSS y SCSS**, en Linux:

| Caso | Tiempo y memoria |
| --- | --- |
| Revisar una web de 7 archivos | ~0,34 s y 121 MB |
| Revisar este repositorio (120 archivos, sin avisos falsos) | ~0,6 s y 150 MB |
| La app con Angular, `tsserver` y el de HTML y estilos a la vez | pico de 1.422 MB (491, 267 y 138 MB los tres) |

**Java**, en Linux, con proyectos de ejemplo pequeños:

| Caso | Tiempo y memoria |
| --- | --- |
| Maven | ~14 s la primera vez y ~2,5 s después |
| Gradle | ~27 s la primera vez y ~3 s después |
| Con Lombok | ~8 s |
| `jdtls` | ~900 MB |
| Cada demonio de Gradle | ~500 MB; al cerrarse en reposo se liberan 500–700 MB |
| La app entera con Gradle | pico de 2.239 MB |

## Pruebas

Que `tsc` no escribe nada en el proyecto se ha probado con TypeScript 6.0.3 y 7.1.2.

En Nitu Beta, en Linux:

- El permiso, un error metido y arreglado desde una terminal, TypeScript en una subcarpeta, un proyecto sin
  `npm install`, la lista con ratón y teclado y los dos temas.
- El servidor con TypeScript 6 y 7: subrayado, cuadro, corrección, un tipo cambiado desde fuera, `F8`, renombrar,
  cambiar de proyecto, apagar el permiso, el tema claro, matar el servidor, un archivo grande y salir sin dejar
  procesos.

[Angular](#angular), en Nitu Beta (Linux, Angular 22): los errores de ejemplo y corregirlos, la plantilla abierta al
cambiar el componente, `F8` y «Enviar al agente» desde un `.html`, los avisos de activar y de quitar TypeScript y
Angular a la vez, desinstalar en marcha, que cambiar de proyecto cierra los servidores y salir sin dejar procesos.
Sin probar: el mensaje «No hay Angular instalado en…», que el servidor de Angular se cierre solo, un monorepo,
TypeScript 7, enviar desde la lista un error de un `.html`, `install:local` y Windows.

[HTML, CSS y SCSS](#html-css-y-scss), probado en Nitu Beta (Linux, Xvfb, con tope de 2.500 MB). Sin probar: Windows,
`install:local`, un lector de pantalla, `F8`, desinstalar HTML, CSS o SCSS, cancelar, enviar un aviso desde el clic
derecho, una plantilla Thymeleaf en la app y la salida normal de la app.

[Lenguajes](#lenguajes-instalados), probado en Nitu Beta (Linux, Xvfb; pico de memoria de 870 MB): la ventana de
programas saltada y completa, instalar y ver errores sin reiniciar, cancelar, sin internet, «Dejar de preguntar», un
proyecto apagado a mano, actualizar, desinstalar y salir a media instalación sin dejar procesos.

Sin probar: la app instalada con `install:local`, descargar un archivo suelto de un
servidor real, instalar sin `npm`, `Esc` en la ventana de programas y TypeScript 7 con los lenguajes instalados.

[Enviar al agente](#enviar-al-agente), probado en Nitu Beta (Linux, TypeScript 6 y un `claude` de pega): desde la lista
con el ratón y con `Ctrl + L`, desde el cuadro con ratón y teclado, con cambios sin guardar, sin ningún agente y en los
dos temas. Sin probar con TypeScript 7 ni en la app compilada.

[Java](#java-y-spring-boot), probado en Nitu Beta (Linux): la instalación real, errores sin ningún `.java` abierto y al
escribir, cambios desde fuera y en las dependencias, Lombok, cambiar de proyecto, los mensajes de Java antiguo y de
dos cierres, que TypeScript, Angular y CSS siguen igual y salir sin dejar procesos de Java. Sin probar en la app: sin
internet, sin Java, desinstalar Java, quitar el proyecto, enviar al agente un error de Java, recargar, un proyecto
grande, uno sin git y Windows.

Sin probar: Windows, recargar la página, los paquetes deb, rpm y AppImage, un lector de pantalla y un agente real; en
la app, tampoco sin Node ni con un fallo de `tsc`.

## Decisiones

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
  *Por qué:* la de la librería añade para los lectores de pantalla una etiqueta en inglés.
