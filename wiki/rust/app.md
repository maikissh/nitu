---
description: "Arranque, cierre, ventana, menú de macOS, bandeja, datos y letras."
---

# app

En `src-tauri/src/`.
| Fichero | Qué hace |
| --- | --- |
| `main.rs` | Entrada del programa. Con `--nitu-hook`, solo [el mensajero](../features/terminals/conexion.md#el-mensajero), antes de cargar Tauri. |
| `lib.rs` | `run`: plugins, comandos registrados, [la ventana](#la-ventana) y lo que se hace al salir. En un AppImage, antes [protege sus archivos abiertos](terminales.md#el-entorno-dentro-del-appimage). |
| `closing.rs` | `close_everything`: lo que se cierra al salir o antes de instalar. |
| `tray.rs` | El icono de la bandeja, el que se elige en Ajustes (`set_tray_icon`), y su menú. |
| `app_menu.rs` | [El menú de macOS](#el-menú-de-macos) (`set_app_menu`). |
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

## El menú de macOS

Solo en macOS: en Linux y Windows se dibujaría dentro de la ventana.

| Menú | Opciones |
| --- | --- |
| Nitu (el nombre de la app) | «Acerca de», «Ajustes…», «Ocultar» y «Salir» (`⌘Q`) |
| Edición | Deshacer, cortar, copiar, pegar y seleccionar todo. Sin él, `⌘C` y `⌘V` no llegan a la página |
| Ventana | Minimizar y zoom |

- No lleva `⌘W`, que lo atiende Nitu, ni otros atajos que la persona pueda cambiar.
- Se crea en inglés y Angular manda los textos al arrancar y al cambiar de idioma.
- «Acerca de» y «Ajustes…» traen la ventana y avisan a Angular (`about-requested`, `settings-requested`). No actúan en
  la primera apertura ni con otro diálogo delante. Con Ajustes ya abierto, «Acerca de» busca actualizaciones.
- «Salir» hace lo mismo que el de la bandeja, así que antes guarda.

## El Dock y la salida en macOS

- Pulsar el icono del Dock vuelve a mostrar la ventana escondida.
- **Límite:** salir desde el Dock o apagar el Mac no garantiza que se guarde lo pendiente. La página no recibe aviso:
  `tao` no implementa `applicationShouldTerminate`. Sí se ejecuta lo de [al cerrar](#al-cerrar).

## La bandeja

En macOS es el icono de la barra de menús, y su opción de cerrar dice «Salir de Nitu».

El menú se crea en inglés, el idioma por defecto. Angular manda «Abrir», «Buscar actualizaciones» y «Cerrar» al arrancar y al cambiar de
[idioma](../general/idiomas.md) (`set_tray_menu`), y el menú cambia sin crear otro icono. «Buscar actualizaciones» trae la ventana al frente y avisa a
Angular (`update-check-requested`), que [busca](../features/settings/actualizaciones.md#desde-la-bandeja). Sin bandeja, los dos
comandos no hacen nada.

En Windows, el clic izquierdo en el icono abre Nitu y el derecho, el menú (`windows/window/tray.rs`). En Linux no cambia.
