---
description: "Nitu y Nitu Beta, una sola instancia y plataformas."
---

# Nitu y Nitu Beta, una sola instancia y plataformas

## Las dos apps

Del mismo código salen dos apps, para usar Nitu a diario mientras se cambia. Cómo instalar, actualizar y
quitar la de diario, en [linux.md](../../docs/linux.md).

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

Se desarrolla y se prueba primero en Linux. Windows se adapta en la fase 8 del [roadmap](../../raw/roadmap.md), con la app ya completa.
