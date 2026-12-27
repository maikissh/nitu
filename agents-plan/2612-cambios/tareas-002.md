---
description: Pestaña de diff en una columna, de solo lectura y con lo que no cambia plegado, y envío de sus líneas al agente.
---

# Fase 2 · Diff y enviar al agente

Deja hecho el diff de cada archivo de la lista, en una pestaña que se reutiliza, y el envío de sus líneas al agente.

- [✅] **Rust: el diff de un archivo.** Un comando en `src-tauri/src/changes.rs` que recibe el proyecto, la ruta y la ruta
  anterior si es un renombrado, y devuelve el texto del diff de git contra el último commit (o el árbol vacío), con el
  archivo entero de contexto.
  - Usa el ayudante y las opciones de la fase 1, `--literal-pathspecs` y `-M`. git resuelve los finales de línea.
  - Un archivo sin seguimiento no sale en `git diff HEAD`: se compara con un archivo vacío (`--no-index`, que termina con
    código 1 si hay diferencias) o se devuelve su texto para contarlo entero como añadido.
  - Respuestas distintas para: diff, sin cambios, no es texto, demasiado grande (más de 10 MiB) y error de git.
  - La ruta tiene que estar dentro del proyecto.
  - Hecho si pasan los tests con un repositorio real de cada respuesta, y de modificado, nuevo, borrado, renombrado,
    sin salto de línea final, CRLF y conflicto de merge.
- [✅] **Leer el diff.** Función pura en `src/app/data/files/` que convierte el texto de git en líneas
  `{ tipo: igual | añadida | quitada, línea antes, línea ahora, texto }`, y otra que calcula los bloques de cambios y los
  tramos que se pliegan (3 líneas de contexto).
  - Hecho si los tests cubren varios bloques, archivo nuevo, borrado, vacío, una línea que empieza por `+`, `-` o `@@`, y
    `\ No newline at end of file`.
- [✅] **Pestaña de diff.** Un tipo nuevo `{ kind: 'diff', path }` en `Tab` (`models.ts`), con ruta anterior si la hay y una clave
  fija: una por proyecto.
  - Abrir otro diff cambia el archivo de la misma pestaña, en su zona, y la activa.
  - Revisar todos estos sitios: `isTerminalTab`, `tabKey`, `fileTabs`, `activeFile`, `hasTab` y `findTab` en `tabs.ts`;
    `keyOf` en `zones.ts` (mejor, dejar una sola función de clave); `moved-paths.ts`, para que siga a un archivo movido;
    `parseTab` en `stored-data.ts`; `data-store.ts`; `editor-tabs-labels.ts` y `editor-tabs.ts`; `zone-grid.ts` y su
    `.html`; `tab-closing.ts`, que cierra sin preguntar.
  - Se llama como el archivo, con el icono de cambios, para no confundirla con su pestaña de archivo. `Ctrl + S` ahí no
    hace nada.
  - Hecho si los tests cubren abrir, reutilizar, mover de zona, renombrar el archivo, cerrar, guardar y leer
    `data.json`, y si un `data.json` sin diffs se lee igual que antes.
- [✅] **Vista del diff.** Componente en `src/app/features/changes/components/`, con CodeMirror en solo lectura y un cursor que
  se mueve con el teclado. Las líneas quitadas y añadidas son texto del documento, para poder marcarlas.
  - Fondo rojo suave y `−` en las quitadas, verde suave y `+` en las añadidas, dos columnas de números (antes y ahora).
    El signo se ve siempre: no depende solo del color. Colores nuevos, por la receta de `recipes.md`, con contraste
    comprobado en los dos temas.
  - Tramos plegados en una fila «120 líneas sin cambios», que se despliega con un clic o con `Intro`.
  - Colores del código, tamaño de letra, tabulación y ajuste de línea, los del editor. Reutilizar `editor-languages.ts` y lo
    que valga de `editor-extensions.ts`, incluidos los arreglos de WebKitGTK del cursor y la selección.
  - Cabecera como la del editor, con la ruta, `+8 −2` y «Abrir archivo», que no sale si está borrado.
  - Mensajes: «Sin cambios desde el último commit», «No es texto: no se puede enseñar su diff», demasiado grande y error.
  - Mientras se ve, se vuelve a pedir con el reloj de cambios de la fase 1. Si es igual, no se toca nada; si cambia,
    conserva la posición, lo marcado que siga existiendo y lo desplegado. Una respuesta de otro archivo se descarta.
  - Las filas de la lista de la fase 1 abren ahora el diff, también las borradas. El foco se queda en la lista con el
    ratón y pasa al diff con `Intro`.
- [✅] **Enviar al agente.** `Ctrl + L` y clic derecho («Copiar» y «Enviar al agente») en el diff, con
  `AgentSending.send`.
  - Función pura junto a `formatAgentMessage`, que comparte con ella la limpieza de caracteres y el cierre del bloque.
    Formato: `src/app/login.ts:12-20 (diff)` y debajo un bloque `diff` con cada línea precedida de `+`, `-` o espacio.
  - Los números son los del archivo de ahora. Si solo hay líneas quitadas, los de antes, y lo dice:
    `src/app/login.ts (diff, líneas borradas 12-14)`.
  - Se envían líneas enteras. Lo plegado que quede dentro de lo marcado va como una línea `…`.
  - Sin nada marcado, el bloque de cambios del cursor; si el cursor no está en ninguno, el más cercano.
  - Hecho si los tests cubren solo añadidas, solo quitadas, mezcla, con plegado, sin selección y texto con comillas
    invertidas.
- [✅] **Comprobar que todo funciona.** Las mismas órdenes que en la fase 1. Y una prueba en Nitu Dev, con tope de memoria y
  avisando antes: recorrer la lista abriendo diffs en la misma pestaña; ver uno cambiar mientras se edita el archivo
  desde una terminal; enviar a Claude líneas añadidas, quitadas y un bloque sin marcar, sin que se mande el mensaje;
  dividir la pantalla con el diff al lado del agente; cerrar y reabrir; un archivo de miles de líneas; claro y oscuro.
