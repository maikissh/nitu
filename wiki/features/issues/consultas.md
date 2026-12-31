---
description: "Cuándo se consulta GitHub, cómo se ejecuta gh y los datos."
---

# Cuándo se consulta GitHub, cómo se ejecuta gh y los datos

## Cuándo se consulta

Solo con la vista de issues a la vista (no con el bloque derecho escondido) o al abrir la ventana del tablero:

- Al abrir la vista y, con ella abierta, al cambiar de proyecto o de tablero.
- Al volver a la ventana.
- Con «Actualizar» o «Volver a comprobar». Mientras se consulta, gira el icono de «Actualizar».
- Al elegir el tablero.
- Al crear una issue o cerrar su ventana.
- Al empezar o terminar una.

No hay temporizador. Sin tablero solo se comprueban los [requisitos](que-es.md#requisitos). Mientras carga, o si falla, siguen a
la vista las anteriores; las de cada proyecto se guardan en memoria hasta cerrar la app.

## Cómo se ejecuta `gh`

- Se busca en el `PATH` de la shell de la persona y se recuerda dónde está. Si no estaba, «Volver a comprobar» lo busca
  de nuevo.
- Sin preguntas (`GH_PROMPT_DISABLED=1`), sin shell por medio y con 30 s de tiempo límite por llamada; al vencer se
  cierra con sus hijos.
- La interfaz solo pide operaciones concretas, no argumentos para `gh`. Lo que escribe la persona va como variable de
  GraphQL.
- Nitu no lee ni guarda tokens, y los tapa en los mensajes de error.

## Datos

`projects[].issueBoard`, en `data.json` ([datos de los proyectos](../projects/datos.md#datos)): `id` y `title` del
tablero, y `todo`, `doing` y `done`, los identificadores de sus columnas. Si no vale, el proyecto queda sin tablero.
Un [worktree](../projects/datos.md#worktrees) usa el de su proyecto. Las issues no se guardan.
