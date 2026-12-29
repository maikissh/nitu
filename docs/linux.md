# Linux: preparar el equipo

> Comprobado el 23/12/2026 en CachyOS (base Arch) compilando el prototipo, sin instalar paquetes desde cero. **Debian/Ubuntu y Fedora no se han probado:** sus paquetes son los de la [documentación de Tauri](https://v2.tauri.app/start/prerequisites/).

## Nitu con el AppImage

> Todavía no hay versiones publicadas.

Para usar Nitu no hace falta nada del resto de esta guía, que es para desarrollarla. Es para equipos de 64 bits (x86_64) con un sistema como Ubuntu 22.04 o más nuevo.

1. Descarga el archivo `.AppImage` de la [última versión](https://github.com/maikissh/nitu/releases/latest).
2. Déjalo en una carpeta tuya, dale permiso y ábrelo:

   ```sh
   mkdir -p ~/Applications
   mv ~/Downloads/Nitu_*.AppImage ~/Applications/Nitu.AppImage
   chmod +x ~/Applications/Nitu.AppImage
   ~/Applications/Nitu.AppImage
   ```

   Si tu carpeta de descargas tiene otro nombre, cámbialo en la orden.

**Actualizar:** Nitu avisa cuando hay una versión nueva. En «Ajustes» → «Acerca de», pulsa «Actualizar» y después «Reiniciar ahora», que cierra las terminales; si no, se instala al cerrar Nitu del todo.

Puede convivir con la copia de [`npm run install:local`](#instalar-y-actualizar-nitu), pero comparten identificador y datos, y no pueden estar abiertas a la vez.

## 1. Instalar

### 1.1 Paquetes del sistema

**Arch, CachyOS y derivadas:**

```sh
sudo pacman -Syu
sudo pacman -S --needed webkit2gtk-4.1 libayatana-appindicator base-devel curl wget file openssl librsvg git rustup nodejs-lts-krypton npm
```

- `nodejs-lts-krypton` es Node 24. Si ya tienes otro Node válido (paso 2), quítalo de la orden junto con `npm`.
- Si tienes el paquete `rust`, `pacman` dirá que choca con `rustup`: puedes quedarte con `rust` si es 1.94 o posterior.
- La lista de Tauri incluye además `appmenu-gtk-module`, `libappindicator-gtk3` y `xdotool`. `libappindicator-gtk3` ya no está en los repositorios de Arch: en su lugar va `libayatana-appindicator`, que hace falta para el icono de la bandeja. `appmenu-gtk-module` no es necesario.

**Debian y Ubuntu** (con `webkit2gtk-4.1`: Debian 12 o Ubuntu 22.04 en adelante):

```sh
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev git
```

**Fedora:**

```sh
sudo dnf check-update
sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel librsvg2-devel libxdo-devel git
sudo dnf group install "c-development"
```

### 1.2 Rust

En Arch ya está instalado `rustup`:

```sh
rustup default stable
```

En Debian, Ubuntu y Fedora (el Rust de la distribución suele ser antiguo):

```sh
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Abre una terminal nueva al terminar.

### 1.3 Node (Debian, Ubuntu y Fedora)

El Node de la distribución puede ser antiguo. Con [nvm](https://github.com/nvm-sh/nvm), en bash o zsh:

```sh
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash
```

En una terminal nueva:

```sh
nvm install 24
```

### 1.4 Claude Code

```sh
curl -fsSL https://claude.ai/install.sh | bash
```

Ejecuta `claude` una vez, inicia sesión y sal con `/exit`.

Para pegar imágenes en Claude suele hacer falta `wl-clipboard` (Wayland) o `xclip` (X11).

### 1.5 OpenCode (opcional)

Para usar OpenCode desde Nitu, instálalo como explica [su web](https://opencode.ai) y comprueba que `opencode` está en el `PATH`. La versión con la que se ha hecho Nitu es la 2.6.7.

Nitu abre además Codex, GitHub Copilot, Cursor, Gemini, Pi, Antigravity, Grok, Qwen Code, Kimi, DeepSeek Harness, ZCode, Muse y OpenCode 2 si están en el `PATH`; Ajustes → Agentes enlaza a la web de cada uno.

### 1.6 GitHub CLI (opcional)

Para ver las issues del proyecto desde Nitu, instala [`gh`](https://cli.github.com) e inicia sesión con el permiso de tableros:

```sh
gh auth login
gh auth refresh -s project
```

## 2. Comprobar la instalación

```sh
rustc --version
cargo --version
node --version
npm --version
git --version
claude --version
pkg-config --modversion webkit2gtk-4.1
```

| Programa | Lo que debe salir |
| --- | --- |
| `rustc` | 1.94 o posterior |
| `node` | 22.22.3 o posterior de la 22, 24.15.0 o posterior de la 24, o 26 en adelante |
| `claude` | 2.1.335 o posterior |
| `pkg-config` | un número de versión, sin errores |

## 3. Clonar el repositorio

```sh
git clone -b develop https://github.com/maikissh/nitu.git
cd nitu
```

## 4. Arrancar, probar y compilar

Todos los comandos se ejecutan desde la raíz del repositorio.

Instalar las dependencias (la primera vez y cuando cambien):

```sh
npm ci
```

Arrancar la app en desarrollo, con recarga al guardar. La primera compilación de Rust tarda varios minutos:

```sh
npm run tauri dev
```

Probar. Con `rustup`, `clippy` se añade una vez con `rustup component add clippy`:

```sh
npx ng test --watch=false
node scripts/check-styles.mjs
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml
```

Compilar el ejecutable de Nitu Beta, sin instalador:

```sh
npm run tauri build -- --no-bundle
```

Queda en `src-tauri/target/release/nitu-dev`.

## 5. Las dos apps: Nitu y Nitu Beta

Se pueden tener abiertas a la vez, y no comparten datos. Abrir otra vez la misma trae su ventana al frente.

| | Nitu | Nitu Beta |
| --- | --- | --- |
| Para qué | El día a día | Probar cambios |
| Dónde está | `~/.local/share/nitu-app/nitu`, en el menú de aplicaciones como «Nitu» | El repositorio (`npm run tauri dev`) |
| Sus datos | `~/.local/share/io.github.maikissh.nitu` | `~/.local/share/io.github.maikissh.nitu.dev` |

### Instalar y actualizar Nitu

La primera vez y cada vez que quieras ponerla al día, desde la raíz del repositorio:

```sh
npm run install:local
```

Compila lo que haya en la carpeta en ese momento y lo copia a `~/.local/share/nitu-app/`, con su icono y su acceso en `~/.local/share/applications/nitu.desktop`. Después no depende del repositorio. Si la compilación falla, la instalada se queda como estaba. Se puede hacer con Nitu abierta: el cambio se ve al cerrarla y volver a abrirla. La ✕ solo la esconde en la bandeja: para cerrarla, «Cerrar Nitu» en el icono junto al reloj.

Para ver errores, instala los lenguajes en Ajustes → «Lenguajes». Se descargan con `npm` y, el de Java, con `curl`, `tar` y `sha256sum`, así que hace falta internet. Los errores de Java necesitan además Java 25 o posterior en `JAVA_HOME` o en el PATH. Sus datos de trabajo quedan en `~/.cache/`, en la carpeta de la app.

### Quitar Nitu

```sh
rm -r ~/.local/share/nitu-app
rm ~/.local/share/applications/nitu.desktop
rm ~/.local/share/icons/hicolor/scalable/apps/nitu.svg
rm ~/.local/share/icons/hicolor/256x256/apps/nitu.png
```

Los datos se conservan. Para borrarlos también (proyectos, ajustes, textos sin guardar y lenguajes instalados), elimina `~/.local/share/io.github.maikissh.nitu`.

## Problemas frecuentes

### Fallos gráficos (sobre todo con NVIDIA)

Síntomas: ventana en blanco, parpadeos, cierre al redimensionar, `Gdk-Message: Error 71 (Protocol error)` o `AcceleratedSurfaceDMABuf was unable to construct a complete framebuffer`.

Prueba estas variables **de una en una y en este orden** (las primeras conservan la aceleración). Las órdenes sirven en bash, zsh y fish:

```sh
env __NV_DISABLE_EXPLICIT_SYNC=1 <ejecutable de Nitu>
```

```sh
env WEBKIT_DISABLE_DMABUF_RENDERER=1 <ejecutable de Nitu>
```

```sh
env WEBKIT_DISABLE_COMPOSITING_MODE=1 <ejecutable de Nitu>
```

Con controladores NVIDIA anteriores a la 545 puede hacer falta el parámetro del kernel `nvidia_drm.modeset=1`.

Más detalles: [Linux Graphics Issues](https://v2.tauri.app/develop/debug/linux-graphics/).

### Otros

| Qué pasa | Qué hacer |
| --- | --- |
| La compilación no encuentra `webkit2gtk-4.1` u otra biblioteca | Repite el paso 1.1. |
| `requires rustc 1.94` | `rustup update` |
