---
description: "Arranque, ventana, bandeja, datos y letras."
---

# app

En `src-tauri/src/`.
| Fichero | Qué hace |
| --- | --- |
| `main.rs` | Entrada del programa. Con `--nitu-hook`, solo [el mensajero](../features/terminals/conexion.md#el-mensajero), antes de cargar Tauri. |
| `lib.rs` | `run`: plugins y comandos registrados. |
| `tray.rs` | El icono de la bandeja, el que se elige en Ajustes, y su menú. |
| `window_size.rs` | Recuerda el tamaño de la ventana. |
| `window_front.rs` | Trae la ventana al frente. |
| `fonts.rs` | Las letras de ancho fijo instaladas. |
| `data_file.rs` | El JSON de datos. |
| `temporary_dir.rs` | Carpetas temporales para las pruebas. |
