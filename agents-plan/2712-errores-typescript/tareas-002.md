---
description: Servidor de lenguaje para los archivos abiertos, con los errores subrayados mientras se escribe y su texto al pasar el ratón.
---

# Fase 2 · Errores en el editor

Deja los errores subrayados en el editor mientras se escribe, con su texto al pasar el ratón, y la lista, el árbol y las
pestañas diciendo lo mismo.

- [✅] **Probar los dos servidores antes de nada.** Con un guion suelto fuera del repositorio, que abre un archivo con un
  error, lo cambia y lee la respuesta.
  - TypeScript 6 o anterior: `typescript-language-server --stdio`, con `tsserver.path` apuntando al del proyecto y
    `disableAutomaticTypingAcquisition`.
  - TypeScript 7: `tsc --lsp --stdio` del propio proyecto. Buscar cómo se le impide descargar tipos: su código puede
    llamar a `npm`.
  - Anotar en qué se diferencian: si mandan los errores solos (`publishDiagnostics`) o hay que pedirlos
    (`textDocument/diagnostic`), cómo se enteran de cambios en el disco, cuánto tardan y cuánta memoria usan.
  - Hecho si los dos dan el error y lo quitan al corregirlo. **Si uno no puede, parar y contárselo a la persona.**
- [✅] **Incluir `typescript-language-server` en Nitu.** Versión exacta, como recurso de Tauri, con su licencia.
  - Se encuentra igual en Nitu Dev, en la app compilada y en la que copia `npm run install:local`: revisar
    `scripts/install-local.mjs`, que hoy copia el ejecutable. No se busca en el PATH.
- [✅] **Rust: gestor del servidor.** Módulo nuevo que arranca un servidor, le pasa mensajes y devuelve los suyos por un
  `Channel`. Rust no interpreta el contenido: solo separa mensajes (`Content-Length`, en bytes).
  - Rust decide qué se ejecuta a partir del proyecto; la interfaz no manda órdenes ni rutas de ejecutables. No arranca sin
    el permiso de la fase 1.
  - Hilos para leer y escribir, sin `tokio`. La salida de errores se vacía siempre, para que no se bloquee.
  - Se cierra con `shutdown` y `exit` y, si no responde, se mata con sus hijos (`tsserver` es uno). También al salir de la
    app y al recargar la página. En Windows, sin consola.
  - Hecho con tests: mensajes partidos y juntos, tildes y emojis, un servidor que muere y uno que no responde al cierre.
- [✅] **Cliente en la interfaz.** Lógica en `src/app/features/errors/logic/` y llamadas en `src/app/data/files/`, sin
  librería.
  - `initialize`, abrir, cambiar, guardar y cerrar documentos, y los errores por las dos vías. Contesta a lo que el
    servidor pregunte, aunque sea con «no admitido», para que no se quede esperando.
  - Se abren en el servidor los archivos TypeScript y JavaScript del proyecto activo que el editor ya ha cargado, con lo
    que haya sin guardar. Un `.md` o un `.html` nunca arranca el servidor.
  - Los cambios se mandan agrupados tras una pausa corta al teclear, con número de versión. Se descartan los errores de
    una versión vieja.
  - Mover o renombrar cierra el documento y abre el nuevo. Lo que cambia en el disco se avisa al servidor cuando no lo ve
    él solo, con los cambios que ya detecta la fase 1.
  - Un servidor por instalación de TypeScript del proyecto activo, arrancado al abrir el primer archivo que lo necesita.
    Al cambiar de proyecto, al apagar el permiso o al cerrar el último archivo, se cierra.
  - Si se cae, se reintenta una vez; si vuelve a caer, se dice en la lista y siguen valiendo los errores de `tsc`.
  - Funciones puras con test: ruta a `file://` y al revés (Linux y Windows, con espacios, tildes y `#`) y posiciones, que
    en LSP empiezan en 0.
- [✅] **Subrayado y cuadro en el editor.** `@codemirror/lint` como dependencia directa, 6.9.8 exacta.
  - Solo errores (gravedad 1 del LSP): nada de sugerencias ni avisos.
  - Subrayado rojo bajo el código. Al pasar el ratón, un cuadro con el mensaje y su código. `F8` va al siguiente error, y
    el cuadro también se ve con el teclado.
  - Se aplican al documento aunque su pestaña no se vea, como hace `reconfigure`. No entran en el deshacer, no marcan el
    archivo como sin guardar y se mueven con el texto mientras llega la respuesta.
  - Un error al final de una línea o en una línea vacía también se ve. Sin subrayados en el diff ni en la vista previa de
    las búsquedas.
  - Estilos en `src/styles/s02_vendor/_code-editor.scss`, con tokens y en los dos temas. Textos en español.
- [✅] **Todo dice lo mismo.** En un archivo abierto, los errores del servidor sustituyen a los de `tsc` en la lista, el árbol,
  la pestaña y los números.
  - Al cerrar el archivo vuelven los de `tsc`. Si se había guardado y `tsc` aún no ha acabado, se mantienen los del
    servidor hasta entonces, para que no reaparezca un error ya arreglado.
  - Hasta la primera respuesta del servidor valen los de `tsc`.
  - Hecho con tests de la función que los une.
- [✅] **Comprobar que todo funciona.** Las mismas órdenes que en la fase 1. Y una prueba en Nitu Dev, con tope de memoria y
  avisando antes, con un proyecto de TypeScript 6 y otro de TypeScript 7: escribir un error y verlo subrayado, leerlo con
  el ratón, corregirlo; que un agente cambie un tipo en otro archivo y el error aparezca en el abierto; renombrar; cambiar
  de proyecto; y que no quede ningún servidor en marcha al cambiar ni al salir. Escribir en un archivo grande tiene que ir
  tan fluido como antes. Anotar la memoria para la wiki. Comprobar también que la app compilada encuentra el servidor, sin
  pisar la Nitu de diario.
