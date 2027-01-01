---
description: "Lenguajes instalados, servidores y errores."
---

# lenguajes

En `src-tauri/src/`.
| Fichero | Qué hace |
| --- | --- |
| `language_packages.rs` | Instalar y quitar paquetes de lenguaje. |
| `language_server.rs` | Arrancar los servidores, pasar mensajes y pararlos; parar no responde hasta que han acabado. |
| `java_server.rs` | `jdtls`, su espejo y sus datos. |
| `type_errors.rs` | `tsc`, Angular y la revisión de HTML y estilos. |

- Antes de actualizar o quitar un paquete se cierran los servidores que lo usan y se espera a que acaben
  (`stop_using`): Windows no deja renombrar una carpeta con archivos abiertos. Si sigue ocupada, `packageInUse`.
- La suma de la descarga de Java es `sha256sum` en Linux y `certutil` en Windows. De `certutil` solo se lee la línea de
  64 cifras: el resto cambia con el idioma del sistema.
- Cada proceso va en un grupo que se cierra con sus hijos ([Windows](windows.md#procesos)).
