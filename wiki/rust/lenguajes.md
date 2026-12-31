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
