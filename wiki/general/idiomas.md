---
description: "Inglés y español: cuál toca al abrir, qué cambia con el idioma, los textos y qué no se traduce."
---

# Idiomas

Nitu sale en inglés y se puede poner en español. Se elige en la
[primera apertura](../features/settings/primera-apertura.md) y en [Ajustes](../features/settings/apariencia.md#idioma),
y cambia al momento, sin reiniciar. Todo lo que escribe Nitu está en los dos; lo de fuera,
[no se traduce](#qué-no-se-traduce).
La wiki cita los textos en español.

## Cuál toca al abrir

| Al abrir | Idioma |
| --- | --- |
| No hay `data.json` | Inglés |
| Hay datos con idioma | El suyo |
| Hay datos sin idioma (los de antes) | Español |
| Datos dañados o que no se pueden leer | Inglés |

El dato es `locale` de `data.json` ([datos](datos.md#datos)). Lo aplica [`LocaleApplier`](../shared/locale.md).

## Qué cambia con el idioma

- Lo que está en pantalla, sin perder nada: los menús, los diálogos, los avisos y errores a la vista y las
  terminales abiertas, que siguen en marcha.
- El menú de la [bandeja](../rust/app.md#la-bandeja).
- El idioma de la [ortografía](../features/editor/ortografia.md), mientras no se haya elegido uno.
- Los errores de HTML, CSS y SCSS, en la lista y en el editor, sin volver a revisar.
- El editor de código conserva el texto sin guardar, la selección y el deshacer. Si el panel de buscar está abierto,
  se rehace y «Sustituir» sigue como estaba. El cuadro de un error abierto se cierra.
- El diff abierto reescribe sus pliegues, la ayuda de estos y su etiqueta, sin plegar lo que estaba desplegado.
- El orden alfabético del árbol, de los cambios y de los errores es el del idioma activo.
- Los nombres que pone Nitu salen en el idioma del momento en que los crea: `sin-titulo.md` o `untitled.md`, y
  «(copia)» o «(copy)» al duplicar un comando rápido, y ` copia` o ` copy` al duplicar un archivo.
- Las notificaciones, lo que se escribe al agente y lo que se escribe en la terminal si un agente no arranca salen
  en el idioma de ese momento.

## Los textos

En `src/app/texts/`. Cómo se añade uno: [receta](../../schema/arch/recipes.md#receta-un-texto).

| Fichero | Qué hace |
| --- | --- |
| `texts.ts` | El idioma activo, `useLocale`, `texts` (los textos de ese idioma) y `LOCALE_OPTIONS`. |
| `es/` | La base: un archivo por parte de la app y un `es_index.ts` que los une, con el tipo `Texts`. |
| `en/` | Los mismos archivos, con `en_` en vez de `es_` y el tipo de los de `es/`: si falta o sobra un texto, no compila. |
| `failures.ts` | `failureText`: la frase de un [error de Rust](../rust/errores.md#la-frase). |
| `web-problems.ts` | `problemMessage`: la frase de un [error de HTML y estilos](../rust/errores.md#errores-de-html-css-y-scss). |

Cada archivo lleva delante el idioma de su carpeta (`es_common.ts`, `en_common.ts`). El índice está en la raíz de
`es/` y `en/`; los demás, en una carpeta por tema:

| Carpeta | Archivos |
| --- | --- |
| `general/` | `common`, `notices`, `failures`, `tray` |
| `workspace/` | `projects`, `welcome`, `terminals`, `issues` |
| `code/` | `editor`, `files`, `changes`, `search`, `errors`, `web-problems` |
| `settings/` | `settings`, `shortcuts`, `languages` |

- `texts()` es un signal: lo que lo lee al pintar o en un `computed` cambia con el idioma. Lo que tiene que cambiar
  estando en pantalla se guarda como dato (un id, un tipo de fallo), no como frase.
- El idioma activo del módulo, antes de fijarlo, es el español, para que los tests sigan en español. La app lo fija
  al arrancar según los datos.
- Los porcentajes los escribe cada idioma: «50 %» en español y «50%» en inglés.

## Qué no se traduce

- Lo que dicen otros programas (git, `gh`, npm, TypeScript, Angular, Sass, Java) y el sistema: sale como venga,
  también dentro de una frase de Nitu.
- Lo ya escrito en una terminal o enviado a un agente.
- Los botones del diálogo de carpeta del sistema, que siguen su idioma.
- Los nombres que ya existen, de archivos o de comandos rápidos: no se renombran.
