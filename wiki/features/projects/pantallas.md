---
description: "Pantallas, zona vacía y abrir carpeta."
---

# Pantallas, zona vacía y abrir carpeta

Un proyecto es una carpeta abierta. Código en `src/app/features/projects/`. El árbol del proyecto activo es
de [files](../files/index.md), las [terminales](../terminals/index.md) son suyas, y en él buscan las [búsquedas](../search/index.md).

## Pantallas

| Ruta | Pantalla | Cuándo se entra |
| --- | --- | --- |
| `/` | Inicio (`pages/home/`): logo, nombre, lema, «Abrir carpeta», en grande | Sin proyectos |
| `/workspace` | Espacio de trabajo (`pages/workspace/`) | Con algún proyecto |

Los guards (`logic/project-guards.ts`) llevan a la que toca, y cada pantalla salta a la otra al añadir el
primer proyecto o quitar el último. Cualquier otra ruta va a `/`.

## Zona vacía

Sin pestañas, una zona enseña en el centro (`components/empty-zone/`): «Nueva terminal», un «Abrir …» por cada agente
ofrecido y «Buscar archivo», que abre la [búsqueda](../search/index.md) por nombre. La lista de atajos está en
[Ajustes](../settings/index.md).

## Abrir carpeta

En el inicio es el botón «Abrir carpeta»; en el panel de proyectos, el icono «Añadir carpeta».

- Usa el selector del sistema (`tauri-plugin-dialog`, solo con el permiso `dialog:allow-open`).
- Si la carpeta no está en un repositorio de git, pregunta si se abre igualmente («Abrir» o «Cancelar»).
  Solo al añadirla. Una subcarpeta de un repo cuenta como repo: basta que ella o una superior tenga `.git`, y
  no hace falta tener `git` instalado.
- Una carpeta que ya está en la lista no se repite: pasa a ser la activa.
- La carpeta añadida queda como proyecto activo.
