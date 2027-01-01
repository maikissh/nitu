# Windows: preparar el equipo

> Comprobado en Windows 11 en enero de 2027, en un equipo que ya tenía casi todo instalado. **Windows 10 no se ha probado.**

Para Windows 10 u 11 de 64 bits. Todos los comandos son para **PowerShell** (menú Inicio → «PowerShell»).

## Instalar Nitu

> Todavía no hay versiones publicadas.

Para usar Nitu no hace falta nada del resto de esta guía, que es para desarrollarla.

1. Descarga el archivo `-setup.exe` de la [última versión](https://github.com/maikissh/nitu/releases/latest).
2. Ábrelo. Windows avisará de que no está firmado con un certificado de pago: pulsa «Más información» → «Ejecutar de todas formas».
3. Sigue el asistente. Instala Nitu solo para tu usuario, sin permisos de administrador, en `%LOCALAPPDATA%\Nitu`, y la deja en el menú Inicio.

Es la misma instalación que la de [`npm run install:local`](#5-las-dos-apps-nitu-y-nitu-beta): una sustituye a la otra y comparten los datos.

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

Para usar OpenCode desde Nitu, instálalo como explica [su web](https://opencode.ai) y comprueba que `opencode` está en el `PATH`. En Windows se ha probado en parte, con la versión 2.7.0.

Nitu abre además Codex, GitHub Copilot, Cursor, Gemini, Pi, Antigravity, Grok, Qwen Code, Kimi, DeepSeek Harness, ZCode, Muse y OpenCode 2 si están en el `PATH`; Ajustes → Agentes enlaza a la web de cada uno. En Windows solo se han probado con un simulador, no con los programas de verdad.

### 1.7 Python

Hace falta para las skills de planes (`/do-plan`, `/do-plan-apply`):

```powershell
winget install --id Python.Python.3.14 -e
```

En un PowerShell nuevo, comprueba la instalación con `py -3 --version` (ver el paso 2). No uses `python3`: en Windows puede ser un alias vacío de la Microsoft Store que no ejecuta Python.

### 1.8 GitHub CLI (opcional)

Para ver las issues del proyecto desde Nitu hace falta `gh`, con la sesión iniciada y el permiso de tableros (`project`). Las órdenes están en [Activar los alias de Git](#activar-los-alias-de-git).

### 1.9 Java (opcional)

Solo para ver los errores de Java y Spring Boot. Hace falta Java 25 o posterior:

```powershell
winget install --id EclipseAdoptium.Temurin.25.JDK -e
```

Nitu usa el de `JAVA_HOME` y, si ahí no hay ninguno, el del `PATH`. No hace falta instalar Maven aparte.

### Qué necesita cada lenguaje

Nitu no trae ninguno: se instalan en Ajustes → «Lenguajes», con internet. Para buscar errores, Nitu ejecuta código del proyecto.

| Lenguaje | Qué hace falta en el equipo | Y en el proyecto |
| --- | --- | --- |
| TypeScript | Node y npm | `typescript` en sus `node_modules` (`npm ci`) y un `tsconfig.json` |
| JavaScript, HTML, CSS, SCSS | Node y npm | Nada más |
| Angular | Node, npm y TypeScript instalado en Nitu | `@angular/core` en sus `node_modules` |
| Java y Spring Boot | Java 25 o posterior | `pom.xml`, `build.gradle` o `build.gradle.kts` que git no ignore |

La descarga de Java usa `curl`, `tar` y `certutil`, que ya vienen con Windows.

## 2. Comprobar la instalación

```powershell
rustc --version
cargo --version
rustup default
node --version
npm --version
git --version
claude --version
py -3 --version
```

| Programa | Lo que debe salir |
| --- | --- |
| `rustc` | 1.94 o posterior |
| `rustup default` | termina en `-msvc` (no `-gnu`) |
| `node` | 22.22.3 o posterior de la 22, 24.15.0 o posterior de la 24, o 26 en adelante |
| `claude` | 2.1.335 o posterior |
| `py -3` | Python 3.14 |

Usa `py -3`, no `python3`: en Windows, `python3` puede ser un alias vacío de la Microsoft Store.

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

### Activar los alias de Git

Los comandos del [flujo de trabajo](../../schema/git/git.md) (`git flow-commit`, `git issue-create`…) son alias del repositorio. Se activan una vez por clon, desde la raíz:

```powershell
git config --local include.path ../schema/git/aliases.gitconfig
```

Para comprobarlo, este comando debe listar los alias:

```powershell
git config --get-regexp '^alias\.'
```

Además de Node, necesitan la CLI de GitHub con la sesión iniciada y el permiso de tableros:

```powershell
winget install --id GitHub.cli -e
```

En un PowerShell nuevo:

```powershell
gh auth login
gh auth refresh -s project
```

## 4. Arrancar, probar y compilar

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

## 5. Las dos apps: Nitu y Nitu Beta

Se pueden tener abiertas a la vez, y no comparten datos. Abrir otra vez la misma trae su ventana al frente.

| | Nitu | Nitu Beta |
| --- | --- | --- |
| Para qué | El día a día | Probar cambios |
| Dónde está | `%LOCALAPPDATA%\Nitu`, en el menú Inicio como «Nitu» | El repositorio (`npm run tauri dev`) |
| Sus datos: proyectos, ajustes, textos sin guardar y lenguajes | `%APPDATA%\io.github.maikissh.nitu` | `%APPDATA%\io.github.maikissh.nitu.dev` |
| Su caché | `%LOCALAPPDATA%\io.github.maikissh.nitu` | `%LOCALAPPDATA%\io.github.maikissh.nitu.dev` |
| Copia de trabajo para los errores de Java | `%LOCALAPPDATA%\io.github.maikissh.nitu.java` | `%LOCALAPPDATA%\io.github.maikissh.nitu.dev.java` |

Esas rutas se pueden pegar tal cual en la barra del Explorador.

### Instalar y actualizar Nitu

La primera vez y cada vez que quieras ponerla al día, desde la raíz del repositorio:

```powershell
npm run install:local
```

Compila lo que haya en la carpeta en ese momento, sin permisos de administrador ni clave de firma. Si la compilación falla, la instalada se queda como estaba.

- **Con Nitu cerrada o sin instalar**, crea el instalador y lo ejecuta en silencio. Ese instalador cierra cualquier otro programa llamado `nitu.exe` que esté abierto.
- **Con Nitu abierta**, no cierra nada: cambia solo `nitu.exe`, y el cambio se ve al cerrarla y volver a abrirla.

La ✕ solo la esconde en la bandeja: para cerrarla, clic derecho en el icono junto al reloj → «Cerrar Nitu». El clic izquierdo la abre.

### Quitar Nitu

Cierra Nitu y ve a «Configuración» → «Aplicaciones» → «Aplicaciones instaladas» → «Nitu» → «Desinstalar».

Los datos se conservan, salvo que marques en el desinstalador la casilla para borrarlos. La copia de trabajo de Java no la borra nunca: elimina a mano su carpeta si no la quieres.

## 6. Límites conocidos

- **Carpetas de red y WSL:** no están soportadas.
- **Pegar varias líneas a mano** en una terminal con PowerShell las ejecuta una a una.
- **Las banderas** (emojis) salen como dos letras: la fuente de Windows no las dibuja.
- **Papelera:** un archivo cuyo nombre acaba en punto o espacio no se puede mandar a la papelera. Nitu nunca borra del todo.
- **Rutas de más de 260 letras:** Nitu las admite al ver los cambios y al crear y borrar worktrees. Tu `git` en la terminal puede que no: `git config --global core.longpaths true`.
- **Agentes instalados como `.cmd`** (con npm): Nitu no les puede pasar argumentos con comillas dobles, saltos de línea ni más de 8000 letras.
- **Errores:** si instalas TypeScript con el proyecto ya abierto, cierra y vuelve a abrir el proyecto.

## Problemas frecuentes

| Qué pasa | Qué hacer |
| --- | --- |
| `winget`, `rustc`, `node`… «no se reconoce» | Cierra PowerShell y abre uno nuevo. Si sigue, reinicia. |
| `npm.ps1 cannot be loaded because running scripts is disabled` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y repite. |
| `link.exe not found` o errores de `cl.exe` | Falta «Desktop development with C++» (paso 1.1). Ábrelo desde «Visual Studio Installer» → «Modificar». |
| Errores de Rust sobre `gnu` o `dlltool` | `rustup default stable-msvc` |
| `requires rustc 1.94` | `rustup update` |
| `claude` no se reconoce | Añade `%USERPROFILE%\.local\bin` a la variable `Path` del usuario y abre otro PowerShell. |
| Los errores de Java dicen que falta Java 25 y ya lo has instalado | `JAVA_HOME` apunta a uno anterior: cámbialo o quítalo. Después, cierra Nitu del todo y vuelve a abrirla. |
| No llegan notificaciones | Actívalas en «Configuración» → «Sistema» → «Notificaciones». |

