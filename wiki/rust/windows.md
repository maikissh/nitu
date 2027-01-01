---
description: "Lo que Windows hace de otra forma."
---

# windows

En `src-tauri/src/windows/`, un fichero por tema. Las funciones del sistema se declaran con `unsafe extern "system"`,
sin dependencias nuevas.

| Fichero | Qué hace |
| --- | --- |
| `mod.rs` | Los módulos de Windows. |
| `busy.rs` | Reintentar lo que falla porque otro tiene el archivo abierto un instante. |
| `checksum.rs` | La suma SHA-256 de un archivo, con `certutil`. |
| `explorer.rs` | La ruta entre comillas para el Explorador. |
| `folders.rs` | Saber si una carpeta está en uso, recuperarla, `core.longpaths` y el registro de un worktree. |
| `hook_commands.rs` | Las órdenes de los avisos para PowerShell y `cmd`. Es el único que se compila también en Linux. |
| `java_mirror.rs` | La [copia de Java](../features/errors/java.md#la-copia-en-windows): uniones y copias. |
| `java_processes.rs` | Esperar o cerrar el `jdtls` anterior de unos mismos datos. |
| `job.rs` | Job Objects. |
| `links.rs` | Crear y copiar enlaces simbólicos y uniones. |
| `moving.rs` | Renombrar sin pisar o con reintentos, y saber si algo está en uso. |
| `names.rs` | Los nombres que Windows no admite y los otros nombres de `.git`. |
| `node.rs` | El `node.exe` que hay detrás de un `node.cmd`. |
| `paths.rs` | Quitar `\\?\` de una ruta. |
| `processes.rs` | Lanzar sin ventana, árbol de procesos (Toolhelp) y orden de cada uno. |
| `program_status.rs` | Contestar a la pregunta de estado (OSC 7501) de Claude. |
| `scripts.rs` | Ejecutar un `.cmd`. |
| `shell.rs` | Qué PowerShell se abre, dónde está `cmd`, la carpeta que va diciendo cada uno y la función `claude` de PowerShell. |
| `terminal.rs` | Colgar y cerrar la terminal. |
| `trash.rs` | Mandar a la papelera con `IFileOperation`. |
| `tray.rs` | Clic izquierdo en la bandeja. |
| `version.rs` | El número de compilación de Windows. |

## Rutas

- `fs::canonicalize` da rutas `\\?\C:\…`, que `git worktree add` y `remove` no admiten y que no deben llegar a la
  interfaz. Se usa `folders::real`, que quita el prefijo solo donde la ruta significa lo mismo sin él.
- Un `.exe` no recibe comillas como un `.cmd`: al Explorador se le pasa la ruta ya entre comillas, porque con comas la
  partía.

## Procesos

- Cada terminal, cada servidor y cada proceso que Nitu corta va en su Job Object, que se cierra con todo su árbol,
  también si Nitu muere de golpe ([por qué](adr.md)).
- La lista de procesos se lee con Toolhelp. Un hijo no puede ser más antiguo que su padre: así no cuenta un PID
  reutilizado.

## `.cmd`

- Se ejecutan con `cmd /d /v:off /c`. Cada argumento va entrecomillado en una variable `NITU_CMD_n` y la línea solo
  nombra las variables, así `&`, `|`, `^` o `%` llegan como texto.
- Se rechazan las comillas dobles, los saltos de línea, NUL (`argumentNotSafe`) y más de 8000 letras
  (`argumentsTooLong`).
- Un `node.cmd` de un gestor de versiones se cambia por su `node.exe`: el guion de HTML y estilos no cabe en una línea
  de `cmd`. Un test falla si la orden pasa de 32.000 letras.

## En uso

- Windows no deja renombrar ni borrar lo que alguien tiene abierto. Las instalaciones de lenguajes y los datos de Nitu
  reintentan unas pocas veces antes de avisar.
- Renombrar o mover una carpeta con algo abierto dentro puede dar «acceso denegado»: `moving.rs` distingue «en uso»
  (`entryInUse`) de «sin permiso».
