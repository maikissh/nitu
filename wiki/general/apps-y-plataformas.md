---
description: "Nitu y Nitu Beta, una sola instancia, plataformas, instaladores y publicación."
---

# Nitu y Nitu Beta, una sola instancia, plataformas, instaladores y publicación

## Las dos apps

Del mismo código salen dos apps, para usar Nitu a diario mientras se cambia. Cómo instalar, actualizar y
quitar la de diario, en [linux.md](../../raw/so/linux.md).

| | Nitu (diario) | Nitu Beta (pruebas) |
| --- | --- | --- |
| Configuración de Tauri, en `src-tauri/` | `tauri.conf.json` y encima `tauri.daily.conf.json` | `tauri.conf.json`, la de por defecto |
| Ejecutable | `nitu`, en `~/.local/share/nitu-app/` | `nitu-dev`, en `src-tauri/target/` |
| Cómo se abre | Desde el menú de aplicaciones | `npm run tauri dev` |
| Identificador, que da nombre a su carpeta de datos | `io.github.maikissh.nitu` | `io.github.maikissh.nitu.dev` |

- El título de la ventana y [«Acerca de»](../features/settings/index.md) dicen cuál es.
- Nitu Beta lleva el icono con los claros y oscuros invertidos (`src-tauri/icons/beta/`); la configuración de la de
  diario vuelve a poner el normal. El identificador y el ejecutable siguen con `dev`, para no perder sus datos.
- `npm run install:local` (`scripts/install-local.mjs`) compila la de diario y la copia fuera del repositorio,
  con su icono y su `nitu.desktop`. En Windows todavía no está hecho: avisa sin tocar nada.
- El binario `nitu-dev` se define en `Cargo.toml` porque `tauri dev` ignora `mainBinaryName`.

### Una sola instancia

Cada app se abre una vez, y las dos conviven (`tauri-plugin-single-instance`). Abrirla otra vez trae al frente
la ventana que ya había (`src-tauri/src/window_front.rs`).

- En Wayland, KWin solo activa la ventana sin foco si se esconde y se vuelve a mostrar. Se conserva el tamaño,
  pero la posición puede cambiar.
- En X11 bajo XWayland, si la persona está en otra ventana, la de Nitu solo pide atención.

## Plataformas

Se desarrolla y se prueba primero en Linux. Windows se adapta en la fase 13 del [roadmap](../../raw/roadmap.md), con la app ya completa.
macOS es la fase 14.

## Instaladores y publicación

| Sistema | Instalador | Estado |
| --- | --- | --- |
| Linux | AppImage | Probado con uno de prueba |
| Windows | `.exe` (NSIS), solo para el usuario, sin permisos de administrador ni pantalla de licencia | Sin probar |
| macOS | Todavía no se compila | |

- Se crean con `src-tauri/tauri.release.conf.json` encima de `tauri.daily.conf.json`, firmados para el
  [actualizador](../rust/actualizaciones.md). `npm run tauri dev` y `npm run install:local` no lo usan ni piden la
  clave.
- Los publica `.github/workflows/release.yml`: se lanza a mano, solo desde `main`, pasa los tests en Linux y en
  Windows y deja un borrador en las releases de GitHub. Se para si la versión de `package.json` ya está publicada.
- El repositorio es público. `main` es su rama principal y está vacía hasta la primera versión; se desarrolla en
  `develop`.
- Las capturas de la app están en `raw/caps/en/` y `raw/caps/es/`. Las rehace `scripts/caps/capture.sh`, con la Nitu instalada, un
  proyecto inventado y Claude Code contra un servidor local; no toca los datos de la persona.
- Todavía no hay versiones publicadas ni README. Sin probar: el proceso en GitHub Actions y una actualización con
  una versión publicada.

## Licencia

`GPL-3.0-only` (`LICENSE`), con términos añadidos en `NOTICE` (sección 7): se conserva «Created by Daniel
(@maikissh), Nitu», también en [«Acerca de»](../features/settings/ventana.md#acerca-de), y no se cede el uso del
nombre ni del logo.
