---
description: "Arranque, cierre, ventana, bandeja, datos y letras."
---

# app

En `src-tauri/src/`.
| Fichero | Qué hace |
| --- | --- |
| `main.rs` | Entrada del programa. Con `--nitu-hook`, solo [el mensajero](../features/terminals/conexion.md#el-mensajero), antes de cargar Tauri. |
| `lib.rs` | `run`: plugins, comandos registrados, [la ventana](#la-ventana) y lo que se hace al salir. En un AppImage, antes [protege sus archivos abiertos](terminales.md#el-entorno-dentro-del-appimage). |
| `closing.rs` | `close_everything`: lo que se cierra al salir o antes de instalar. |
| `tray.rs` | El icono de la bandeja, el que se elige en Ajustes (`set_tray_icon`), y su menú. |
| `window_size.rs` | Recuerda el tamaño de la ventana. |
| `window_front.rs` | Trae la ventana al frente. |
| `fonts.rs` | Las letras de ancho fijo instaladas. |
| `data_file.rs` | El JSON de datos, y si en él se eligió la barra de Nitu. |
| `temporary_dir.rs` | Carpetas temporales para las pruebas. |

## La ventana

La crea `run` al arrancar (`create: false` en `tauri.conf.json`). En Linux, con `titleBar: nitu` en los datos, nace sin
la barra del sistema.

## Al cerrar

`close_everything` cierra las terminales, los avisos de los agentes, la revisión de errores, los servidores de
lenguaje y las instalaciones de lenguajes. Antes calla los avisos, y las terminales no cuentan que han terminado:
si no, la ventana cerraría sus pestañas y no volverían al reabrir.

En Windows, maximizar y minimizar no olvida que estaba maximizada: `window_size.rs` no guarda nada minimizada.

Lo usan la salida de la app y el instalador de [Windows](actualizaciones.md#en-windows). Al salir, después se
[instala](actualizaciones.md#reiniciar-y-salir) lo descargado.

## La bandeja

El menú se crea en inglés, el idioma por defecto. Angular manda «Abrir», «Buscar actualizaciones» y «Cerrar» al arrancar y al cambiar de
[idioma](../general/idiomas.md) (`set_tray_menu`), y el menú cambia sin crear otro icono. «Buscar actualizaciones» trae la ventana al frente y avisa a
Angular (`update-check-requested`), que [busca](../features/settings/actualizaciones.md#desde-la-bandeja). Sin bandeja, los dos
comandos no hacen nada.

En Windows, el clic izquierdo en el icono abre Nitu y el derecho, el menú (`windows/tray.rs`). En Linux no cambia.
