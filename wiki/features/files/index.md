---
description: "Archivos: árbol del proyecto activo, lo que git ignora, teclado y actualización."
---

# Archivos

El bloque derecho del [espacio de trabajo](../projects/index.md#espacio-de-trabajo): el árbol del proyecto
activo, o de su subcarpeta elegida. Código en `src/app/features/files/components/file-tree/` y, en Rust,
`src-tauri/src/folders.rs` y `repository.rs`. No tiene ruta propia.

## Qué hace

- Solo ver y abrir. Pulsar un archivo lo abre en su [pestaña](../editor/index.md#pestañas), o va a ella.
- Para encontrar un archivo por su nombre o un texto están las [búsquedas](../search/index.md).
- Queda marcado el archivo de la pestaña activa, si su carpeta está desplegada.
- Primero las carpetas y luego los archivos, por orden alfabético (los números, por su valor).
- Cada carpeta se lee al desplegarla. Mientras, «Cargando…»; si no tiene nada, «Carpeta vacía»; si falla,
  el error sale en su sitio.
- Los enlaces simbólicos se muestran, y uno a una carpeta solo se sigue al desplegarlo.
- Se actualiza al volver a la ventana, conservando lo desplegado, lo elegido y la posición. No vigila el
  disco. La respuesta de una carpeta que ya no se mira se descarta.
- Lo desplegado solo está en memoria: al reabrir la app se pierde.

## Lo que git ignora

Sale todo menos `.git`. Lo ignorado va en gris y los lectores de pantalla oyen «ignorado por git».

- Se calcula con la biblioteca `ignore`: los `.gitignore` desde la raíz del repo hasta la carpeta,
  `info/exclude` y el ignorado global de git.
- Dentro de una carpeta ignorada, todo está ignorado.
- Fuera de un repositorio no se marca nada.
- No lee el índice de git: un archivo versionado que coincida con una regla sale en gris.
- No lee el `core.excludesFile` de la configuración del repo.

## Teclado

Es un árbol accesible (`role="tree"` con `aria-activedescendant`).

| Tecla | Qué hace |
| --- | --- |
| `↑` `↓` `Inicio` `Fin` | Moverse |
| `→` | Desplegar; si ya lo está, ir a lo primero de dentro |
| `←` | Plegar; si no, ir a la carpeta que lo contiene |
| `Intro` o espacio | Abrir el archivo, o desplegar y plegar la carpeta |

## Carpetas grandes

El árbol es propio y virtualizado: solo pinta las filas visibles, unas pocas de margen y la del cursor.

## Decisiones

- **2026-12-24** · El árbol enseña todo menos `.git`; lo ignorado va en gris.
  *Por qué:* hay que poder abrir archivos como `.env`.
- **2026-12-24** · El árbol no crea, renombra ni borra.
  *Por qué:* eso se hace en la terminal o con el agente.
