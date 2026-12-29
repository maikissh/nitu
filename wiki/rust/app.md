---
description: "Arranque, ventana, bandeja, datos y letras."
---

# app

En `src-tauri/src/`.
| Fichero | Qué hace |
| --- | --- |
| `main.rs` | Entrada del programa. Con `--nitu-hook`, solo [el mensajero](../features/terminals/conexion.md#el-mensajero), antes de cargar Tauri. |
| `lib.rs` | `run`: plugins y comandos registrados. |
| `tray.rs` | El icono de la bandeja, el que se elige en Ajustes (`set_tray_icon`), y su menú. |
| `window_size.rs` | Recuerda el tamaño de la ventana. |
| `window_front.rs` | Trae la ventana al frente. |
| `fonts.rs` | Las letras de ancho fijo instaladas. |
| `data_file.rs` | El JSON de datos. |
| `temporary_dir.rs` | Carpetas temporales para las pruebas. |

## La bandeja

El menú se crea en inglés, el idioma por defecto. Angular manda «Abrir» y «Cerrar» al arrancar y al cambiar de
[idioma](../general/idiomas.md) (`set_tray_menu`), y el menú cambia sin crear otro icono. Sin bandeja, los dos
comandos no hacen nada.
