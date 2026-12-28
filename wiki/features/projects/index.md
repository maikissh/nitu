---
description: "Proyectos: pantalla de inicio, abrir, buscar y quitar proyectos, su rama, su color e icono, espacio de trabajo con tres bloques, zonas y sus datos."
---

# Proyectos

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

## Espacio de trabajo

Tres bloques, sin barra de arriba, poco separados entre sí. Los dos laterales empiezan igual: un campo de búsqueda
con el botón de esconder y, debajo, su título. Cada lateral tiene dentro su botón para esconderlo; el de proyectos, junto a
«Buscar», y el de archivos, junto a su título (con «Cambios», «Errores», «Issues» y «Actualizar»; si no caben, los
iconos bajan debajo del título). Escondido, deja una franja con el botón para volver a
mostrarlo (la de proyectos, también con [Ajustes](../settings/index.md)).

| Izquierda | Centro | Derecha |
| --- | --- | --- |
| El panel de proyectos | De una a cuatro [zonas](#zonas): en cada una, su barra de pestañas y, debajo, el [editor](../editor/index.md), un [diff](../changes/index.md#diff), una [terminal o un agente](../terminals/index.md) o, sin pestañas, los [botones de una zona vacía](#zona-vacía) | [Árbol de archivos](../files/index.md), [lista de cambios](../changes/index.md), [de errores](../errors/index.md) o [de issues](../issues/index.md) |

- Los laterales empiezan al 22 % y van del 12 % al 40 %, sin bajar de 176 px.
- Se ajustan arrastrando el borde o, con el foco en él, con las flechas e `Inicio` / `Fin`. El ancho se
  guarda al soltar; si no se puede, vuelve al anterior y se avisa.
- Al esconderlo, cada lateral se desliza hacia su lado, y vuelve igual.
- Qué laterales están escondidos se recuerda (`hiddenPanels`); el centro ocupa su sitio.
- Con los dos al 40 % en una ventana de 900 px, al centro le quedan unos 150 px.

## Zonas

El centro se divide para ver a la vez agentes, terminales y archivos. Código: `data/projects/zones.ts` y
`components/zone-grid/`. Cada proyecto tiene las suyas.

- De una a cuatro, divididas a la derecha o abajo. Cada pestaña está en una sola zona y cada zona tiene su
  pestaña activa.
- La zona activa es la última en la que se hizo clic o se escribió, y con varias se distingue por el borde.
  En ella actúan los [atajos de pestañas](../editor/index.md#pestañas), el menú «+», el árbol y las búsquedas.
- Se divide arrastrando una pestaña cerca del borde derecho o inferior de una zona, o desde su menú.
- Los botones «Nueva terminal a la derecha» y «Nueva terminal debajo», junto al «+», dividen la zona y abren una
  shell en la nueva; en una zona sin pestañas la abren en ella. Con cuatro zonas están desactivados.
- Las pestañas se arrastran para ordenarlas o llevarlas a otra zona, también soltándolas sobre su contenido;
  se ve dónde van a caer y `Esc` lo cancela.
- El menú de una pestaña (clic derecho, `Shift + F10` o la tecla de menú) tiene «Mover a la zona siguiente»,
  «Dividir a la derecha» y «Dividir abajo», que se llevan la pestaña. Si es la única de su zona, al dividir se
  queda y la zona nueva empieza con una shell.
- Una zona sin pestañas se cierra, salvo que sea la única, y la vecina ocupa su sitio.
- El borde entre dos zonas se arrastra o se mueve con las flechas. Cada división va del 20 % al 80 %.
- Mover o dividir no reinicia ninguna terminal.

## Panel de proyectos

De arriba abajo: «Buscar», el título «Proyectos» con [Ajustes](../settings/index.md), «Añadir carpeta» y «+», y la lista.

- El clic derecho en un proyecto (o la tecla de menú) tiene «Ajustes del proyecto», que abre
  [sus ajustes](../settings/index.md#proyectos), y «Eliminar», que hace lo mismo que la ✕.
- «Buscar» filtra por el nombre, sin distinguir mayúsculas. No se guarda.
- «+» (nuevo worktree) abre una ventana todavía vacía: dice que no está disponible. Se cierra con la X o `Esc`.
- Cada proyecto es un nombre (el de su carpeta, o el que se elija) con [su icono y su color](#color-e-icono), y debajo una tarjeta.
  La ruta completa sale al pasar el ratón.
- La tarjeta lleva la rama (`dev/dani`, `develop`…) y una casita, que marca la carpeta original del
  repositorio. Sin rama activa, los 7 primeros caracteres del commit; fuera de un repositorio, el nombre de
  la carpeta y sin casita. La rama la lee Rust de `.git/HEAD` (`git_branch`, en `folders.rs`), también en
  worktrees, sin necesitar `git`. Hoy la casita sale también si la carpeta abierta es un worktree.
- La tarjeta lleva el [estado de sus agentes](../terminals/index.md#estado-y-avisos); plegada, sale junto al
  nombre.
- Pulsar la tarjeta activa el proyecto y el árbol lo enseña. El activo lleva fondo y `aria-current`.
- `Ctrl + 1…9` (Windows, `Alt`) va al proyecto de esa posición en la lista, esté o no filtrada por «Buscar». También
  con el foco en una terminal, así que esas teclas no llegan al programa. Con un diálogo abierto no actúa.
- Con ese atajo el foco pasa a la pestaña activa del proyecto: terminal, diff o editor de código; no en Markdown con
  formato, imagen ni PDF. Probado en la app el cambio de proyecto con el foco en una terminal y en el editor, el
  paso del foco a una pestaña de archivo y a una de diff, y que `Alt + número` sigue en las pestañas.
- El orden se cambia arrastrando un proyecto por su nombre, o con el foco en él y `Alt + ↑` / `Alt + ↓`.
  Con algo escrito en «Buscar» no se puede.
- Pulsar el nombre pliega o despliega la tarjeta, y se recuerda. Plegado y activo, el fondo va en el nombre.
  La línea de la rama se anima (300 ms; sin animación con
  [«Reducir animaciones»](../settings/index.md#reducir-animaciones)). Plegada, no se llega a ella con `Tab`.
  Probado en la app.
- La ✕ (al pasar el ratón o con el foco) lo quita de la lista. No toca el disco. Si era el activo, pasa al
  siguiente, o al anterior si era el último.
- Antes pregunta, con «Cancelar» (con el foco) o «Quitar». Marcando «Dejar de preguntar» y quitándolo, no vuelve a
  preguntar (`removeProjectUnasked`). Se vuelve a activar en [Ajustes](../settings/index.md#proyectos).
- Con [textos sin guardar](../editor/index.md#textos-sin-guardar) pregunta siempre: «Cancelar» o «Quitar y
  descartar».
- Si la carpeta ya no existe, sale en gris con «No se encuentra», sin fondo de selección (por contraste). La persona decide si la quita. Una carpeta sin permiso no cuenta como perdida.
- Se vuelve a leer al volver a la ventana.
- Un proyecto que no se encuentra conserva sus pestañas y sus textos sin guardar hasta que se quita.

## Color e icono

Se eligen en [Ajustes](../settings/index.md#proyectos) y se ven en el icono del nombre, con la tarjeta plegada o
no. El color pinta solo el icono: ni fondo, ni borde, ni nombre. Sin elegir nada, el icono es el de carpeta, sin
color. La lógica está en `data/projects/project-appearance.ts`.

## Datos

Van en `data.json` (ver [Datos](../../overview.md#datos)). La lógica está en `data/projects/` y los cambios
pasan por `DataStore`.

| Campo | Qué es |
| --- | --- |
| `projects` | Los proyectos, en el orden que elija la persona |
| `removeProjectUnasked` | `true` tras marcar «Dejar de preguntar» al quitar un proyecto, o `false` si se vuelve a activar la pregunta en Ajustes. Sin elegir, no está |
| `projects[].path` | La carpeta. Normalizada, identifica al proyecto |
| `projects[].name` | El nombre que se enseña en Nitu: en la lista, en los avisos y en los comandos rápidos. Hasta 60 caracteres. Vacío o igual al de la carpeta, no está |
| `projects[].collapsed` | Si la tarjeta de la rama está plegada |
| `projects[].color` | La clave del [color](#color-e-icono): `green`, `blue`, `cyan`, `magenta`, `amber` u `orange`. Sin color, no está |
| `projects[].icon` | La clave del icono, el nombre del de `shared/icon`. Con el de carpeta, no está |
| `projects[].checkErrors` | Si se buscan sus [errores](../errors/index.md#permiso): `true` o `false`. Sin elegir, no está ([qué cuenta entonces](../errors/index.md#permiso)) |
| `projects[].issueBoard` | Su [tablero de issues](../issues/index.md#datos). Sin elegir, no está |
| `projects[].tabs` | Las pestañas, en orden: la ruta de un archivo, una [terminal, con o sin agente](../terminals/index.md#datos), o la de [diff](../changes/index.md#diff), `{ "kind": "diff", "path" }`, con `previousPath` si es un renombrado |
| `projects[].activeTab` | La clave de la pestaña activa de la zona activa, o `null` sin pestañas: la ruta de un archivo, el `id` de una terminal o `diff` (`data/projects/tab-kinds.ts`). Las `zones` usan las mismas |
| `projects[].zones` | Solo con dos o más [zonas](#zonas): un árbol de divisiones `{ direction, size, first, second }` cuyas hojas son `{ id, tabs, active }` |
| `projects[].recentAgents` | Los `id` de las pestañas de agente, de la usada más recientemente a la que menos ([enviar al agente](../terminals/index.md#enviar-al-agente)) |
| `activeProject` | La ruta del proyecto activo, o `null` sin proyectos |
| `hiddenPanels` | Los laterales escondidos: `projects`, `files` |
| `panelWidths` | `projects` y `files`: el ancho en % de cada lateral |

- Las rutas se comparan normalizadas; las de Windows, sin distinguir mayúsculas.
- Al [mover o renombrar](../files/index.md#lo-que-sigue-a-la-ruta-nueva) pasan a la ruta nueva, de una vez, las de
  `tabs` (también la de diff), `activeTab`, `zones` y `expanded` de ese proyecto, y las de `formattedFiles` y `newFiles`.
- Un color, un icono o un `checkErrors` desconocido, o un `issueBoard` que no vale, se descarta sin perder el proyecto.
- Al cargar se descarta lo que no vale, sin apartar el archivo: anchos fuera de rango, proyectos mal
  formados o repetidos, archivos o diffs fuera de su proyecto, un segundo diff y terminales mal formadas. Si la pestaña activa no vale, se
  toma la primera.
- En las zonas, lo que no cuadra (pestaña repetida o en ninguna, tamaños fuera de rango, más de cuatro) se
  arregla sin perder pestañas.
- Al reabrir la app vuelven el proyecto activo, las pestañas y los anchos ([al cerrar y reabrir](../editor/index.md#al-cerrar-y-reabrir)).
- Si al cargar se descarta un proyecto o una pestaña y hay textos huérfanos, se deja una copia del archivo
  ([textos huérfanos](../editor/index.md#textos-huérfanos)).

## Decisiones

- **2026-12-27** · `Ctrl + número` cambia de proyecto y `Alt + número` de pestaña (en Windows, al revés).
  *Por qué:* lo pidió la persona.
- **2026-12-24** · Un proyecto es una sola carpeta. No un grupo de carpetas de varios sitios.
  *Por qué:* agrupar pide más pantallas y ajustes.
- **2026-12-24** · Cada proyecto tiene sus propias pestañas. No una barra común.
  *Por qué:* cada proyecto tendrá sus agentes, y mezclarlos llena la barra.
- **2026-12-24** · El panel lista proyectos, sin sus subcarpetas.
  *Por qué:* las carpetas ya están en el árbol, y verlas en los dos lados confunde.
- **2026-12-26** · Se divide el centro en hasta cuatro zonas con sus pestañas, no una terminal por dentro.
  *Por qué:* así se ve un archivo junto al agente; con más zonas quedan demasiado pequeñas.
- **2026-12-26** · El color de un proyecto pinta solo su icono, y no hay rojo.
  *Por qué:* la app va en blanco y negro, y el rojo se reserva para errores y borrados.

## Pendiente

- Los worktrees: hoy solo existe la ventana vacía.
