---
description: "Fase 3 del plan: catálogo de agentes, lanzar y retomar Claude y OpenCode, menú «+» con buscador e historial, y Ajustes de agentes."
---

# Fase 3 · Menú «+» y agentes

Se lanzan Claude y OpenCode desde el menú «+» y sus conversaciones se retoman. Desde aquí ya se puede trabajar con agentes dentro de Nitu. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **3.1 Catálogo de agentes.** Una sola lista con los cinco de la [tabla](tareas.md#agentes): nombre, orden, icono y si está hecho. Añadir otro tiene que ser añadir una entrada y, si informa de su estado, cómo se lee.
  - Iconos de un trazo, como los demás. Comprobar que la licencia o las normas de marca de cada logo permiten usarlo; si no, uno genérico.
  - Rust busca el ejecutable en el `PATH` de la persona. Una app abierta desde el menú puede tener otro: se pide a su shell, con tiempo límite, y si falla se usa el de la app.
  - Se vuelve a mirar al abrir el menú, para que uno recién instalado aparezca sin reiniciar.
- [✅] **3.2 Claude.** Abrirlo en una pestaña con `--session-id` y `--settings`, y retomarlo con `--resume`, según el [contexto](tareas.md#agentes).
  - Servidor de hooks a partir de `claude.rs`, para varias terminales, que ignora lo de un lanzamiento anterior. El archivo de ajustes es privado y se borra al salir; los que deje un cierre brusco, al arrancar.
  - Se guarda si ya hay mensajes y el id de la conversación, también si cambia con `/clear` o `/resume`.
  - Sin mensajes todavía, al reabrir empieza una nueva.
  - Si se lanza Nitu desde un Claude, el nuevo no hereda las variables de aquella sesión.
  - Tests de la traducción y del servidor: sin clave, clave mala, lanzamiento antiguo y cuerpo demasiado grande.
- [✅] **3.3 OpenCode.** Primero, comprobar a mano en una terminal de Nitu lo que dice el [contexto](tareas.md#agentes): `--session` con un id propio, retomarla y qué manda por OSC 7501. Si no es así, parar y decírselo a la persona.
  - Id propio que empiece por `ses_` y no pase de 32 caracteres.
  - Lector de OSC 7501 común a los dos agentes: función pura que lee los pares en cualquier orden, ignora lo que no conoce y tiene límite de tamaño. Se contesta a la pregunta `?` solo en las pestañas de agentes.
  - Si se cambia de conversación dentro de OpenCode, se guarda la nueva cuando se pueda saber con certeza. Si no, se conserva la primera y se deja dicho en la wiki.
- [✅] **3.4 Una conversación, un solo proceso.** Abrir una que ya está en otra pestaña lleva a esa pestaña, aunque sea de otro proyecto. Retomar espera a que el proceso anterior haya terminado.
  - Al reabrir Nitu, el agente arranca al entrar en su pestaña. Si la conversación ya no existe, se ve el error del agente y queda la shell.
  - Al salir de un agente, la misma pestaña pasa a ser una shell en su carpeta, con lo que había en pantalla y sin restos de sus modos (ratón, pantalla alternativa). La conversación pasa al historial.
  - Cerrar la pestaña de un agente pregunta siempre.
- [✅] **3.5 Historial.** Las 20 últimas pestañas cerradas de cada proyecto: archivos y conversaciones con mensajes, con su agente, su título si se sabe y cuándo. Las terminales normales no entran.
  - Reabrir un elemento lo quita del historial. Un archivo que ya no existe no se ofrece. Quitar el proyecto borra su historial, no las conversaciones.
  - Funciones puras con test.
- [✅] **3.6 Menú «+».** Según [Menú «+»](tareas.md#menú-) y la [captura](tareas.md#el-menú--de-orca), junto a las pestañas y también sin ninguna.
  - El foco empieza en el buscador. Flechas, `Intro` y `Esc`; sirve entero sin ratón y al cerrarse el foco vuelve a donde estaba.
  - Al escribir, los resultados van por grupos (pestañas abiertas, historial, archivos y agentes) y sustituyen a los iconos y la lista. Los archivos, con `listProjectFiles` y `sortFilesByQuery`.
  - «Nuevo archivo» crea uno en la carpeta del proyecto con lo que ya usa el árbol (`create_entry`) y lo abre.
  - Los que no se pueden usar llevan su motivo también para lectores de pantalla.
  - Ampliar las piezas de `shared/` antes que crear otras.
- [✅] **3.7 Ajustes de agentes.** Apartado «Agentes» en Ajustes. Para los que funcionan: si está instalado, si sale en el menú y argumentos extra. Los demás no salen aquí: Ajustes solo enseña lo que hace algo.
  - El menú abre Ajustes en este apartado; el engranaje, en «Apariencia», como ahora.
  - Los argumentos se separan respetando comillas, sin pasar por una shell. Se rechazan, diciendo por qué, los que pone Nitu: `--settings`, `--session-id`, `--resume`, `--session` y sus formas cortas.
  - Se aplican al siguiente lanzamiento.
- [✅] **3.8 Comprobación.** Regla 6 y, según la 7 y la 8: abrir los dos agentes, un mensaje corto en cada uno, cerrar y reabrir Nitu, retomar, `/exit`, `/clear`, historial, y Nitu Dev abierta desde el menú de aplicaciones o con un `PATH` corto. Anotar qué memoria gasta cada agente.
