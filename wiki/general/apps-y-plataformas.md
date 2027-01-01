---
description: "Nitu y Nitu Beta, una sola instancia, plataformas, instaladores y publicación."
---

# Nitu y Nitu Beta, una sola instancia, plataformas, instaladores y publicación

## Las dos apps

Del mismo código salen dos apps, para usar Nitu a diario mientras se cambia. Cómo instalar, actualizar y
quitar la de diario, en [linux.md](../../raw/so/linux.md) y en
[windows.md](../../raw/so/windows.md).

| | Nitu (diario) | Nitu Beta (pruebas) |
| --- | --- | --- |
| Configuración de Tauri, en `src-tauri/` | `tauri.conf.json` y encima `tauri.daily.conf.json` | `tauri.conf.json`, la de por defecto |
| Ejecutable | `nitu`, en `~/.local/share/nitu-app/` | `nitu-dev`, en `src-tauri/target/` |
| Cómo se abre | Desde el menú de aplicaciones | `npm run tauri dev` |
| En Windows | `nitu.exe`, en `%LOCALAPPDATA%\Nitu`, en el menú Inicio | `nitu-dev.exe`, en `src-tauri/target/` |
| Identificador, que da nombre a su carpeta de datos | `io.github.maikissh.nitu` | `io.github.maikissh.nitu.dev` |

- El título de la ventana y [«Acerca de»](../features/settings/index.md) dicen cuál es.
- Nitu Beta lleva el icono con los claros y oscuros invertidos (`src-tauri/icons/beta/`); la configuración de la de
  diario vuelve a poner el normal. El identificador y el ejecutable siguen con `dev`, para no perder sus datos.
- `npm run install:local` (`scripts/install-local.mjs`) compila la de diario y la copia fuera del repositorio,
  con su icono y su `nitu.desktop`.
- En Windows compila el instalador NSIS, sin clave de firma. Con Nitu cerrada o sin instalar lo ejecuta en silencio, y
  ese instalador cierra cualquier `nitu.exe` que esté abierto. Con la de diario abierta no la cierra: cambia solo
  `nitu.exe` (marcado como instalado, para que se siga actualizando sola) y el cambio se ve al volver a abrirla.
  Probado el 2027-01-01, con Nitu cerrada y abierta.
- El binario `nitu-dev` se define en `Cargo.toml` porque `tauri dev` ignora `mainBinaryName`.

### Una sola instancia

Cada app se abre una vez, y las dos conviven (`tauri-plugin-single-instance`). Abrirla otra vez trae al frente
la ventana que ya había (`src-tauri/src/window_front.rs`).

- En Wayland, KWin solo activa la ventana sin foco si se esconde y se vuelve a mostrar. Se conserva el tamaño,
  pero la posición puede cambiar.
- En X11 bajo XWayland, si la persona está en otra ventana, la de Nitu solo pide atención.

## Plataformas

Se desarrolla y se prueba primero en Linux. Windows está adaptado (fase 13 del [roadmap](../../raw/roadmap.md)), con
un solo código para los dos; falta que la persona lo revise ([pruebas](pruebas.md#windows)). macOS es la fase 14.

- Lo que Windows hace de otra forma está en [`src-tauri/src/windows/`](../rust/windows.md).
- La vista web va sin sus atajos de navegador (`browserAcceleratorKeys: false`): en Windows `Ctrl + R` recargaba, y `F3`
  y `Ctrl + J` abrían cosas de WebView2.
- Los discos de red y WSL no están soportados ([decisión](adr.md)). Windows 10 no se ha probado.

## Comprobaciones en GitHub

`.github/workflows/checks.yml` se ejecuta con cada push a `develop`, en `ubuntu-22.04` y `windows-latest`: estilos,
compilación, tests de Angular y de Rust. El fallo de uno no para al otro. `release.yml` usa el mismo trabajo antes de
publicar. Todavía no se ha ejecutado en GitHub.

## Instaladores y publicación

| Sistema | Instalador | Estado |
| --- | --- | --- |
| Linux | AppImage | Probado con uno de prueba |
| Windows | `.exe` (NSIS), solo para el usuario, sin permisos de administrador ni pantalla de licencia; en inglés, con el logo y «Daniel (@maikissh)» como editor | Uno de prueba: instala en `%LOCALAPPDATA%\Nitu` |
| macOS | Todavía no se compila | |

- Se crean con `src-tauri/tauri.release.conf.json` encima de `tauri.daily.conf.json`, firmados para el
  [actualizador](../rust/actualizaciones.md). `npm run tauri dev` no lo usa, y
  `npm run install:local` solo en Windows, sin firmar; ninguno pide la clave.
- Las imágenes del asistente de Windows están en `src-tauri/icons/installer/`: `sidebar.bmp`, para la bienvenida y
  el final, de 191 × 386 para que no se estire con el escalado de la pantalla de la persona. En el resto de pantallas
  sale el icono a la derecha.
- Los publica `.github/workflows/release.yml`: se lanza a mano, solo desde `main`, pasa las comprobaciones de
  `checks.yml` y deja un borrador en las releases de GitHub. Se para si la versión de `package.json` ya está publicada.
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
