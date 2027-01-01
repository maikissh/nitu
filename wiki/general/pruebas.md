---
description: "Fase 0, cifras y estado de las pruebas de la app."
---

# Pruebas

## Fase 0 · Prueba rápida

Cerrada el 24/12/2026. Probada en CachyOS (KDE, Wayland, Intel y RTX 3050) y en Windows 11.

| Pregunta | Linux | Windows |
| --- | --- | --- |
| ¿Van fluidos la terminal y el editor? | Sí | Sí |
| ¿Se copia, se pega y se escribe bien? | Sí, con fallos menores | Sí, con fallos menores |
| ¿Se sabe cuándo Claude termina o espera? | Sí | Trabajando y terminado, sí. La espera de un permiso, mal |
| ¿Se pasa de CLI a chat sin perder la conversación? | Sí | Sí |

### Cifras en Linux

Con un TypeScript de 50.000 líneas y 100.000 líneas de salida en la terminal, con y sin WebGL:

- Abrir el archivo: 32–49 ms.
- Recorrerlo: 54–58 FPS de media, con tirones sueltos de hasta 103 ms.
- 100.000 líneas: 0,25–0,46 s.
- Memoria de la app: unos 470 MB recién abierta y 510 MB con el archivo grande, casi todo de la vista web.
  Medida en pantalla virtual, sin GPU. Cada sesión de Claude gasta aparte.

En Windows no se tomaron cifras.

## Estado de las pruebas de la app

- Memoria en reposo, con solo la pantalla de inicio: unos 170 MB, en pantalla virtual (Xvfb) sin GPU. Se
  midió de otra forma que en la fase 0, así que no se comparan.
- Abriendo proyectos y recorriendo el árbol, el pico fue de 175–210 MB, también en Xvfb.
- Las ocho funciones de la fase 1 del [roadmap](../../raw/roadmap.md) funcionan en un recorrido con el ejecutable,
  en Xvfb. Memoria del cgroup: 149 MB recién abierta, 197 MB con tres archivos y un pico de unos 360 MB. Se
  mide de otra forma que en la fase 0, así que no se comparan.
- La memoria con terminales y agentes, en [terminales](../features/terminals/pruebas.md#medidas-y-pruebas).
- `node scripts/measure-apps.mjs [segundos]` mide la memoria (PSS), la CPU y la GPU de la Nitu de diario y de
  Orca, abiertas, sin contar shells ni agentes. Solo en Linux.
- Una carpeta con 5.000 archivos se lista en unos 100 ms como mucho.
- Fase 1 cerrada el 26/12/2026, revisada por la persona en su sesión Wayland. Sin probar con un lector de pantalla;
  en Windows, [abajo](#windows).
- Fase 2 (terminales) dada por cerrada por la persona el 26/12/2026, que ya trabaja desde Nitu. Lo que queda
  sin probar está en [terminales](../features/terminals/pruebas.md#medidas-y-pruebas).
- Fase 3 (cambios) cerrada el 27/12/2026, probada por la persona en Linux. Sin probar con un lector de pantalla;
  en Windows, [abajo](#windows).
- Fase 4 (errores de TypeScript y JavaScript) dada por cerrada por la persona el 27/12/2026. Lo que queda sin probar
  está en [errores](../features/errors/pruebas.md#pruebas).
- En una sesión real, en modo desarrollo y con recargas, la memoria del cgroup pasó de 900 MB, casi la mitad
  memoria gráfica compartida. Sin medir con la app compilada.
- Las medidas del editor y de las búsquedas, en sus páginas ([editor](../features/editor/pruebas.md#medidas-y-pruebas),
  [búsquedas](../features/search/pruebas.md#medidas-y-pruebas)).
- Traer al frente la ventana con la instancia única se probó en un KWin virtual, no en la sesión de la persona.
- Inglés y español fuera de la primera apertura y de Ajustes, probado el 29/12/2026 en Linux con la app aislada:
  - Menús y diálogos en los dos idiomas, y cambiar de idioma con un archivo sin guardar, el panel de buscar, errores
    de TypeScript, un aviso a la vista, un diff y una terminal con un agente simulado.
  - Errores reales, que cambian al momento: crear un archivo que ya existe, mover donde ya está, abrir una carpeta
    borrada, guardar sin permiso, un agente fuera del `PATH`, `gh` sin sesión y sin conexión, y HTML, CSS y SCSS rotos.
  - Enviar al agente, duplicar y, por D-Bus, el menú de la bandeja y sus dos opciones.
  - Sin probar: issues con una sesión real de GitHub (lista, tablero y formulario), las notificaciones del sistema,
    la bandeja a la vista en un escritorio real, el uso del agente, los errores de TypeScript con los textos de Rust,
    los de Angular y Java, los fallos al instalar lenguajes, los pliegues al cambiar, el tema claro y el diálogo de
    carpeta del sistema. En Windows, [abajo](#windows).
- La ventana tiene fondo negro para evitar un destello blanco al abrir. Con el tema claro se ve un instante
  oscuro.
- El [botón central](../shared/mouse.md), probado el 2026-12-31 en la app en Linux (X11, en Xvfb). Sin probar en
  Wayland ni en Windows.

## Windows

Fase 13, hecha el 2027-01-01 en Windows 11 y sin revisar por la persona. Probada en Nitu Beta manejada por CDP, con la
Nitu instalada y con Claude Code real; cada feature dice lo suyo en sus pruebas. **Nada de esta fase se ha compilado ni
probado en Linux**, y `checks.yml` no se ha ejecutado en GitHub.

La [barra de título propia](../features/settings/apariencia.md#barra-de-título), en Nitu Beta: minimizar, maximizar,
restaurar y ✕ (la esconde en la bandeja) responden. Sin probar: arrastrarla, doble clic, redimensionar por los bordes,
la primera apertura.

En Linux (KDE con Wayland), el 2027-01-01, en Nitu Beta: al arrancar con cada elección sale una sola barra, y
`restart_app` vuelve a abrir la app. La ventana que ahora crea `run` no se ha probado en Windows. Sin probar: minimizar, maximizar, cerrar, arrastrar y redimensionar con la de Nitu.

Falta que lo pruebe la persona:

- Terminales, editor, cambios, issues y Ajustes en claro y en oscuro.
- Sonido y notificación al acabar un agente (en este equipo las notificaciones de Windows estaban desactivadas) y
  pulsarla.
- El icono de la bandeja, con los dos botones.
- Pegar una captura en Claude y en OpenCode desde Nitu.
- Tildes, `ñ`, `AltGr` y teclas muertas con un teclado real; `Shift + Intro` y `Esc` con Claude.
- `Ctrl + R`, `F5`, `F12`, `F3` y `Ctrl + J` en la app instalada.
- Emojis en una terminal y en el editor.
- Crear, empezar (también en un worktree) y terminar una issue de verdad. Antes, `gh auth refresh -s project`.

## macOS

Fase 14. No hay un Mac a mano: lo que se compruebe será en las máquinas de GitHub.

### Comprobado en GitHub

Compilación y tests en Apple Silicon e Intel, y la prueba de arranque de `release.yml` en los dos.

### Sin probar

- Instalación y publicación: `install-macos.sh`, el aviso de Apple, la firma ad hoc, `release.yml` publicando.
- La actualización sola.
- Terminales y procesos: el shell de inicio de sesión, el cierre, el estado, el uso de un worktree y `git` con el
  `PATH`.
- Archivos y lenguajes: la papelera, Finder, las mayúsculas en los nombres, Java, las descargas y `brew`.
- Teclado: `Cmd`, la terminal y los acentos.
- Ventana: el menú, el Dock, la barra de menús y las notificaciones. Salir desde el Dock
  [no garantiza guardar](../rust/app.md#el-dock-y-la-salida-en-macos).
- Cómo se ve en WebKit.
