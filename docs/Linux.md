# Linux: instalar, arrancar y compilar el prototipo

> **Qué se ha comprobado** (23/12/2026, CachyOS, base Arch): las comprobaciones, `npm install`, `npm run tauri dev` y la compilación (los dos últimos, en pantalla virtual) y que los paquetes de Arch existen. No se ha instalado ningún paquete desde cero. **Debian/Ubuntu y Fedora no se han probado:** sus paquetes son los de la [documentación de Tauri](https://v2.tauri.app/start/prerequisites/).

## 1. Instalar

### 1.1 Paquetes del sistema

**Arch, CachyOS y derivadas:**

```sh
sudo pacman -Syu
sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl librsvg git rustup nodejs-lts-krypton npm
```

- `nodejs-lts-krypton` es Node 24. Si ya tienes otro Node válido (paso 2), quítalo de la orden junto con `npm`.
- Si tienes el paquete `rust`, `pacman` dirá que choca con `rustup`: puedes quedarte con `rust` si es 1.92 o posterior.
- La lista de Tauri incluye además `appmenu-gtk-module`, `libappindicator-gtk3` y `xdotool`. `libappindicator-gtk3` ya no está en los repositorios de Arch, y el prototipo compila sin él y sin `appmenu-gtk-module`.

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
| `rustc` | 1.92 o posterior |
| `node` | 22.22.3 o posterior de la 22, 24.15.0 o posterior de la 24, o 26 en adelante |
| `claude` | 2.1.335 o posterior |
| `pkg-config` | un número de versión, sin errores |

## 3. Clonar el repositorio

El repositorio es privado: necesitas una cuenta de GitHub con acceso y una clave SSH.

```sh
git clone -b develop git@github.com:ilymaiki/nitu.git
cd nitu/prototype
```

Si no existe la carpeta `prototype`, todavía no se ha subido a `develop` (hace falta commit y push). Cuando esté, `git pull`.

## 4. Arrancar

Dentro de `nitu/prototype`:

```sh
npm install
npm run tauri dev
```

- `npm install` solo hace falta la primera vez y cuando cambien las dependencias.
- La primera compilación necesita internet y puede tardar varios minutos.
- Se abre la ventana «Nitu · Prototipo». Para parar, ciérrala o pulsa `Ctrl + C`.
- npm 12 avisa de que bloquea scripts de instalación (`esbuild`, `lmdb`, `msgpackr-extract`…). Compila igual: no hace falta aprobarlos.

## 5. Generar el ejecutable

```sh
npm run tauri build -- --no-bundle
```

El ejecutable queda en `nitu/prototype/src-tauri/target/release/nitu-prototype`. Se arranca desde una terminal:

```sh
./src-tauri/target/release/nitu-prototype
```

No genera instalador. Las pruebas están en [`prototype/Pruebas.md`](../prototype/Pruebas.md).

## Problemas frecuentes

### Fallos gráficos (sobre todo con NVIDIA)

Síntomas: ventana en blanco, parpadeos, cierre al redimensionar, `Gdk-Message: Error 71 (Protocol error)` o `AcceleratedSurfaceDMABuf was unable to construct a complete framebuffer`.

Prueba estas variables **de una en una y en este orden** (las primeras conservan la aceleración). Las órdenes sirven en bash, zsh y fish:

```sh
env __NV_DISABLE_EXPLICIT_SYNC=1 ./src-tauri/target/release/nitu-prototype
```

```sh
env WEBKIT_DISABLE_DMABUF_RENDERER=1 ./src-tauri/target/release/nitu-prototype
```

```sh
env WEBKIT_DISABLE_COMPOSITING_MODE=1 ./src-tauri/target/release/nitu-prototype
```

Para el modo desarrollo, cambia el final por `npm run tauri dev`. Con controladores NVIDIA anteriores a la 545 puede hacer falta el parámetro del kernel `nvidia_drm.modeset=1`.

Si va lento sin dar error, desmarca la casilla «WebGL» y compara. **Apunta en la hoja de pruebas qué variable has usado.** Más detalles: [Linux Graphics Issues](https://v2.tauri.app/develop/debug/linux-graphics/).

### Otros

| Qué pasa | Qué hacer |
| --- | --- |
| La compilación no encuentra `webkit2gtk-4.1` u otra biblioteca | Repite el paso 1.1. |
| `requires rustc 1.92` | `rustup update` |
| La app no encuentra «claude» en el PATH | Arráncala desde una terminal. Desde un lanzador de escritorio, el PATH puede no incluir `~/.local/bin`. |
| `Port 1420 is already in use` | Hay otro `tauri dev` abierto. Mira cuál es: `ss -ltnp \| grep 1420` |
| La memoria se dispara | `pkill nitu-prototype` y apunta qué estabas haciendo. |
