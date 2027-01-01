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

Los guards (`logic/navigation/project-guards.ts`) llevan a la que toca, y cada pantalla salta a la otra al añadir el
primer proyecto o quitar el último. Cualquier otra ruta va a `/`.

## Zona vacía

Sin pestañas, una zona enseña en el centro (`components/empty-zone/`): «Nueva terminal», un «Abrir …» por cada agente
ofrecido y «Buscar archivo», que abre la [búsqueda](../search/index.md) por nombre. La lista de atajos está en
[Ajustes](../settings/index.md).

## Abrir carpeta

En el inicio es el botón «Abrir carpeta»; en el panel de proyectos, el icono «Añadir carpeta».

- Usa el selector del sistema (`tauri-plugin-dialog`, solo con el permiso `dialog:allow-open`).
- Si la carpeta no está en un repositorio de git, lo dice y ofrece [crearlo](#carpeta-sin-git). Solo al añadirla.
  Una subcarpeta de un repo cuenta como repo: basta que ella o una superior tenga `.git`, y para saberlo no hace
  falta tener `git` instalado.
- Una carpeta que ya está en la lista no se repite: pasa a ser la activa.
- Si la carpeta es un worktree de un proyecto de la lista (su raíz, o la subcarpeta que abre su tarjeta), se abre esa
  [tarjeta](panel.md#tarjetas) en vez de añadir otro proyecto. Si el original no está, se añade como proyecto suelto.
- La carpeta añadida queda como proyecto activo.

### Carpeta sin Git

La ventana dice «Esta carpeta no es un repositorio de Git.». Sale igual desde el inicio, el panel de proyectos y
la [primera apertura](../settings/primera-apertura.md), encima de ella.

| Botón | Qué hace |
| --- | --- |
| «Cancelar» (con el foco), o `Esc` | No añade la carpeta |
| «Abrir sin Git» | La añade sin crear nada |
| «Crear repositorio» (el principal) | Ejecuta [`git init`](../../rust/git-y-github.md#crear-el-repositorio) y, si va bien, la añade |

- Si no se puede crear, el motivo sale en la misma ventana, que sigue abierta, y no se añade nada.
- Mientras se crea, los botones y el interruptor están desactivados y la ventana no se cierra.
- El interruptor «Dejar de preguntar» vale para todas las carpetas: desde entonces se abren sin crear nada
  (`openWithoutGitUnasked`). Solo se guarda con «Abrir sin Git» o «Crear repositorio», y si la carpeta se añade. Se
  vuelve a activar en [Ajustes](../settings/notificaciones-y-proyectos.md#proyectos).
