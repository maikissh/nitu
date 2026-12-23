# Windows: instalar, arrancar y compilar el prototipo

> **Nada de esta guía se ha comprobado en Windows.** Sale de la documentación de [Tauri](https://v2.tauri.app/start/prerequisites/) y de [Claude Code](https://code.claude.com/docs/en/setup). El proyecto solo se ha compilado en Linux. Apunta lo que falle o sea distinto.

Pensada para Windows 10 u 11 de 64 bits. Todos los comandos son para **PowerShell** (menú Inicio → «PowerShell»).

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
| `rustc` | 1.92 o posterior |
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

El repositorio es privado: necesitas entrar con una cuenta de GitHub que tenga acceso. Git abre el navegador para iniciar sesión.

```powershell
cd $HOME
git clone -b develop https://github.com/ilymaiki/nitu.git
cd nitu\prototype
```

Si ya usas una clave SSH con GitHub: `git clone -b develop git@github.com:ilymaiki/nitu.git`.

Si no existe la carpeta `prototype`, todavía no se ha subido a `develop` desde el equipo Linux (hace falta commit y push). Cuando esté, `git pull`.

## 4. Arrancar

Dentro de `nitu\prototype`:

```powershell
npm install
npm run tauri dev
```

- `npm install` solo hace falta la primera vez y cuando cambien las dependencias.
- La primera compilación descarga y compila las bibliotecas de Rust: necesita internet y puede tardar varios minutos.
- Se abre la ventana «Nitu · Prototipo». Para parar, ciérrala o pulsa `Ctrl + C` en PowerShell.
- `npm install` puede avisar de que ha bloqueado scripts de instalación (`esbuild`, `lmdb`, `msgpackr-extract`…). En Linux compila igual; no los apruebes salvo que algo falle.

## 5. Generar el ejecutable

```powershell
npx tauri build --no-bundle
```

El ejecutable queda en:

```text
nitu\prototype\src-tauri\target\release\nitu-prototype.exe
```

Se arranca con:

```powershell
.\src-tauri\target\release\nitu-prototype.exe
```

No genera instalador. Después, pasa las pruebas de [`prototype/Pruebas.md`](../prototype/Pruebas.md) con este ejecutable.

Para traer correcciones: `git pull`, `npm install` y `npx tauri build --no-bundle`.

## Problemas frecuentes

| Qué pasa | Qué hacer |
| --- | --- |
| `winget`, `rustc`, `node`… «no se reconoce» | Cierra PowerShell y abre uno nuevo. Si sigue, reinicia. |
| `npm.ps1 cannot be loaded because running scripts is disabled` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y repite. |
| `link.exe not found` o errores de `cl.exe` | Falta «Desktop development with C++» (paso 1.1). Ábrelo desde «Visual Studio Installer» → «Modificar». |
| Errores de Rust sobre `gnu` o `dlltool` | `rustup default stable-msvc` |
| `requires rustc 1.92` | `rustup update` |
| `claude` no se reconoce | Añade `%USERPROFILE%\.local\bin` a la variable `Path` del usuario y abre otro PowerShell. |
| La app dice que no encuentra «claude» en el PATH | Arráncala desde un PowerShell nuevo en el que `claude --version` funcione. Se busca `claude.exe` o `claude.cmd`. |
| `Port 1420 is already in use` | Hay otro `tauri dev` abierto. Mira cuál es: `Get-NetTCPConnection -LocalPort 1420 \| Select-Object OwningProcess` |
| `Access is denied (os error 5)` al compilar | La app sigue abierta: ciérrala. Si no, puede ser el antivirus bloqueando `target`. |
| Ventana en blanco | Comprueba WebView2 (paso 2). |

Si el error no está aquí, copia la salida completa de PowerShell (desde el primer `error`).
