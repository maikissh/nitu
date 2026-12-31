---
description: Instalar la Nitu de diario en Windows, completar su guía y dejar la lista de pruebas de la persona.
---

# Fase 5 · Nitu de diario, guía y repaso

Deja la Nitu de diario instalada en Windows, la guía completa y una lista corta de lo que solo puede probar la persona.

- [ ] **`npm run install:local` en Windows.** `scripts/install-local.mjs` hace lo mismo que en Linux: compila con `src-tauri/tauri.daily.conf.json`, copia `nitu.exe` a `%LOCALAPPDATA%\Programs\Nitu\` y crea el acceso «Nitu» en el menú Inicio de la persona, con su icono. Sin permisos de administrador.
  - En Windows `npm` es `npm.cmd`: `spawnSync('npm', …)` no lo encuentra.
  - Si Nitu está abierta no se puede sobrescribir: renombrar el `.exe` viejo, copiar el nuevo y borrar el viejo la próxima vez. El cambio se ve al volver a abrirla.
  - El acceso lleva el identificador de la app (`io.github.maikissh.nitu`), que Windows usa para las notificaciones. Se puede crear con PowerShell o desde la propia app; sin dependencias.
  - Si la compilación falla, la instalada se queda como estaba. En Linux no cambia nada.

- [ ] **La app instalada.** Abrirla desde el menú Inicio: conviven Nitu y Nitu Dev con datos separados, no aparece ninguna ventana negra de consola (tampoco al buscar errores, ver cambios o usar `gh`), encuentra `claude`, `git`, `gh` y `node`, y la notificación sale a nombre de Nitu. Arreglar lo que falle.

- [ ] **`raw/so/windows.md`.** Ponerla al nivel de `raw/so/linux.md`: GitHub CLI con su permiso `project`, Java 25 (opcional), OpenCode, qué necesita cada lenguaje, los comandos ya probados (quitar el aviso de la línea 100), la Nitu de diario (instalar, actualizar y quitar), dónde están los datos y la caché, y los límites conocidos. Quitar que la app está por adaptar.

- [ ] **Lista de pruebas de la persona.** Escribir `agents-plan/2812-fase-8-windows/tareas/pruebas.md`, con cabecera `description`: una lista corta, en lenguaje claro, con qué hacer y qué debe pasar. Solo lo que el agente no ha podido comprobar en las partes 1 a 5: que se vea bien en claro y en oscuro, sonidos y notificaciones, pegar una imagen en Claude, teclas y tildes, emojis, y crear, empezar y terminar una issue de verdad. Al final, los límites que quedan y lo que falta por comprobar en Linux.

- [ ] **Comprobar todo.** Lo de «Comprobar» del [plan](tareas.md#tareas) pasa en Windows, `npm run install:local` termina bien dos veces seguidas (la segunda con Nitu abierta) y ninguna página de la wiki dice que algo está sin probar o sin hacer en Windows si ya lo está. La fase 8 queda **sin marcar** en `raw/roadmap.md`: la revisa la persona.
