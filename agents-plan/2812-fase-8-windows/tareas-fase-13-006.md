---
description: El instalador y la Nitu de diario en Windows, una actualización de prueba en local, atajos reservados, la guía y la lista de pruebas de la persona.
---

# Fase 6 · Instalador, actualizaciones y repaso

Deja la Nitu de diario instalada en Windows, las actualizaciones probadas en local, la guía completa y una lista corta de lo que solo puede probar la persona. Antes de empezar se leen `wiki/general/apps-y-plataformas.md`, `wiki/rust/actualizaciones.md` y `wiki/features/settings/actualizaciones.md`.

- [ ] **El instalador.** Crear el `-setup.exe` con `tauri.daily.conf.json` y `tauri.release.conf.json`, sin la clave de firma de la persona (`createUpdaterArtifacts` en `false` para esta prueba). Comprobar que instala sin administrador, sale en el menú Inicio con su icono, abre Nitu, incluye las licencias de los diccionarios y se desinstala. Escribir en la wiki en qué carpeta instala.

- [ ] **`npm run install:local` en Windows.** `scripts/install-local.mjs` compila la de diario y la instala, sin permisos de administrador ni la clave de firma. En Linux no cambia nada.
  - **Nitu cerrada o sin instalar:** crea el instalador y lo ejecuta en silencio.
  - **Nitu abierta:** no cierra nada. Aparta el `nitu.exe` en uso cambiándole el nombre, pone el nuevo en su sitio y borra el viejo la próxima vez. El cambio se ve al reabrirla. Si falla a medias, devuelve el que había.
  - Lo decide mirando si está abierto el `nitu.exe` **de la carpeta instalada**, no cualquiera con ese nombre. Tiene que valer lanzado desde una terminal de la propia Nitu.
  - El `nitu.exe` nuevo sigue siendo el de una copia instalada con el instalador, para que las actualizaciones la reconozcan (`updates.rs:59-77`).
  - `npm` es `npm.cmd`: `spawnSync('npm', …)` no lo encuentra (`:19`).
  - Si la compilación falla, la instalada se queda como estaba.

- [ ] **La app instalada.** Abrirla desde el menú Inicio: conviven Nitu y Nitu Beta con datos separados; no aparece ninguna ventana negra (tampoco al buscar errores, ver cambios, usar `gh`, crear un worktree, con el demonio de Gradle ni al llegar un aviso de un agente); encuentra `claude`, `opencode`, `git`, `gh` y `node`, y la notificación sale a nombre de Nitu, con sonido. Arreglar lo que falle.

- [ ] **Actualización de prueba en local.** Como se hizo en Linux (`wiki/features/settings/pruebas.md`): dos instaladores de Nitu Beta con versiones distintas, firmados con una clave de prueba creada para esto, y un servidor local.
  - Buscar, descargar, «Reiniciar ahora», e instalar al cerrar Nitu. Una firma mala se rechaza. Con terminales y servidores abiertos: se cierran y no estorban al instalador, que no puede morir con el Job Object de Nitu.
  - Nada de esto queda en el repositorio: ni la clave, ni la dirección local, ni las versiones de prueba. Al acabar se desinstala la copia de prueba.
  - La prueba con versiones publicadas es de la fase 15.

- [ ] **Atajos reservados.** En Windows, no dejar elegir en «Atajos» las combinaciones que se queda el sistema: `Alt + F4`, `Alt + Espacio` y las que al probar no lleguen a Nitu (`shortcut-settings.ts:33-46`, hoy igual en los dos sistemas). Salen como reservadas, igual que `Ctrl + C`. En Linux no cambia nada. Comprobar también que `F5`, `Ctrl + R` y `F12` no recargan ni abren nada de WebView2 en la app instalada, y que `Ctrl + Alt + tecla` y `AltGr` no se confunden. Con tests.

- [ ] **`raw/so/windows.md`.** Ponerla al nivel de `raw/so/linux.md`: GitHub CLI con su permiso `project`, Java 25 (opcional), OpenCode, qué necesita cada lenguaje, los comandos ya probados (quitar los avisos de que no lo están), la Nitu de diario (instalar, actualizar y quitar), dónde están los datos y la caché, y los límites conocidos: carpetas de red y WSL, y los que hayan salido en las fases anteriores.

- [ ] **Lista de pruebas de la persona.** Escribir `agents-plan/2812-fase-8-windows/tareas-fase-13/pruebas.md`, con cabecera `description`: una lista corta, en lenguaje claro, con qué hacer y qué debe pasar. Solo lo que el agente no ha podido comprobar en las fases 1 a 6: que se vea bien en claro y en oscuro, sonidos y notificaciones, bandeja, pegar una imagen en Claude, teclas, tildes y `AltGr` con un teclado real, emojis, y crear, empezar (también en un worktree) y terminar una issue de verdad. Al final, los límites que quedan y lo que falta por comprobar en Linux.

- [ ] **Comprobar todo.** Lo de «Comprobar» del [plan](tareas-fase-13.md#tareas) pasa en Windows, `npm run install:local` termina bien dos veces seguidas (la segunda con Nitu abierta, sin que se cierre) y ninguna página de la wiki dice que algo está sin probar o sin hacer en Windows si ya lo está. La fase 13 queda **sin marcar** en `raw/roadmap.md`: la revisa la persona.
