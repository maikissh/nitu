---
description: "Fase 1 del plan: Nitu de diario instalada fuera del repositorio, Nitu Dev con datos aparte y una sola instancia de cada una."
---

# Fase 1 · Las dos apps

La persona usa Nitu a diario mientras se prueba Nitu Dev, sin que una toque los datos ni el ejecutable de la otra. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **1.1 Dos identidades.** Separar Nitu y Nitu Dev por configuración de Tauri.
  - `src-tauri/tauri.conf.json` pasa a ser Nitu Dev: identificador `io.github.ilymaiki.nitu.dev`, nombre y título «Nitu Dev». Así, olvidarse de una opción nunca toca los datos de diario.
  - Una configuración aparte, que se añade con `--config`, pone el identificador `io.github.ilymaiki.nitu` y el nombre «Nitu».
  - En «Acerca de» y en la barra de la ventana se distingue cuál es.
  - Revisar el nombre con el que el escritorio reconoce cada ventana (`StartupWMClass` y su equivalente en Wayland) para que no se agrupen juntas.
  - Hecho cuando cada una usa su carpeta de datos, también la de la vista web, y la de `io.github.ilymaiki.nitu` no cambia al usar Nitu Dev.
- [✅] **1.2 Una sola instancia.** Con `tauri-plugin-single-instance` 2.5.5, registrado el primero. Abrir otra vez la misma app trae su ventana al frente, también minimizada, y no abre otra.
  - Hecho cuando Nitu y Nitu Dev conviven y ninguna se abre dos veces.
- [✅] **1.3 Instalar la de diario.** `npm run install:local`, con un script en `scripts/` que:
  - compila con la configuración de diario y copia el ejecutable a `~/.local/share/nitu-app/`, primero con otro nombre y luego renombrándolo, para poder hacerlo con Nitu abierta;
  - instala el icono y escribe `~/.local/share/applications/nitu.desktop`. Ya existe uno, oculto y apuntando a `target/`: se sustituye por uno visible;
  - si falla la compilación, deja la instalada como estaba;
  - al acabar dice la ruta, que es la misma del menú de aplicaciones y que, si Nitu estaba abierta, el cambio se ve al volver a abrirla;
  - en Windows dice que todavía no está hecho, sin tocar nada.
  - Los datos de `io.github.ilymaiki.nitu` no se tocan.
  - Hecho cuando, instalada, se puede borrar `src-tauri/target/` y Nitu sigue abriéndose desde el menú. Se instala de verdad una vez, avisando antes a la persona.
- [✅] **1.4 Guías y reglas.** Con permiso ya dado:
  - `docs/Linux.md`: qué es cada app, dónde está, cómo se instala, se actualiza y se quita. `docs/Windows.md`: que la de diario aún no se instala así.
  - `schema/arch/stack.md`: `tauri-plugin-single-instance`.
  - `raw/roadmap.md`, solo estas líneas: `Ctrl + T` abre una shell y el «+» abre el menú; los agentes son Claude, ChatGPT, OpenCode, Copilot y GLM, de momento con Claude y OpenCode; y en «Ideas para más adelante», «Cambiar la letra y el tamaño en las terminales». No se marca ninguna casilla.
  - Hecho cuando el `git diff` de `raw/` solo muestra eso.
- [✅] **1.5 Comprobación.** Pasar las comprobaciones de la regla 6. Con las dos abiertas, según la regla 7: abrir un proyecto en Nitu Dev y ver que `data.json` de Nitu no cambia. Hacer antes una copia de esa carpeta y no borrarla hasta acabar.
