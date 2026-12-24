---
description: "Fase 1: la app real en la raíz, con pantalla de inicio, proyectos, árbol, editor con pestañas, búsquedas, ajustes y recuperación al reabrir."
sources:
  - resource: /wiki/overview.md
---

# Fase 1 · Archivos y editor

Construir la primera versión real de Nitu en la raíz del repositorio: abrir proyectos, recorrer sus archivos, editarlos, buscar en ellos y encontrarlo todo igual al volver.

## Intención

La fase 0 respondió a si la base aguantaba (Tauri, Angular, CodeMirror) y su prototipo se borró. Hoy no hay ninguna app en el repositorio. Este plan **tiene en cuenta** aquella fase, pero no continúa su código: empieza de cero, cumpliendo `schema/arch/`.

Al acabar, la persona tiene que poder usar Nitu en Linux para ver y editar los archivos de sus proyectos. Sobre esta base se montan las terminales (fase 2), los cambios (fase 3) y los errores (fase 4). Por eso importan tanto como las pantallas:

- **El estilo, centralizado.** La persona lo ha pedido expresamente: seguir `schema/arch/styles.md` a rajatabla. Lo que se monte ahora lo heredan todas las fases.
- **No perder trabajo.** Los agentes tocan los mismos archivos que la persona. Nitu nunca pisa en silencio lo que hizo un agente ni pierde lo que la persona no ha guardado.
- **Que simplemente funcione.** Lo mínimo que pide el roadmap, sin opciones de más.

## Contexto

### El repositorio (24/12/2026)

- No hay `src/`, `src-tauri/`, `package.json` ni `angular.json`. La rama es `develop`.
- Lo que se pide está en `raw/roadmap.md`, fase 1. La maqueta orientativa, en `raw/maqueta/maqueta.html`; los colores, en `raw/marca/paletas.md`, y el logo, en `raw/marca/logo-n.svg`.
- Reglas: `schema/arch/frontend.md` (carpetas e imports), `styles.md`, `naming.md` y `recipes.md` (con la receta «puesta en marcha» y la lista de revisión).
- `scripts/check-styles.mjs` ya existe y revisa `src/`. No se modifica.
- `.gitignore` ya cubre `node_modules/`, `dist/`, `.angular/` y `src-tauri/target/`. Falta `src-tauri/gen/schemas/`.
- El plan de la fase 0 ya no está en la carpeta de planes. Sus conclusiones están en `wiki/overview.md` y su texto, en el historial: `git show a4ee063:agents-plan/2312-prueba-rapida/tareas.md`. De sus descartes siguen valiendo aquí Monaco (pesa más que CodeMirror) y Tauri 3 (está en alfa).
- El prototipo sigue en el historial de git (commit `2c678c8`, carpeta `prototype/`). Vale como referencia de configuración: `git show 2c678c8:prototype/<ruta>`.

### Versiones

Las del stack están en `schema/arch/stack.md`. Las nuevas, consultadas el 24/12/2026:

| Paquete | Versión | Para qué |
| --- | --- | --- |
| `@angular/router` | 22.3.4 | Pantalla de inicio y espacio de trabajo |
| `@angular/build`, `@angular/cli` | 22.3.2 | Compilar y `ng test` |
| `typescript` | `~6.0` | Angular pide `>=6.0 <6.1`: la 7 no vale |
| `vitest`, `jsdom` | 5.1.2, 31.3.0 | Tests |
| `@codemirror/state`, `view`, `language` | 6.7.6, 6.44.5, 6.13.1 | Módulos base del editor |
| `@codemirror/commands`, `search` | 6.11.2, 6.7.3 | Teclas y `Ctrl + F` |
| `@lezer/highlight` | 1.2.5 | Colores del código |
| `@codemirror/lang-javascript`, `lang-html`, `lang-angular` | 6.2.5, 6.4.12, 0.1.4 | TypeScript, JavaScript y HTML con Angular |
| `@codemirror/lang-css`, `lang-sass`, `lang-java` | 6.3.1, 6.0.2, 6.0.3 | CSS, SCSS y Java |
| `@codemirror/lang-json`, `lang-markdown`, `lang-xml`, `lang-yaml` | 6.0.2, 6.5.3, 6.1.0, 6.1.4 | El resto |
| `tauri-plugin-dialog` y `@tauri-apps/plugin-dialog` | 2.9.0 | Elegir carpeta |
| `ignore` (Rust) | 0.4.35 | Recorrer el proyecto respetando `.gitignore` |

`serde` y `serde_json` ya los usaba el prototipo y los necesita Tauri. Una dependencia que no esté aquí ni en `stack.md` se pregunta.

### Lo aprendido en la fase 0 que afecta aquí

- **WebKitGTK sube la memoria a varios GB** si CodeMirror recibe texto con el cursor fuera de la vista. Se arregla trayendo el cursor a la vista antes de escribir. El arreglo está en `git show 2c678c8:prototype/src/app/editor.ts` (`revealCursor` y `revealBeforeTyping`).
- Tras recorrer un archivo por código, el cursor cambiaba de columna. Solo se vio en pantalla virtual: hay que comprobarlo.

### Lo que se ha visto en Orca

El código de [Orca](https://github.com/stablyai/orca) es MIT. La persona quiere que se consulte **cuando algo sea enrevesado o no se sepa cómo mejorar**. Es Electron y React, así que sirve la idea, no el código tal cual. Si se adapta un trozo reconocible, se conserva su aviso de licencia en un fichero, no en un comentario.

| Tema | Fichero en Orca | Qué se aprovecha |
| --- | --- | --- |
| Conflicto al guardar | `src/renderer/src/components/editor/save/queue/editor-save-disk-precondition.ts` | Huella del contenido leído, comparada justo antes de escribir. Solo «Sobrescribir» se la salta |
| Conflicto al reabrir | `src/renderer/src/components/editor/external-changes/editor-restored-tab-conflict-scan.ts` | La huella se guarda junto al texto sin guardar |
| Búsqueda de texto | `src/shared/file-search/text-search.ts` | Incluye ocultos, excluye `.git`; 2.000 resultados, 15 s y 5 MB por archivo |
| Búsqueda por nombre | `src/shared/quick-open/quick-open-path-search.ts` | 50 resultados, ordenados por puntuación; el nombre pesa más que la ruta |

## Qué se construye

### Pantallas

- **Inicio** (sin proyectos): logo, «nitu» en Liberation Mono, el lema «Native IDE for Terminal Users», el botón «Abrir carpeta» y los atajos.
- **Espacio de trabajo** (con algún proyecto): cabecera con logo, nombre y botón «Ajustes», y tres bloques redondeados y separados. La ventana conserva la barra de título del sistema.

| Izquierda | Centro | Derecha |
| --- | --- | --- |
| Proyectos y sus subcarpetas, y «Abrir carpeta» | Pestañas y editor; sin pestañas, los atajos | Árbol de archivos |

### Proyectos

- Un proyecto es una carpeta abierta. Al desplegarlo se ven sus subcarpetas de primer nivel. Pulsar una centra ahí el árbol de la derecha; pulsar el proyecto lo muestra entero.
- En la lista de subcarpetas no salen `.git` ni las ignoradas por git.
- Cada proyecto tiene sus propias pestañas, también con lo que esté sin guardar.
- Si la carpeta no está en un repo de git, se pregunta si se abre igualmente, solo al añadirla. Una subcarpeta de un repo cuenta como repo.
- Abrir una carpeta que ya está en la lista va a ella.
- Se quita con una ✕ al pasar el ratón, accesible con el teclado. No borra nada del disco. Si tiene textos sin guardar, pregunta antes.
- Si la carpeta ya no existe, sale en gris con «No se encuentra» y la persona decide si la quita.

### Árbol

- Solo ver y abrir. Primero carpetas y luego archivos, por orden alfabético. Se cargan las carpetas al desplegarlas.
- Muestra todo menos `.git`. Lo ignorado por git va en gris, con una indicación también para lectores de pantalla.
- Un clic abre el archivo en su pestaña, o va a ella si ya estaba.
- Se actualiza al volver a la ventana y al desplegar una carpeta, conservando lo desplegado.

### Editor

- `Ctrl + S` guarda. Un punto en la pestaña, con texto accesible, indica cambios sin guardar.
- **Conflicto:** si el archivo cambió en el disco desde que se leyó, al guardar se pregunta: «Sobrescribir», «Cargar el del disco» o «Cancelar». Si se borró, `Ctrl + S` lo vuelve a crear.
- Al volver a la ventana se releen los archivos abiertos sin cambios propios. Los que tienen cambios no se tocan.
- Al cerrar con `Ctrl + W` una pestaña con cambios: «Guardar», «Descartar» o «Cancelar».
- Se respetan los finales de línea (LF o CRLF) y la marca BOM de cada archivo.
- Lo que no es texto UTF-8 o pasa de 10 MB no se abre: la pestaña dice «Este archivo no se puede mostrar» y el motivo.
- Colores para TypeScript, JavaScript, HTML con Angular, CSS, SCSS, Java, JSON, Markdown, XML y YAML. El resto, como texto.

### Búsquedas

Una ventana flotante con dos modos, que se maneja con el teclado. Siempre buscan en **todo el proyecto activo**, aunque el árbol esté centrado en una subcarpeta, y se saltan lo ignorado por git y `.git`.

- **Por nombre:** hasta 50 resultados.
- **Por texto:** sin distinguir mayúsculas y sin más opciones. Cada resultado muestra archivo, línea y fragmento, y al elegirlo se abre en esa línea. Límites: 2.000 resultados, 15 s y archivos de hasta 5 MB. Si se corta, se dice.

Buscan en el disco, no en los textos sin guardar.

### Atajos

| Acción | Linux | Windows |
| --- | --- | --- |
| Buscar archivo | `Ctrl + P` | `Ctrl + P` |
| Buscar texto | `Ctrl + Shift + F` | `Ctrl + Shift + F` |
| Guardar | `Ctrl + S` | `Ctrl + S` |
| Cerrar pestaña | `Ctrl + W` | `Ctrl + W` |
| Ir a la pestaña 1, 2, 3… | `Alt + número` | `Ctrl + número` |

Son los que se enseñan en el inicio, en el centro sin pestañas y en Ajustes, todos desde una única lista en el código. Además, `Ctrl + F` busca dentro del archivo. `Ctrl + T` no hace nada ni se enseña hasta la fase 2.

### Datos

- Un JSON con `version` en la carpeta de datos de la app (identificador `io.github.ilymaiki.nitu`), con: tema, ancho de los bloques, proyectos, proyecto activo y, por proyecto, carpeta elegida, pestañas y pestaña activa.
- Un archivo aparte por cada texto sin guardar, con la huella del archivo del que partía.
- Los escribe Rust en un archivo temporal que luego sustituye al bueno, para que un cierre brusco no lo deje a medias.
- Si el JSON está dañado, se aparta con otro nombre, se avisa y se empieza con los datos iniciales. No se borra.

### Colores

Gamas de `$palette`, de 1 (más oscuro) a 9 (más claro), además de `black` y `white`:

- `neutral`: `#0E0E0E` `#1F1F1F` `#262626` `#6B6B6B` `#8A8A8A` `#DDDDDD` `#EBEBEB` `#EDEDED` `#F2F2F2`
- `green`: los nueve de `raw/marca/paletas.md`, en su orden.
- `red`: nueve tonos que incluyan `#C23434` y `#EF5F5F`; el resto se completa entre ellos.

| Función | Oscuro | Claro |
| --- | --- | --- |
| `background` | `black` | `neutral` 9 |
| `surface` | `neutral` 1 | `white` |
| `surface-raised` (selección) | `neutral` 2 | `neutral` 7 |
| `border` | `neutral` 3 | `neutral` 6 |
| `text` | `neutral` 8 | `neutral` 1 |
| `text-secondary` | `neutral` 5 | `neutral` 4 |
| `accent` | `green` 5 | `green` 3 |
| `danger` | `#EF5F5F` | `#C23434` |

- Sobre `surface-raised` en claro, `text-secondary` se queda en 4,47:1: ahí se usa `text`.
- El código va en verdes y grises, con funciones propias (`syntax-keyword`, `syntax-string`, `syntax-comment`…). Los tonos concretos se eligen al hacerlo, cumpliendo 4,5:1 en los dos temas. El rojo no se usa en la sintaxis.
- Fuentes: `body` Geist, `display` Liberation Mono (solo el título) y `numeric` JetBrains Mono (código).

## Reglas para todas las tareas

Cada subagente las cumple, y una tarea no está hecha si falla alguna:

1. **Estilos.** Leer `schema/arch/styles.md` antes de tocar un `.html` o un `.scss`.
   - Nada de estilos en `src/app/`. Todo en `src/styles/`, con sus carpetas `s01` a `s06`.
   - Valores solo de tokens `--nt-sys-*`. Los hexadecimales, solo en `_variables.scss`.
   - Primero se usa lo que hay, luego se amplía y solo al final se crea ([orden](../../schema/arch/styles.md#cuando-una-página-necesita-algo-propio)).
   - Los colores y letras de CodeMirror se leen de los tokens, y se vuelven a leer al cambiar de tema.
   - Al terminar, decir qué bloques, layouts, utilidades y funciones de color son nuevos: van al catálogo.
2. **Arquitectura.** Leer `frontend.md`, `naming.md` y `recipes.md`. Un solo estado (`DataStore`), lógica en funciones puras con test y sin comentarios en `src/`. `invoke` solo en `data/`.
3. **Rust, el mínimo:** archivos, git, búsqueda y datos de Nitu. Los errores se devuelven y se enseñan en español. Los comandos que leen el disco no bloquean la ventana.
4. **Sin dar por hecho el sistema:** rutas de Linux y de Windows en los tests.
5. **Comprobaciones:** `npm run build`, `npx ng test --watch=false`, `cargo test` y `cargo clippy` en `src-tauri/`, `node scripts/check-styles.mjs` y la lista de revisión de `recipes.md` (`DOMINIOS='projects|files|search|settings'`; `ALMACEN` no aplica, porque no hay paquete de almacenamiento). Las que no dependen entre sí se lanzan a la vez.
6. **Arrancar la app con cuidado.** Una sola vez a la vez, avisando antes a la persona, con tope de memoria: `systemd-run --user --scope -p MemoryMax=1500M -p MemorySwapMax=0 -p CPUWeight=20`, y un vigilante que la cierre al pasar de 900 MB. Lo normal eran 330–520 MB. El tope es para la app, no para compilar: se compila antes. Las pruebas usan una carpeta de datos temporal y proyectos de ejemplo temporales, nunca los de la persona.
7. **Sin commits ni push.** Solo cuando la persona lo pida.

## Fases

Se aplican seguidas, en este orden:

1. [Base y pantalla de inicio](tareas-001.md): la app arranca en la raíz, con los estilos y los dos temas montados.
2. [Proyectos y árbol](tareas-002.md): se abren carpetas y se recorren sus archivos.
3. [Editor y pestañas](tareas-003.md): se editan y guardan archivos sin perder ni pisar nada.
4. [Búsquedas](tareas-004.md): se encuentra un archivo o un texto en el proyecto.
5. [Ajustes, recuperación y cierre](tareas-005.md): ventana de Ajustes, todo como se dejó y comprobación de la fase entera.

Después, la persona prueba la fase en Linux. Marcarla en `raw/roadmap.md` y pasar a la fase 2 dependen de su visto bueno.

## Decisiones

Tomadas con la persona:

- **Un plan con cinco partes, aplicadas seguidas.** Cada una deja la app funcionando.
- **Estilos centralizados según `styles.md`, a rajatabla.** Petición expresa.
- **Un proyecto es una carpeta, con sus subcarpetas de primer nivel.** Sigue la maqueta. *Candidata a ADR* de `projects`.
- **Cada proyecto tiene sus pestañas.** Encaja con tener agentes por proyecto. *Candidata a ADR* de `projects`.
- **Guardar con `Ctrl + S`, no automático.** Un guardado automático podría pisar a un agente. *Candidata a ADR* de `editor`.
- **Huella del contenido antes de escribir, y preguntar si no coincide.** *Candidata a ADR* de `editor`.
- **Lo que no se ha guardado se recupera al reabrir**, sin preguntar al cerrar la app. *Candidata a ADR* de `editor`.
- **Árbol de solo ver y abrir.** Crear, renombrar y borrar se hacen en la terminal o con el agente.
- **El árbol lo enseña todo; la búsqueda se salta lo ignorado.** Permite abrir un `.env` sin llenar la búsqueda de `node_modules`. *Candidata a ADR* de `files`.
- **Las búsquedas son en todo el proyecto**, no en la carpeta elegida. *Candidata a ADR* de `search`.
- **El árbol se actualiza al volver a la ventana.** Vigilar el disco es de la fase 3.
- **Datos propios desde Rust, sin plugin.** El plugin `store` escribe directamente sobre el archivo. *Candidata a ADR* global, en `schema/arch/frontend.md`.
- **Iconos: solo los SVG usados de Lucide** (ISC), copiados con su licencia.
- **Barra de título del sistema.** La propia da problemas en Wayland.
- **Bloques laterales ajustables arrastrando el borde**, y se recuerda su ancho.
- **Tema oscuro la primera vez.** Se puede elegir oscuro, claro o sistema.
- **Ajustes solo con lo que funciona.** De opciones, solo el tema.
- **Código en verdes y grises;** rojo más oscuro en el tema claro, por contraste; y `#111111` pasa a `#0E0E0E` para no pasar de 9 tonos.
- **Identificador `io.github.ilymaiki.nitu`.** Da nombre a la carpeta de datos.
- **Permiso para completar `schema/arch/`** solo en lo que dice «Documentación», y para añadir las ideas al roadmap.

## Documentación

Tras cada fase, según `schema/update.md`, con su entrada en `wiki/log.md` y `wiki/index.md` al día. Lo de `schema/`, `raw/` y `docs/` lo hacen las tareas; lo de `wiki/`, `/do-plan-apply`.

| Fase | Páginas |
| --- | --- |
| 1 | `wiki/design-system.md`: se crea, con funciones de color, bloques, layouts, utilidades y componentes de `shared/`. `wiki/overview.md`: ya hay app, y dónde guarda sus datos |
| 2 | `wiki/features/projects/index.md` y `wiki/features/files/index.md`: se crean. Catálogo |
| 3 | `wiki/features/editor/index.md`: se crea. En `overview.md`, lo resuelto de WebKitGTK. Catálogo |
| 4 | `wiki/features/search/index.md`: se crea. Catálogo |
| 5 | `wiki/features/settings/index.md`: se crea. `projects` y `editor`: la recuperación. Catálogo |

ADR propuestos (con la fecha en que se apliquen):

- `projects` · Un proyecto es una carpeta y tiene sus propias pestañas. *Por qué:* cada proyecto tendrá sus agentes, y mezclarlos llena la barra.
- `files` · El árbol enseña todo menos `.git`; lo ignorado va en gris. *Por qué:* hay que poder abrir archivos como `.env`.
- `editor` · Se guarda solo con `Ctrl + S`. *Por qué:* guardar solo podría pisar lo que está cambiando un agente.
- `editor` · Antes de escribir se compara la huella del archivo con la que se leyó, y si cambió se pregunta. *Por qué:* un agente puede haberlo modificado.
- `editor` · Lo que no se ha guardado se conserva aparte con su huella y vuelve al reabrir. *Por qué:* un cierre brusco no pierde trabajo y el conflicto se sigue detectando.
- `editor` · Antes de escribir se trae el cursor a la vista. *Por qué:* si no, WebKitGTK sube la memoria a varios GB.
- `search` · Se busca siempre en todo el proyecto, sin lo ignorado por git. *Por qué:* que no falten resultados por olvidar qué carpeta estaba elegida.

## Dudas pendientes

Ninguna.

## Discrepancias con los planes anteriores

- La fase 0 dejó CodeMirror decidido solo con el lenguaje de TypeScript. Aquí se añaden los demás.
- `raw/marca/paletas.md` usa `#EF5F5F` en los dos temas y `#111111` como texto claro. Aquí cambian, por decisión de la persona. `paletas.md` no se toca.

## Descartado

- **Continuar el prototipo:** era desechable y no cumplía las reglas.
- **Proyecto como grupo de carpetas de varios sitios:** más pantallas y ajustes.
- **Pestañas de todos los proyectos juntas:** se mezclan.
- **Guardado automático:** puede pisar a un agente.
- **Preguntar al cerrar la app con cambios:** un cierre brusco los perdería igual.
- **Plugin `store`:** un corte mientras escribe puede estropear el archivo.
- **`notify` para vigilar el disco:** es de la fase 3.
- **`@codemirror/language-data`:** instala más de 100 lenguajes.
- **Paquete `@lucide/angular`:** bastan unos pocos SVG.
- **Ventana sin barra del sistema:** problemas en Wayland y en Windows.
- **Resultados de texto en un panel fijo:** ocupa sitio siempre.
- **Vista previa con un clic, como VS Code:** más lógica para poco.
- **Buscar solo en la carpeta elegida, u ocultar lo ignorado en el árbol.**
- **Colores de código variados:** se salen de la marca.
- **Identificador `dev.nitu.app`:** supone un dominio que quizá no es de la persona.

## Fuera de alcance

- Tamaño de letra del editor, ajuste de línea, reducir animaciones y tamaño de tabulación como opciones. Se anotan en el roadmap. Las animaciones sí respetan el ajuste del sistema.
- Crear, renombrar o borrar desde el árbol.
- Ver imágenes. Mayúsculas y expresiones regulares en la búsqueda del proyecto.
- Recordar el tamaño de la ventana: se abre a 1280 × 800.
- `Ctrl + T`, terminales y agentes (fase 2). Los apartados Terminales, Avisos e Issues de Ajustes.
- Lista de cambios, y actualizar el árbol y el editor en el momento (fase 3).
- Marcar errores en el código (fase 4).
- Adaptar y probar en Windows: después de la fase 4. Se escribe sin dar por hecho Linux.
- Instaladores y README (fase 9).
