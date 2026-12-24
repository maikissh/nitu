---
description: "Proyectos: pantalla de inicio, abrir y quitar carpetas, espacio de trabajo con tres bloques y sus datos."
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

El botón está en el inicio y en el panel de proyectos.

- Usa el selector del sistema (`tauri-plugin-dialog`, solo con el permiso `dialog:allow-open`).
- Si la carpeta no está en un repositorio de git, pregunta si se abre igualmente («Abrir» o «Cancelar»).
  Solo al añadirla. Una subcarpeta de un repo cuenta como repo: basta que ella o una superior tenga `.git`, y
  no hace falta tener `git` instalado.
- Una carpeta que ya está en la lista no se repite: pasa a ser la activa.
- La carpeta añadida queda como proyecto activo.

## Espacio de trabajo

Una cabecera (logo, nombre y el botón de [Ajustes](../settings/index.md)) y tres bloques:

| Izquierda | Centro | Derecha |
| --- | --- | --- |
| Proyectos y «Abrir carpeta» | El [editor](../editor/index.md), o la lista de atajos sin pestañas | [Árbol de archivos](../files/index.md) |

- Los laterales empiezan al 22 % y van del 12 % al 40 %, sin bajar de 176 px.
- Se ajustan arrastrando el borde o, con el foco en él, con las flechas e `Inicio` / `Fin`. El ancho se
  guarda al soltar; si no se puede, vuelve al anterior y se avisa.
- Con los dos al 40 % en una ventana de 900 px, al centro le quedan unos 150 px.

## Panel de proyectos

- Cada proyecto se llama como su carpeta; la ruta completa sale al pasar el ratón.
- Se despliega para ver sus subcarpetas de primer nivel, sin las que git ignora ni `.git`.
- Pulsar el proyecto lo activa y el árbol lo enseña entero. Pulsar una subcarpeta activa el proyecto y
  centra ahí el árbol.
- Lo elegido lleva barra verde, fondo, letra seminegrita y `aria-current`.
- La ✕ (al pasar el ratón o con el foco) lo quita de la lista. No toca el disco. Si era el activo, pasa al
  siguiente, o al anterior si era el último.
- Solo pregunta si tiene [textos sin guardar](../editor/index.md#textos-sin-guardar): «Cancelar» o «Quitar y
  descartar».
- Si la carpeta ya no existe, sale en gris con «No se encuentra», sin fondo de selección (por contraste) y
  sin poder desplegarse. La persona decide si la quita. Una carpeta sin permiso no cuenta como perdida.
- Se vuelve a leer al volver a la ventana.
- Un proyecto que no se encuentra conserva sus pestañas y sus textos sin guardar hasta que se quita.

## Datos

Van en `data.json` (ver [Datos](../../overview.md#datos)). La lógica está en `data/projects/` y los cambios
pasan por `DataStore`.

| Campo | Qué es |
| --- | --- |
| `projects` | Los proyectos, en el orden en que se añadieron |
| `projects[].path` | La carpeta. Normalizada, identifica al proyecto |
| `projects[].expanded` | Si está desplegado en el panel |
| `projects[].folder` | La subcarpeta elegida, o `null` para el proyecto entero |
| `projects[].tabs` | Los archivos con pestaña, en orden |
| `projects[].activeTab` | El archivo de la pestaña activa, o `null` sin pestañas |
| `activeProject` | La ruta del proyecto activo, o `null` sin proyectos |
| `panelWidths` | `projects` y `files`: el ancho en % de cada lateral |

- Las rutas se comparan normalizadas; las de Windows, sin distinguir mayúsculas.
- Al cargar se descarta lo que no vale, sin apartar el archivo: anchos fuera de rango, proyectos mal
  formados o repetidos, y carpetas elegidas y pestañas fuera de su proyecto. Si la pestaña activa no vale, se
  toma la primera.
- Si la subcarpeta elegida ya no existe, se ve el proyecto entero, pero el dato no cambia.
- Al reabrir la app vuelven el proyecto activo, los desplegados, las subcarpetas elegidas, las pestañas y los
  anchos ([al cerrar y reabrir](../editor/index.md#al-cerrar-y-reabrir)).
- Si al cargar se descarta un proyecto o una pestaña y hay textos huérfanos, se deja una copia del archivo
  ([textos huérfanos](../editor/index.md#textos-huérfanos)).

## Decisiones

- **2026-12-24** · Un proyecto es una sola carpeta, con sus subcarpetas de primer nivel. No un grupo de
  carpetas de varios sitios.
  *Por qué:* agrupar pide más pantallas y ajustes.
- **2026-12-24** · Cada proyecto tiene sus propias pestañas. No una barra común.
  *Por qué:* cada proyecto tendrá sus agentes, y mezclarlos llena la barra.

## Pendiente

- El panel de proyectos pasará a no tener subcarpetas, con la rama en la que se trabaja y un buscador. Hoy
  sigue como se describe arriba.
