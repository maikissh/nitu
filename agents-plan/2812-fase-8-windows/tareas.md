---
description: Adaptar a Windows lo hecho en las fases 1 a 7, probarlo y comprobar en GitHub que cada cambio vale en los dos sistemas.
---

# Fase 8 · Windows

Que todo lo que Nitu hace en Linux (fases 1 a 7 del [roadmap](../../raw/roadmap.md)) funcione también en Windows, con un solo código para los dos sistemas.

## Intención

Nitu se ha desarrollado y probado en Linux. En Windows compila, pero casi nada de la app actual se ha probado, y al leer el código se ven funciones sin hacer (eliminar, instalar la Nitu de diario, la carpeta de cada terminal), otras que fallarán (instalar Java y ver sus errores) y otras dudosas (enviar al agente, cerrar los procesos).

Al acabar, la persona puede usar Nitu a diario en Windows igual que en Linux. Además quiere:

- **Un solo proyecto, limpio.** Los mismos `src/` y `src-tauri/`; un cambio normal se hace una vez y vale para los dos. Solo se separa lo que cada sistema hace de otra forma, ordenado en un sitio.
- **Enterarse si un cambio rompe el otro sistema**, sin tener que acordarse de probarlo.

## Contexto

Todo lo que sigue sale de leer el código el 28/12/2026. **Nada se ha ejecutado**: ni los tests ni la app. Lo marcado con (?) es una sospecha que hay que comprobar antes de arreglarla; si no se confirma, no se toca y se dice.

### El equipo

- Windows 11, Rust 1.100.1 (`x86_64-pc-windows-msvc`), Node 26.15.1, Java 25.0.5 de Oracle, `gh` con sesión, Claude Code 2.1.358 en `~\.local\bin\claude.exe`.
- `src-tauri/target/debug/nitu-dev.exe` se compiló hoy: la app compila. No había carpeta de datos de Nitu en `%APPDATA%` ni en `%LOCALAPPDATA%`, así que quizá no se haya abierto nunca.
- PowerShell 7 (`pwsh`) no está instalado: aquí se abrirá la 5.1.
- Python 3.14 está en `%LOCALAPPDATA%\Programs\Python\Python314\`, con el lanzador `py`. `python3` sigue siendo el alias vacío de la Microsoft Store: se usa `py -3`.
- OpenCode no estaba instalado. Lo instala la persona antes de aplicar el plan.
- `core.autocrlf=true` (del Git del equipo) y no hay `.gitattributes`: 564 archivos están con CRLF en el disco y LF en Git.
- El Modo de desarrollador está desactivado: crear enlaces simbólicos falla (error 1314). Las rutas largas también están desactivadas.
- El PATH de Git Bash tiene herramientas que Windows no trae (`sha256sum`, `tee`…). **Nitu se prueba abierta desde PowerShell o el menú Inicio, no desde Git Bash.**
- El repositorio `maikissh/nitu` es privado y será público pronto.

### Lo que ya está bien

- Rutas de la interfaz (`data/values/paths/`), atajos por sistema (`shared/shortcuts/`), `git`, `gh` y servidores de lenguaje sin ventana de consola, vista previa en unidades normales.
- Los hooks de Claude van por HTTP a un servidor local: no dependen del sistema.
- `MoveFileExW` en `file_actions.rs:164` parece correcto.
- El detalle de lo que falla está en cada parte, con archivo y línea.

## Tareas

Cinco partes, en orden. Cada una deja la app compilando, con sus tests en verde y usable.

1. [Base](tareas-001.md): el código de Windows en su carpeta, finales de línea, tests en Windows y comprobaciones en GitHub.
2. [Terminales y agentes](tareas-002.md): shell, carpeta, cierre de procesos, enviar al agente, imágenes y emojis.
3. [Archivos, cambios e issues](tareas-003.md): papelera, nombres, enlaces y vista previa.
4. [Errores y lenguajes](tareas-004.md): instalar, actualizar y desinstalar lenguajes, y Java sin permisos especiales.
5. [Nitu de diario, guía y repaso](tareas-005.md): instalarla, documentar Windows y dejar la lista de pruebas de la persona.

Para todas:

- El código de Linux no cambia de comportamiento. Aquí no se puede ejecutar en Linux: se dice, y lo comprueban las pruebas de GitHub cuando la persona pida el push.
- Sin dependencias nuevas, ni de Rust ni de npm. Las funciones de Windows se declaran con `unsafe extern "system"`, como ya hace `file_actions.rs`.
- Sin commits ni push: los pide la persona.
- Los procesos que se arranquen para probar se cierran por su PID. Nunca se cierran por nombre `node`, `claude` ni `java`: pueden ser de la persona.
- «Comprobar» es, por este orden, `npm run build`, `npx ng test --watch=false`, `cargo test --manifest-path src-tauri/Cargo.toml` y `cargo clippy --manifest-path src-tauri/Cargo.toml`, y la lista de revisión de `schema/arch/recipes.md` en Git Bash.

## Decisiones

- **Un solo código para los dos sistemas**, con `#[cfg(windows)]` donde haga falta. *Por qué:* un cambio normal vale para los dos. Va a la norma de `recipes.md`.
- **Lo que en Windows necesita una adaptación concreta va en `src-tauri/src/windows/`, un archivo por tema.** También lo que ya existe hoy repartido. Fuera solo quedan diferencias de una palabra (`"java.exe"` o `"java"`). *Por qué:* la persona lo quiere bien organizado y sin manchar lo común. Se escribe como norma en `schema/arch/recipes.md`, **con permiso de la persona**.
- **GitHub compila y pasa los tests en Windows y Linux solo con cada push a `develop`.** *Por qué:* a `main` solo llega lo ya probado. Se apunta en el roadmap. En el mismo repositorio: al hacerse público es gratis y, mientras es privado, basta el cupo de la cuenta gratuita (12 $ al mes; sin tarjeta, al acabarse se para sin cobrar).
- **`.gitattributes`** para que los finales de línea sean iguales en los dos sistemas.
- **Shell: PowerShell 7 si está y, si no, la 5.1**, sin ajuste para elegirla. *Candidata a ADR* (`terminals`).
- **La carpeta de la shell la dice PowerShell**, con un añadido que Nitu le pasa al abrirla, sin tocar el perfil de la persona ni cambiar cómo se ve. *Candidata a ADR* (`terminals`).
- **Job Objects para cerrar los procesos con sus hijos**, también si Nitu muere de golpe. *Por qué:* `taskkill` no alcanza a los huérfanos ni cubre un cierre de golpe. *Candidata a ADR* (`overview`, porque vale para terminales y servidores).
- **Enviar a Claude:** si en Windows no llega su estado por OSC 7501, se da por listo cuando activa el modo de pegado y su pantalla lleva un momento quieta. *Candidata a ADR* (`terminals`).
- **`Ctrl + V` pega también las imágenes:** Nitu manda `Alt + V` a Claude cuando no hay texto en el portapapeles. *Por qué:* igual que en Linux.
- **Emojis: solo se ajusta la terminal de Nitu.** Si no basta, queda como límite conocido. *Candidata a ADR* (`terminals`).
- **OpenCode se prueba como Claude**, y lo que no pueda funcionar se escribe en la wiki.
- **Papelera con la API de Windows**, llamada desde Rust. *Por qué:* sin dependencias.
- **Nombres no válidos en Windows: se rechazan diciendo por qué.** Los enlaces se duplican como enlaces y, si no se puede, se avisa.
- **Descargas comprobadas con `certutil`.** *Por qué:* viene con Windows y sigue la decisión de usar las herramientas del equipo.
- **Copia de Java con uniones para las carpetas y copias para los archivos sueltos.** *Por qué:* no pide permisos. *Candidata a ADR* (`errors`).
- **Nitu de diario igual que en Linux:** `npm run install:local`, con acceso en el menú Inicio. El instalador es de la fase 10.
- **Python** lo ha instalado la persona; se añade a `raw/so/windows.md`. Las skills no se cambian.
- **La persona prueba al final**, con una lista. La fase 8 no se marca como hecha hasta que la revise.

## Documentación

Al acabar cada parte se actualizan sus páginas, `wiki/index.md` si cambia una `description` y `wiki/log.md`. Se quita «sin probar en Windows» solo de lo que se haya probado de verdad, diciendo cómo.

**Parte 1**
- `schema/arch/recipes.md`: receta «Código propio de Windows» (autorizado).
- `raw/roadmap.md` (autorizado): en la fase 8, una línea nueva para las comprobaciones de GitHub en `develop`.
- `wiki/overview.md`, «Plataformas»: un solo código, la carpeta `windows/` y qué comprueba GitHub y cuándo.
- `raw/so/windows.md`: Python.

**Parte 2**
- `wiki/features/terminals/index.md`: «Abrir», «Agentes», «Teclado y portapapeles», «Cerrar», «Al reabrir», «Medidas y pruebas» y «Pendiente». El uso de Claude sigue sin estar en Windows.
- `wiki/overview.md`: «Lo que hay que tener en cuenta» (emojis, imágenes) y lo que estaba sin probar.
- ADR nuevos en `terminals`:
  - **2026-12-28** · En Windows, `Ctrl + T` abre PowerShell 7 si está instalado y, si no, la 5.1. No se elige en Ajustes.
    *Por qué:* la 7 va mejor con emojis y pegando varias líneas, y no todo el mundo la tiene.
  - **2026-12-28** · En Windows, la carpeta de una shell la dice PowerShell en cada línea, con un añadido que Nitu le pasa al abrirla.
    *Por qué:* Windows no da la carpeta de otro proceso de forma sencilla, y así no se toca el perfil de la persona.
  - **2026-12-28** · En Windows, sin estado por OSC 7501, Claude está listo cuando acepta pegado y su pantalla está quieta. *(Solo si al probar sigue sin llegar. Si llega, se corrige el ADR del 24/12 sobre los permisos.)*
    *Por qué:* esperar ese estado dejaba sin funcionar «Enviar al agente».
  - **2026-12-28** · No se incluye el motor de terminal nuevo de Microsoft (`OpenConsole`). *(Solo si queda algún fallo con los emojis.)*
    *Por qué:* son archivos ajenos que habría que mantener al día, y la app pesa más.
- ADR nuevo en `overview`:
  - **2026-12-28** · En Windows, cada terminal y cada servidor va en un Job Object que se cierra con Nitu.
    *Por qué:* `taskkill` no alcanza a los procesos huérfanos ni actúa si Nitu muere de golpe.

**Parte 3**
- `wiki/features/files/index.md`: papelera, nombres, enlaces y mover.
- `wiki/features/changes/index.md`, `issues`, `search`, `editor` y `projects`: lo probado en Windows.

**Parte 4**
- `wiki/features/errors/index.md`: requisitos, copia de Java, procesos, límites y pruebas.
- `raw/so/windows.md`: Java 25 y lenguajes.
- ADR nuevo en `errors`:
  - **2026-12-28** · En Windows, la copia de Java usa uniones para las carpetas y copias al día para los archivos sueltos.
    *Por qué:* los enlaces simbólicos piden el Modo de desarrollador. A cambio, no vale para proyectos en carpetas de red.

**Parte 5**
- `wiki/overview.md`: «Lo que hace hoy», «Las dos apps», «Datos» y «Estado de las pruebas de la app».
- `raw/so/windows.md` completa.
- `raw/roadmap.md`: la fase 8 **no** se marca; la marca la persona.

## Dudas pendientes

Ninguna que impida empezar. Se resuelven probando, con la salida ya decidida:

- Si Claude manda su estado por OSC 7501 en Windows (parte 2).
- Si los emojis se arreglan ajustando la terminal (parte 2).
- Si OpenCode funciona entero en Windows (parte 2).

## Descartado

- **Dos versiones del proyecto** (carpetas, ramas o repositorios por sistema): cada cambio habría que hacerlo dos veces.
- **Un repositorio aparte para las pruebas de GitHub:** Nitu será público pronto y ahí son gratis.
- **Comprobaciones también en `main`:** ahí solo llega lo ya probado.
- **Elegir la shell en Ajustes:** Linux no lo tiene y no está en el roadmap.
- **Librería `trash`, `sha2` o `junction`:** se puede hacer con lo que trae Windows.
- **Pedir el Modo de desarrollador** para Java: cada persona tendría que activarlo.
- **Solo `taskkill`:** deja huérfanos y no cubre un cierre de golpe.
- **Incluir el motor de terminal de Microsoft** para los emojis: más peso y mantenimiento.
- **Pasar las skills de planes a Node:** Python ya está instalado.

## Fuera de alcance

- El uso de Claude en Windows. La persona piensa quitarlo también en Linux, en otro momento.
- El menú del clic derecho y el árbol de las capturas de `docs/cosas/`. Esa carpeta no se toca.
- Instalador, actualizaciones y firma (fase 10) y macOS (fase 9).
- Que `scripts/measure-apps.mjs` funcione en Windows.
- Cambiar las skills de planes o su hook.
