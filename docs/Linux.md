# Linux: preparar el equipo

> Comprobado el 23/12/2026 en CachyOS (base Arch) compilando el prototipo, sin instalar paquetes desde cero. **Debian/Ubuntu y Fedora no se han probado:** sus paquetes son los de la [documentación de Tauri](https://v2.tauri.app/start/prerequisites/).

## 1. Instalar

### 1.1 Paquetes del sistema

**Arch, CachyOS y derivadas:**

```sh
sudo pacman -Syu
sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl librsvg git rustup nodejs-lts-krypton npm
```

- `nodejs-lts-krypton` es Node 24. Si ya tienes otro Node válido (paso 2), quítalo de la orden junto con `npm`.
- Si tienes el paquete `rust`, `pacman` dirá que choca con `rustup`: puedes quedarte con `rust` si es 1.94 o posterior.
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
| `rustc` | 1.94 o posterior |
| `node` | 22.22.3 o posterior de la 22, 24.15.0 o posterior de la 24, o 26 en adelante |
| `claude` | 2.1.335 o posterior |
| `pkg-config` | un número de versión, sin errores |

## 3. Clonar el repositorio

El repositorio es privado: necesitas una cuenta de GitHub con acceso y una clave SSH.

```sh
git clone -b develop git@github.com:ilymaiki/nitu.git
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

Compilar el ejecutable, sin instalador:

```sh
npm run tauri build -- --no-bundle
```

Queda en `src-tauri/target/release/nitu`.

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
