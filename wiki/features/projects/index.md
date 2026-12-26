---
description: "Proyectos: pantalla de inicio, abrir, buscar y quitar proyectos, su rama, espacio de trabajo con tres bloques y sus datos."
---

# Proyectos

Un proyecto es una carpeta abierta. Código en `src/app/features/projects/`. El árbol del proyecto activo es
de [files](../files/index.md), y en él buscan las [búsquedas](../search/index.md).

## Pantallas

| Ruta | Pantalla | Cuándo se entra |
| --- | --- | --- |
| `/` | Inicio (`pages/home/`): logo, nombre, lema, «Abrir carpeta» y la lista de atajos | Sin proyectos |
| `/workspace` | Espacio de trabajo (`pages/workspace/`) | Con algún proyecto |

Los guards (`logic/project-guards.ts`) llevan a la que toca, y cada pantalla salta a la otra al añadir el
primer proyecto o quitar el último. Cualquier otra ruta va a `/`.

## Abrir carpeta

En el inicio es el botón «Abrir carpeta»; en el panel de proyectos, el icono «Añadir carpeta».

- Usa el selector del sistema (`tauri-plugin-dialog`, solo con el permiso `dialog:allow-open`).
- Si la carpeta no está en un repositorio de git, pregunta si se abre igualmente («Abrir» o «Cancelar»).
  Solo al añadirla. Una subcarpeta de un repo cuenta como repo: basta que ella o una superior tenga `.git`, y
  no hace falta tener `git` instalado.
- Una carpeta que ya está en la lista no se repite: pasa a ser la activa.
- La carpeta añadida queda como proyecto activo.

## Espacio de trabajo

Tres bloques, sin barra de arriba. Cada lateral tiene dentro su botón para esconderlo; el de proyectos, junto a
«Buscar», y el de archivos, junto a su título. Escondido, deja una franja con el botón para volver a
mostrarlo (la de proyectos, también con [Ajustes](../settings/index.md)).

| Izquierda | Centro | Derecha |
| --- | --- | --- |
| El panel de proyectos | El [editor](../editor/index.md), o la lista de atajos sin pestañas | [Árbol de archivos](../files/index.md) |

- Los laterales empiezan al 22 % y van del 12 % al 40 %, sin bajar de 176 px.
- Se ajustan arrastrando el borde o, con el foco en él, con las flechas e `Inicio` / `Fin`. El ancho se
  guarda al soltar; si no se puede, vuelve al anterior y se avisa.
- Qué laterales están escondidos se recuerda (`hiddenPanels`); el centro ocupa su sitio.
- Con los dos al 40 % en una ventana de 900 px, al centro le quedan unos 150 px.

## Panel de proyectos

De arriba abajo: «Buscar», el título «Proyectos» con [Ajustes](../settings/index.md), «Añadir carpeta» y «+», y la lista.

- «Buscar» filtra por el nombre, sin distinguir mayúsculas. No se guarda.
- «+» (nuevo worktree) abre una ventana todavía vacía: dice que no está disponible.
- Cada proyecto es un nombre (el de su carpeta) con un icono, igual para todos, y debajo una tarjeta.
  La ruta completa sale al pasar el ratón.
- La tarjeta lleva la rama (`dev/dani`, `develop`…) y una casita, que marca la carpeta original del
  repositorio. Sin rama activa, los 7 primeros caracteres del commit; fuera de un repositorio, el nombre de
  la carpeta y sin casita. La rama la lee Rust de `.git/HEAD` (`git_branch`, en `folders.rs`), también en
  worktrees, sin necesitar `git`. Hoy la casita sale también si la carpeta abierta es un worktree.
- Pulsar la tarjeta activa el proyecto y el árbol lo enseña. El activo lleva fondo y `aria-current`.
- El orden se cambia arrastrando un proyecto por su nombre, o con el foco en él y `Alt + ↑` / `Alt + ↓`.
  Con algo escrito en «Buscar» no se puede.
- Pulsar el nombre pliega o despliega la tarjeta, y se recuerda. Plegado y activo, el fondo va en el nombre.
- La ✕ (al pasar el ratón o con el foco) lo quita de la lista. No toca el disco. Si era el activo, pasa al
  siguiente, o al anterior si era el último.
- Solo pregunta si tiene [textos sin guardar](../editor/index.md#textos-sin-guardar): «Cancelar» o «Quitar y
  descartar».
- Si la carpeta ya no existe, sale en gris con «No se encuentra», sin fondo de selección (por contraste). La persona decide si la quita. Una carpeta sin permiso no cuenta como perdida.
- Se vuelve a leer al volver a la ventana.
- Un proyecto que no se encuentra conserva sus pestañas y sus textos sin guardar hasta que se quita.

## Datos

Van en `data.json` (ver [Datos](../../overview.md#datos)). La lógica está en `data/projects/` y los cambios
pasan por `DataStore`.

| Campo | Qué es |
| --- | --- |
| `projects` | Los proyectos, en el orden que elija la persona |
| `projects[].path` | La carpeta. Normalizada, identifica al proyecto |
| `projects[].collapsed` | Si la tarjeta de la rama está plegada |
| `projects[].tabs` | Los archivos con pestaña, en orden |
| `projects[].activeTab` | El archivo de la pestaña activa, o `null` sin pestañas |
| `activeProject` | La ruta del proyecto activo, o `null` sin proyectos |
| `hiddenPanels` | Los laterales escondidos: `projects`, `files` |
| `panelWidths` | `projects` y `files`: el ancho en % de cada lateral |

- Las rutas se comparan normalizadas; las de Windows, sin distinguir mayúsculas.
- Al cargar se descarta lo que no vale, sin apartar el archivo: anchos fuera de rango, proyectos mal
  formados o repetidos, y pestañas fuera de su proyecto. Si la pestaña activa no vale, se
  toma la primera.
- Al reabrir la app vuelven el proyecto activo, las pestañas y los anchos ([al cerrar y reabrir](../editor/index.md#al-cerrar-y-reabrir)).
- Si al cargar se descarta un proyecto o una pestaña y hay textos huérfanos, se deja una copia del archivo
  ([textos huérfanos](../editor/index.md#textos-huérfanos)).

## Decisiones

- **2026-12-24** · Un proyecto es una sola carpeta. No un grupo de carpetas de varios sitios.
  *Por qué:* agrupar pide más pantallas y ajustes.
- **2026-12-24** · Cada proyecto tiene sus propias pestañas. No una barra común.
  *Por qué:* cada proyecto tendrá sus agentes, y mezclarlos llena la barra.
- **2026-12-24** · El panel lista proyectos, sin sus subcarpetas.
  *Por qué:* las carpetas ya están en el árbol, y verlas en los dos lados confunde.

## Pendiente

- Color e icono de cada proyecto, elegidos en sus ajustes.
- Los worktrees: hoy solo existe la ventana vacía.
- El estado del agente de cada proyecto, cuando haya terminales.
