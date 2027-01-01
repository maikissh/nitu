# Nombres

Cómo se llama cada cosa. Carpetas: [frontend.md](frontend.md). Estilos: [styles.md](styles.md). Pasos: [recipes.md](recipes.md).

Código en inglés, también los tests. Los textos que ve el usuario van en `texts/`, en español y en inglés.

## La regla principal

**Un nombre dice para qué sirve algo.** No dice qué contiene hoy ni de qué librería sale.

| Correcto | Incorrecto | Por qué falla |
| --- | --- | --- |
| `TerminalSessions` | `XtermService` | Dice la librería. Si cambia, el nombre miente |
| `_code-editor.scss` | `_codemirror.scss` | Lo mismo |
| `button--danger` | `button--red` | El color depende del tema |
| `project-row__title` | `project-row__nitu` | Dice el contenido, y cada proyecto tiene el suyo |

La única excepción son las gamas de `$palette` (`green`, `neutral`): se llaman como su color porque solo las usan los temas.

## Ficheros

Siempre en kebab-case. No hay ficheros `utils` ni `helpers`. La excepción son los de `texts/es/` y `texts/en/`, que
empiezan por `es_` y `en_` para distinguirlos al buscarlos: `es_projects.ts`, `en_projects.ts`.

| Qué es | Nombre | Ejemplo |
| --- | --- | --- |
| Componente | `<name>.ts` y `.html` | `issue-row.ts`, en `issue-row/` |
| Servicio | `<name>.ts`, sin `.service` | `terminal-sessions.ts` |
| Pipe | `<name>.pipe.ts` | `file-size.pipe.ts` |
| Guards | `<name>-guards.ts` | `project-guards.ts` |
| Funciones de un tema | El tema | `file-paths.ts` |
| Funciones de un solo componente | Empieza por el del componente | `issue-form-validation.ts` |
| Test | El del fichero que prueba | `file-paths.spec.ts` |
| SASS que se importa | Con `_` delante | `_variables.scss` |

## Clases y tipos

En PascalCase.

| Qué es | Nombre | Ejemplo |
| --- | --- | --- |
| Componente o página | El del fichero, sin `Component` | `IssueRow` |
| Servicio | El del fichero, sin `Service` | `TerminalSessions` |
| Pipe | Con `Pipe` al final | `FileSizePipe` |
| Interfaz o tipo | En singular, sin `I` delante | `Project`, `Issue` |
| Dato tal como está guardado | `Stored…` | `StoredProject` |
| Datos para crear o cambiar algo | `…Input` | `IssueInput` |
| Lo escrito en un formulario | `…FormValues` | `IssueFormValues` |
| Resultado de validarlo | `…FormValidation` | `IssueFormValidation` |

## Selectores

| Qué es | Selector | Ejemplo |
| --- | --- | --- |
| Componente | `nt-<name>` | `nt-issue-row` |
| Componente sobre una etiqueta HTML | `etiqueta[nt<Name>]` | `<button ntButton>` |
| Página | No lleva | |
| Pipe | camelCase, sin `nt` | `fileSize` |

## Funciones puras

En camelCase. El principio dice qué hace.

| Empieza por | Qué hace | Ejemplo |
| --- | --- | --- |
| `is`, `has`, `can`, `needs` | Responde sí o no | `isGitRepository`, `canFinishIssue` |
| `parse` | Lee un texto y saca el dato, o `null` | `parseFileReference` |
| `format` | Convierte un dato en texto | `formatFileReference` |
| `normalize` | Arregla un texto | `normalizePath` |
| `clean` | Limpia datos antes de guardarlos | `cleanIssueInput` |
| `validate` | Dice qué errores tiene un formulario | `validateIssueForm` |
| `build`, `create` | Construye algo | `buildFileTree` |
| `group`, `sort` | Agrupa u ordena | `groupDiagnostics`, `sortEntries` |
| `summarize` | Resume muchos datos | `summarizeChanges` |
| `set` | Devuelve los datos con un valor cambiado | `setTerminalFont` |

- Si solo calcula un valor, se llama como ese valor, sin `get`: `languageFor`.
- Un guard dice qué exige, sin `Guard`: `requireProject`.

## Constantes

Un valor fijo, fuera de clases y funciones, va en `UPPER_SNAKE_CASE`. Un máximo empieza por `MAX_` y una cantidad con unidad la dice al final: `MAX_TABS`, `DEBOUNCE_MS`. Los guards y la configuración de Angular van en camelCase.

## Signals, entradas y salidas

Se llaman como el dato que guardan, sin `$` ni `Signal`.

| Qué es | Nombre | Ejemplo |
| --- | --- | --- |
| Un dato | El dato | `project`, `selectedId` |
| Algo abierto | `…Open`, u `open` si solo hay una cosa | `settingsDialogOpen` |
| Algo que ha fallado | `…Failed` | `saveFailed` |
| Algo que está pasando | Acaba en `-ing` | `saving` |
| Si se puede, hay, es o se muestra | `can…`, `has…`, `is…`, `show…` | `canSend`, `hasErrors` |
| Aspecto que se activa | Un adjetivo | `compact` |
| Error de un campo | `…Error` | `titleError` |
| Color listo para el CSS | `colorVar` | `colorVar` |
| Signal privado que se publica solo para leer | `…State` | `sessionsState` |

| Salida (`output()`) | Nombre | Ejemplo |
| --- | --- | --- |
| Algo que ya ha pasado | Un participio | `closed`, `fileChosen` |
| El valor nuevo de una entrada | `<entrada>Change` | `valueChange` |

Nunca se llaman como un evento del navegador (`click`).

## Métodos

| Cuándo | Nombre | Ejemplo |
| --- | --- | --- |
| Botón o envío de un formulario | La acción | `save`, `startIssue` |
| El usuario escribe o pulsa una tecla | `on…` | `onQuery`, `onKeydown` |
| Acción que pide confirmación | `request…`, `confirm…`, `close…` | `requestDelete` |
| Cambio en `data/store/` | Verbo y dato | `addProject`, `setTheme` |

`delete` borra el dato y `remove` solo lo quita de una lista (`removeProject` no borra la carpeta).

## Tests

- `describe` lleva el nombre exacto de la función o la clase.
- `it` dice en inglés qué hace, en presente y sin `should`.
- La función que monta el componente se llama `render`. La que crea un dato de prueba, como el dato: `project`.

## Tokens

| Tipo | Nombre | Ejemplo |
| --- | --- | --- |
| De sistema | `--nt-sys-<escala>-<clave>` | `--nt-sys-space-4` |
| De bloque | `--<bloque>-<decisión>` | `--tab-background` |
| Estado privado | `--<bloque>-privateState-<x>` | `--tab-privateState-background` |

La decisión va de lo general a lo concreto: parte, propiedad y estado. Las medidas usan `inline-size` y `block-size`; si son iguales, `size`.

## Clases CSS

| Qué es | Nombre | Ejemplo |
| --- | --- | --- |
| Bloque de un componente | El del componente | `issue-row` |
| Bloque sin componente | `c-<name>` | `c-card` |
| Layout | `l-<name>` | `l-flex` |
| Utilidad global | `g--<propiedad>-<clave>` | `g--margin-4` |
| Elemento | `<bloque>__<parte>` | `issue-row__title` |
| Modificador | `--<variante o estado>` | `button--danger` |

La opción elegida es `--selected` y la pestaña en la que estás, `--active`.

## SASS

| Qué es | Nombre | Ejemplo |
| --- | --- | --- |
| Mapa de una escala | El de la escala | `$space`, `$font-size` |
| Mapa que cambia con el tema | Acaba en `-white` o `-dark` | `$colors-dark` |
| Mixin | Lo que consigue | `responsive` |
| `@keyframes` global | `nt-<name>` | `nt-fade-in` |
