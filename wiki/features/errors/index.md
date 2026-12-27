---
description: "Errores: los de TypeScript de todo el proyecto (tsc) y de lo abierto (servidor de lenguaje), con permiso por proyecto, lista, subrayado, envío al agente, memoria, límites y decisiones."
---

# Errores

Los errores de TypeScript de todo el proyecto activo: una lista en el bloque derecho del
[espacio de trabajo](../projects/index.md#espacio-de-trabajo), y en rojo los archivos y carpetas del
[árbol](../files/index.md#errores-en-el-árbol) y las [pestañas](../editor/index.md#pestañas) que los tienen. En los
archivos abiertos, además, [subrayados en el editor](../editor/index.md#errores-subrayados) mientras se escribe. Cada
error se puede [enviar al agente](#enviar-al-agente). No tiene ruta propia.

Salen de dos sitios: `tsc`, que mira [todo el proyecto](#de-dónde-salen), y un
[servidor de lenguaje](#servidor-de-lenguaje) para lo abierto.

| Qué | Código |
| --- | --- |
| Lista | `src/app/features/errors/components/errors-list/` (`nt-errors-list`) |
| Subrayado, cuadro y su botón | `src/app/features/editor/logic/editor-problems.ts` |
| Texto que recibe el agente | `src/app/data/terminals/agent-message.ts` |
| Cuándo se comprueba y qué se guarda | `src/app/features/errors/logic/project-errors.ts` |
| Llamadas a Rust, repetidos, orden y marcas | `src/app/data/files/type-errors.ts` |
| Permiso | `src/app/data/projects/error-check.ts` |
| Buscar las configuraciones y ejecutar `tsc` | `src-tauri/src/type_errors.rs` |
| Errores de lo abierto, y cliente LSP propio, sin librería | `src/app/features/errors/logic/`: `server-errors.ts`, `language-client.ts`, `language-text.ts` y `disk-changes.ts` |
| Llamadas del servidor y rutas `file://` | `src/app/data/files/language-server.ts` y `data/values/paths/file-uris.ts` |
| Arrancar el servidor y pasarle mensajes | `src-tauri/src/language_server.rs` |

## Permiso

Comprobar ejecuta el TypeScript que hay dentro de la carpeta, así que se pide una vez por proyecto. Hasta que se da,
no se ejecuta nada ni hay errores en ningún sitio.

| `checkErrors` | Qué enseña la lista |
| --- | --- |
| Sin elegir | «Buscar errores en este proyecto», «Se ejecuta el TypeScript que hay en esta carpeta.» y el botón «Buscar errores» |
| `true` | Los errores |
| `false` | «Búsqueda apagada», «La búsqueda de errores está apagada en este proyecto.» y el botón «Volver a encenderla» |

- Se cambia también en [Ajustes](../settings/index.md#proyectos), con «Buscar errores». Al apagarlo se corta la
  comprobación en marcha, se cierra el servidor y desaparecen los errores.
- Rust no arranca el servidor sin comprobar antes el permiso en `data.json`.
- Se guarda con el proyecto ([datos](../projects/index.md#datos)): al quitarlo de la lista se pierde.
- Si no se puede guardar al pulsar el botón, sale «No se ha podido guardar el ajuste.».

## De dónde salen

Los da `tsc`, el TypeScript instalado en el propio proyecto, ejecutado con Node. Termina y se cierra: no se queda
vigilando. Lee lo que hay en el disco, no lo que está sin guardar: eso lo ve el
[servidor](#servidor-de-lenguaje), en los archivos abiertos.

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

Mira los archivos abiertos, con lo que haya sin guardar.

| TypeScript del archivo | Qué se ejecuta, con Node | Cómo llegan los errores |
| --- | --- | --- |
| 6 o anterior | `typescript-language-server` 6.1.0, incluido en Nitu, sobre el `tsserver` del proyecto | Los manda él, sin número de versión |
| 7 o posterior | `tsc --lsp --stdio`, del propio proyecto | Se le piden (`textDocument/diagnostic`) |

- Rust decide qué se ejecuta a partir del proyecto; la interfaz no le manda órdenes ni ejecutables. Solo separa los
  mensajes (`Content-Length`), sin interpretarlos.
- El incluido se busca junto al ejecutable (`typescript-language-server/`) y después en los recursos de Tauri, nunca
  en el `PATH`. Va en `bundle.resources` de `tauri.conf.json`, con su licencia, y
  [`install:local`](../../overview.md#las-dos-apps) lo copia junto a la app.
- A Node se le pide limpiar memoria más a menudo (`--max-semi-space-size=1`, por `NODE_OPTIONS`, delante de las
  opciones que ya traiga).
- Al de la 6 se le pide un solo `tsserver` (`useSyntaxServer: 'never'`): unos 165 MB menos.
- Ninguno descarga tipos por su cuenta (`disableAutomaticTypingAcquisition`; en TypeScript 7,
  `userPreferences.disableAutomaticTypeAcquisition`).

**Cuándo está en marcha**

- No arranca hasta que acaba la primera comprobación del proyecto, para no sumar su memoria a la de `tsc`.
- Solo en el proyecto activo y con permiso. Hay uno por cada instalación de TypeScript de sus archivos abiertos.
- Se abren en él los `.ts`, `.tsx`, `.js`, `.jsx`, `.mts`, `.cts`, `.mjs` y `.cjs` que el editor ya ha cargado. Un `.md`
  o un `.html` no lo arrancan.
- Se cierra al cerrar su último archivo, cambiar de proyecto, apagar la búsqueda, recargar la página o salir de la
  app: se le pide que acabe y, si no responde, se mata con sus hijos.
- Si se cierra solo o no arranca, se reintenta una vez. A la segunda se dice en la lista y en esos archivos quedan los
  errores de `tsc`, hasta cambiar de proyecto o apagar y encender la búsqueda.

**De qué se entera**

- Lo tecleado se le manda tras 300 ms sin escribir.
- Guardar, y que un archivo abierto cambie en el disco, se le avisa al momento.
- Los demás cambios del disco los conoce por los archivos que git da por cambiados, con la misma
  [lectura de cada 2 s](../changes/index.md#cuándo-se-relee): ninguno de los dos servidores vigila el disco.

**Qué manda**

- En un archivo abierto, lo que diga el servidor sustituye a lo de `tsc` en la lista, el árbol, la pestaña y los
  números. Hasta su primera respuesta valen los de `tsc`.
- Solo cuentan los errores (gravedad 1), no los avisos ni las sugerencias.
- Al cerrar un archivo vuelven los de `tsc`. Si no le quedaba nada sin guardar, y se guardó o cambió en el disco
  sin que haya habido comprobación desde entonces, se mantienen los del servidor hasta que acabe la siguiente.

## La lista

**Abrirla**

- En el título del panel, un botón junto al de [cambios](../changes/index.md) alterna entre el árbol y los errores. El
  título pasa a «Errores».
- El botón lleva el número de errores, hasta «99+». Sin errores o sin permiso no sale.
- `Ctrl + Shift + M` («Mostrar los errores») solo la muestra. Enseña el bloque derecho si está escondido, pone el foco
  en la lista y vacía el buscador de archivos. No actúa con un diálogo abierto ni con el foco en una terminal.

**Qué enseña**

- Agrupada por archivo, ordenada por ruta, y dentro por línea y columna.
- De cada archivo: icono, nombre en rojo, carpeta en gris y número de errores. Se pliega con un clic.
- De cada error: la primera línea de su mensaje, recortada, y su línea. Al pasar el ratón sale el mensaje entero con
  su código (`TS2322`).
- Pulsar un error, o `Intro`, abre el archivo en su línea y su columna.
- El clic derecho sobre un error, `Ctrl + L` y las demás formas de [enviarlo](#enviar-al-agente).
- `↑` `↓` `Inicio` `Fin` mueven la selección. `←` pliega el archivo o sube desde un error a él; `→` despliega o entra;
  `Intro` sobre un archivo pliega o despliega.
- Al actualizarse conserva la posición, la fila elegida y lo plegado. Lo plegado no se guarda al cerrar la app.

## Enviar al agente

Se manda un error cada vez, y se pega sin mandar el mensaje. El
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
| Sin errores | «No hay errores de TypeScript» |
| Sin `tsconfig.json` ni `jsconfig.json` | «Este proyecto no tiene configuración de TypeScript» |
| Ninguna configuración tiene TypeScript | «No hay TypeScript instalado en este proyecto: ejecuta «npm install»» |
| Solo le falta a algunas | «No hay TypeScript instalado en «carpeta»: ejecuta «npm install».», y se comprueba el resto |
| Sin Node | «No se encuentra Node» |
| `tsc` falla sin dar errores | «TypeScript ha fallado: » y la primera línea de lo que dice |
| `tsc` no se puede ejecutar | «No se ha podido ejecutar TypeScript: » y el motivo |
| El servidor se cierra solo por segunda vez | «El servidor de TypeScript se ha cerrado dos veces: los errores salen solo al comprobar el proyecto.» |
| El servidor no se puede arrancar, por segunda vez | «El servidor de TypeScript no funciona. » y el motivo |

## Límites

- `tsc` solo da la línea donde empieza un error: el rango de líneas (`:12-20`) se envía con los archivos abiertos, por
  el servidor. En los cerrados va la primera.
- En una pestaña con texto sin guardar que aún no se ha cargado, la línea es la de `tsc`, que mira el disco, y el código
  que se envía es el del texto sin guardar: pueden no coincidir.
- `F8` se salta un error contenido en el rango de otro. Con el ratón salen los botones de los dos; con el teclado, ese se
  envía desde la lista.
- Las plantillas de Angular no se revisan.
- Los `.js` se revisan solo si la configuración del proyecto lo pide.
- Un archivo que no entra en ninguna configuración solo se revisa mientras está abierto. Sin ningún `tsconfig.json` ni
  `jsconfig.json`, sus errores salen en la lista bajo el mensaje que lo dice.
- El servidor incluido pide Node 22.22.2 o posterior.
- Sin git, o con lo que git ignora (un `npm install` de tipos, por ejemplo), el servidor no se entera de los cambios en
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

## Pruebas

Que `tsc` no escribe nada en el proyecto se ha probado con TypeScript 6.0.3 y 7.1.2.

En Nitu Dev, en Linux:

- El permiso, un error metido y arreglado desde una terminal, TypeScript en una subcarpeta, un proyecto sin
  `npm install`, la lista con ratón y teclado y los dos temas.
- El servidor con TypeScript 6 y 7: subrayado, cuadro, corrección, un tipo cambiado desde fuera, `F8`, renombrar,
  cambiar de proyecto, apagar el permiso, el tema claro, matar el servidor, un archivo grande y salir sin dejar
  procesos.

La app compilada e instalada con `install:local` en otro destino encuentra el servidor.

[Enviar al agente](#enviar-al-agente), probado en Nitu Dev (Linux, TypeScript 6 y un `claude` de pega): desde la lista
con el ratón y con `Ctrl + L`, desde el cuadro con ratón y teclado, con cambios sin guardar, sin ningún agente y en los
dos temas. Sin probar con TypeScript 7 ni en la app compilada.

Sin probar: Windows, recargar la página, los paquetes deb, rpm y AppImage, un lector de pantalla y un agente real; en
la app, tampoco sin Node ni con un fallo de `tsc`.

## Decisiones

- **2026-12-27** · Se usa el TypeScript de cada proyecto, no uno de Nitu.
  *Por qué:* con otra versión saldrían errores que al compilar no existen.
- **2026-12-27** · La lista sale de `tsc --noEmit`, que se cierra al terminar.
  *Por qué:* los servidores de lenguaje no dan los errores de todo el proyecto, y vigilando ocuparía cientos de MB.
- **2026-12-27** · Antes de buscar errores se pide permiso, una vez por proyecto.
  *Por qué:* se ejecuta código que está dentro de la carpeta del proyecto.
- **2026-12-27** · `tsc` va en modo incremental, con un `.tsbuildinfo` por configuración en la caché de la app, que se
  conserva entre comprobaciones y se borra si la comprobación falla o se cancela.
  *Por qué:* reutiliza la anterior, con menos memoria y menos de la mitad de tiempo. Además, con `composite`,
  `--incremental false` da TS6379 y escribe en el proyecto, y `--composite false` da TS5069 si hay `declarationMap`.
- **2026-12-27** · Se ahorra memoria sin cambiar lo que se ve: Node limpia más a menudo y el servidor espera a la
  primera comprobación.
  *Por qué:* en un proyecto grande la app pasaba de 1.300 MB.
- **2026-12-27** · Para lo abierto, un servidor de lenguaje: el de TypeScript 7 si el proyecto lo usa, y si no
  `typescript-language-server`, incluido en Nitu. Lo que diga manda sobre `tsc` en ese archivo.
  *Por qué:* TypeScript 6 y anteriores no hablan LSP, y el editor y la lista no pueden contradecirse.
- **2026-12-27** · Al agente se le envía un error cada vez, no todos los de un archivo juntos.
  *Por qué:* se ofreció y la persona no lo eligió.
- **2026-12-27** · El botón del cuadro del editor es propio, no una `action` de `@codemirror/lint`.
  *Por qué:* la de la librería añade para los lectores de pantalla una etiqueta en inglés.
