# Windows: preparar el equipo

> El prototipo se compiló en Windows 11 el 24/12/2026. La app se desarrolla primero en Linux y se adapta a Windows en la fase 13 del roadmap, con la app ya completa.

Para Windows 10 u 11 de 64 bits. Todos los comandos son para **PowerShell** (menú Inicio → «PowerShell»).

## Instalar Nitu

> Todavía no hay versiones publicadas y el instalador está **sin probar**.

Para usar Nitu no hace falta nada del resto de esta guía, que es para desarrollarla.

1. Descarga el archivo `-setup.exe` de la [última versión](https://github.com/maikissh/nitu/releases/latest).
2. Ábrelo. Windows avisará de que no está firmado con un certificado de pago: pulsa «Más información» → «Ejecutar de todas formas».
3. Sigue el asistente. Instala Nitu solo para tu usuario, sin permisos de administrador.

**Actualizar:** Nitu avisa cuando hay una versión nueva. En «Ajustes» → «Acerca de», pulsa «Actualizar» y después «Reiniciar ahora», que cierra las terminales; si no, se instala al cerrar Nitu del todo.

## 1. Instalar

Después de cada instalación, **cierra PowerShell y abre uno nuevo** para que encuentre el programa.

### 1.1 Build Tools de C++

1. Descarga [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) y ábrelo.
2. Marca **«Desktop development with C++»** (en español, «Desarrollo para el escritorio con C++»), dejando las opciones que vienen marcadas.
3. Pulsa «Instalar». Son varios GB. Reinicia si lo pide.

### 1.2 Rust

```powershell
winget install --id Rustlang.Rustup -e
```

En un PowerShell nuevo:

```powershell
rustup default stable-msvc
rustup update
```

### 1.3 Node y Git

```powershell
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Git.Git -e
```

Si no tienes `winget`, descárgalos de [nodejs.org](https://nodejs.org/en/download) y [git-scm.com](https://git-scm.com/downloads/win).

### 1.4 Claude Code

```powershell
irm https://claude.ai/install.ps1 | iex
```

En un PowerShell nuevo, ejecuta `claude` una vez e inicia sesión en el navegador. Hace falta una cuenta de pago (Pro, Max, Team, Enterprise o Console). Sal con `/exit`.

### 1.5 WebView2

Ya viene en Windows 11 y en Windows 10 actualizado. Si la comprobación de abajo no da una versión, instala el «Evergreen Bootstrapper» desde la [página de WebView2](https://developer.microsoft.com/microsoft-edge/webview2/#download-section).

### 1.6 OpenCode (opcional)

Para usar OpenCode desde Nitu, instálalo como explica [su web](https://opencode.ai). En Windows no se ha probado.

Nitu abre además Codex, GitHub Copilot, Cursor, Gemini, Pi, Antigravity, Grok, Qwen Code, Kimi, DeepSeek Harness, ZCode, Muse y OpenCode 2 si están en el `PATH`; Ajustes → Agentes enlaza a la web de cada uno. En Windows no se ha probado ninguno.

## 2. Comprobar la instalación

```powershell
rustc --version
cargo --version
rustup default
node --version
npm --version
git --version
claude --version
```

| Programa | Lo que debe salir |
| --- | --- |
| `rustc` | 1.94 o posterior |
| `rustup default` | termina en `-msvc` (no `-gnu`) |
| `node` | 22.22.3 o posterior de la 22, 24.15.0 o posterior de la 24, o 26 en adelante |
| `claude` | 2.1.335 o posterior |

Build Tools (debe salir un nombre, por ejemplo «Visual Studio Build Tools»):

```powershell
& "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe" -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property displayName
```

WebView2 (debe salir un número de versión en `pv`):

```powershell
Get-ItemProperty -ErrorAction SilentlyContinue 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' | Select-Object pv
```

## 3. Clonar el repositorio

```powershell
cd $HOME
git clone -b develop https://github.com/maikissh/nitu.git
cd nitu
```

## 4. Arrancar, probar y compilar

> **Estos comandos no se han probado en Windows** con la app actual: solo en Linux.

Todos se ejecutan desde la raíz del repositorio.

Instalar las dependencias (la primera vez y cuando cambien):

```powershell
npm ci
```

Arrancar la app en desarrollo, con recarga al guardar. La primera compilación de Rust tarda varios minutos:

```powershell
npm run tauri dev
```

Probar. `clippy` se añade una vez con `rustup component add clippy`:

```powershell
npx ng test --watch=false
node scripts/check-styles.mjs
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml
```

Compilar el ejecutable de Nitu Beta, sin instalador:

```powershell
npm run tauri build -- --no-bundle
```

Queda en `src-tauri\target\release\nitu-dev.exe`.

## 5. La Nitu de diario

`npm run install:local` solo está hecho para Linux: en Windows avisa sin tocar nada. Lo que arranca `npm run tauri dev` es Nitu Beta, con sus propios datos.

## Problemas frecuentes

| Qué pasa | Qué hacer |
| --- | --- |
| `winget`, `rustc`, `node`… «no se reconoce» | Cierra PowerShell y abre uno nuevo. Si sigue, reinicia. |
| `npm.ps1 cannot be loaded because running scripts is disabled` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y repite. |
| `link.exe not found` o errores de `cl.exe` | Falta «Desktop development with C++» (paso 1.1). Ábrelo desde «Visual Studio Installer» → «Modificar». |
| Errores de Rust sobre `gnu` o `dlltool` | `rustup default stable-msvc` |
| `requires rustc 1.94` | `rustup update` |
| `claude` no se reconoce | Añade `%USERPROFILE%\.local\bin` a la variable `Path` del usuario y abre otro PowerShell. |

