---
description: "Datos guardados de los proyectos."
---

# Datos

Van en `data.json` (ver [Datos](../../general/datos.md#datos)). La lógica está en `data/projects/` y los cambios
pasan por `ProjectsStore`.

| Campo | Qué es |
| --- | --- |
| `projects` | Los proyectos, en el orden que elija la persona, y los [worktrees](#worktrees) abiertos |
| `closePinnedUnasked` | `true` tras marcar «Dejar de preguntar» al cerrar una [pestaña fijada](../editor/ordenar-y-fijar.md#fijar), o `false` si se vuelve a activar la pregunta en Ajustes. Sin elegir, no está |
| `removeProjectUnasked` | `true` tras marcar «Dejar de preguntar» al quitar un proyecto, o `false` si se vuelve a activar la pregunta en Ajustes. Sin elegir, no está |
| `openWithoutGitUnasked` | `true` tras marcar «Dejar de preguntar» al [abrir una carpeta sin Git](pantallas.md#carpeta-sin-git), o `false` si se vuelve a activar la pregunta en Ajustes. Sin elegir, no está |
| `projects[].path` | La carpeta. Normalizada, identifica al proyecto |
| `projects[].worktreeOf` | Solo en un worktree: la ruta del proyecto original |
| `projects[].name` | El nombre que se enseña en Nitu: en la lista, en los avisos y en los comandos rápidos. Hasta 60 caracteres. Vacío o igual al de la carpeta, no está |
| `projects[].collapsed` | Si sus tarjetas están plegadas |
| `projects[].color` | La clave del [color](panel.md#color-e-icono): `red`, `orange`, `amber`, `lime`, `green`, `cyan`, `blue`, `violet`, `magenta`, `pink` o `gray`. Sin color, no está |
| `projects[].icon` | La clave del icono, el nombre del de `shared/icon`. Con el de carpeta, no está |
| `projects[].checkErrors` | Si se buscan sus [errores](../errors/lenguajes.md#permiso): `true` o `false`. Sin elegir, no está ([qué cuenta entonces](../errors/lenguajes.md#permiso)) |
| `projects[].issueBoard` | Su [tablero de issues](../issues/consultas.md#datos). Sin elegir, no está |
| `projects[].tabs` | Las pestañas, en orden: la ruta de un archivo, una [terminal, con o sin agente](../terminals/abrir.md#datos), o la de [diff](../changes/diff.md#diff), `{ "kind": "diff", "path" }`, con `previousPath` si es un renombrado |
| `projects[].activeTab` | La clave de la pestaña activa de la zona activa, o `null` sin pestañas: la ruta de un archivo, el `id` de una terminal o `diff` (`data/projects/workspace/tab-kinds.ts`). Las `zones` usan las mismas |
| `projects[].zones` | Solo con dos o más [zonas](espacio-de-trabajo.md#zonas): un árbol de divisiones `{ direction, size, first, second }` cuyas hojas son `{ id, tabs, active }` |
| `projects[].recentAgents` | Los `id` de las pestañas de agente, de la usada más recientemente a la que menos ([enviar al agente](../terminals/enviar.md#enviar-al-agente)) |
| `activeProject` | La ruta del proyecto activo, o `null` sin proyectos |
| `hiddenPanels` | Los laterales escondidos: `projects`, `files` |
| `panelWidths` | `projects` y `files`: el ancho en % de cada lateral |

- Las rutas se comparan normalizadas; las de Windows, sin distinguir mayúsculas.
- Al [mover o renombrar](../files/mover.md#lo-que-sigue-a-la-ruta-nueva) pasan a la ruta nueva, de una vez, las de
  `tabs` (también la de diff), `activeTab`, `zones` y `expanded` de ese proyecto, y las de `codeFiles` y `newFiles`.
- Un color, un icono o un `checkErrors` desconocido, o un `issueBoard` que no vale, se descarta sin perder el proyecto.
- Al cargar se descarta lo que no vale, sin apartar el archivo: anchos fuera de rango, proyectos mal
  formados o repetidos, archivos o diffs fuera de su proyecto, un segundo diff y terminales mal formadas. Si la pestaña activa no vale, se
  toma la primera.
- En las zonas, lo que no cuadra (pestaña repetida o en ninguna, tamaños fuera de rango, más de cuatro) se
  arregla sin perder pestañas.
- Al reabrir la app vuelven el proyecto activo, las pestañas y los anchos ([al cerrar y reabrir](../editor/guardado.md#al-cerrar-y-reabrir)).
- Si al cargar se descarta un proyecto o una pestaña y hay textos huérfanos, se deja una copia del archivo
  ([textos huérfanos](../editor/guardado.md#textos-huérfanos)).

## Worktrees

Un worktree abierto es un proyecto más de `projects`, con `worktreeOf`: todo lo que va por la ruta del proyecto
(pestañas, terminales, borradores, errores) vale igual. Uno que no se ha abierto tiene
[tarjeta](panel.md#tarjetas), pero no está en los datos. La lógica está en
[`data/projects/worktrees/`](../../data/projects/worktrees.md).

| De cada worktree | Del proyecto original, para todas sus tarjetas |
| --- | --- |
| `tabs`, `activeTab`, `zones`, `expanded` y `recentAgents` | `name`, `color`, `icon`, `collapsed`, `checkErrors`, `issueBoard` y los [comandos rápidos](../terminals/abrir.md#comandos-rápidos) |

- Lo compartido se lee y se cambia siempre en el original, que da `originalProject`. También lo mira así el
  [permiso de errores](../errors/lenguajes.md#permiso) en Rust.
- Un proyecto suelto que es worktree de otro de la lista se une a él: conserva sus pestañas, pierde su nombre, color,
  icono, `collapsed`, `checkErrors` e `issueBoard`, y sus comandos rápidos pasan al original sin duplicarse. Mientras
  el original no esté en la lista, sigue suelto.
- Al cargar, un `worktreeOf` cuyo original no está en la lista se descarta y el proyecto queda suelto.
