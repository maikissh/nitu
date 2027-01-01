---
description: "Buscar, descargar e instalar versiones nuevas."
---

# actualizaciones

En `src-tauri/src/`, con `tauri-plugin-updater`. Qué se ve: [actualizaciones](../features/settings/actualizaciones.md).

| Fichero | Qué hace |
| --- | --- |
| `updates/commands.rs` | Los comandos, qué copia se puede actualizar sola, instalar, reiniciar e instalar al cerrar. |
| `updates/download.rs` | `Downloads`: en qué punto está la descarga, y sus bytes, en memoria. |

| Comando | Qué hace |
| --- | --- |
| `check_for_update` | Responde al día, sin versiones o versión nueva, con su número y si esta copia se actualiza sola (`selfUpdate`). |
| `download_update` | Descarga la versión encontrada y comprueba su firma. Una segunda llamada no descarga otra vez. |
| `read_update_download` | Por dónde va: parada, descargando, lista o fallida. |
| `install_update` | Instala lo descargado y reinicia. |

El avance llega a Angular con el evento `update-download`.

- La dirección de `latest.json` y la clave pública que comprueba las firmas van en `tauri.conf.json`, en
  `plugins.updater`. Angular no tiene permisos del plugin.
- Buscar tiene 15 s de tiempo límite, y la descarga se corta tras 30 s sin recibir datos.
- `ReleaseNotFound`, que es también cualquier respuesta de error del servidor, es «sin versiones».
- `download_update` se niega en las copias que no se actualizan solas.
- Se actualiza sola la copia del instalador NSIS y la de un AppImage (`bundle_type`). En el AppImage se exige además
  que `APPIMAGE` sea un archivo y que el ejecutable esté dentro de `APPDIR`: esas variables se heredan de otros
  AppImage.
- En macOS (`BundleType::App`, que también recibe un binario suelto) el ejecutable tiene que estar dentro de un
  `.app/Contents/MacOS`, fuera de `/Volumes` y de `AppTranslocation`, y se tiene que poder escribir en la app y en la
  carpeta que la contiene (`access`): al actualizar se mueve entera. Sin probar en un Mac.

## Reiniciar y salir

1. Angular guarda lo pendiente y llama a `install_update`.
2. Tras instalar, Rust pide salir como «Cerrar» en la bandeja (`quit-requested`), y la ventana guarda otra vez.
3. Al salir se [cierra todo](app.md#al-cerrar) y se reinicia. En un AppImage se vuelve a lanzar `$APPIMAGE` con el
   [entorno original](terminales.md#el-entorno-dentro-del-appimage).

El «Reiniciar» de la [barra de título](../features/settings/apariencia.md#barra-de-título) llama a `restart_app`, que sigue
desde el paso 2.

Al salir, una versión descargada se instala sin reabrir. En Linux, si se está instalando, se espera hasta 60 s.

## En Windows

El instalador termina la app desde la propia instalación (`on_before_exit`), en modo `passive`.

- Lo pendiente ya está guardado, porque Angular guarda antes de llamar.
- Las terminales y los servidores se cierran antes de arrancar el instalador. Si este no arranca, se reinicia la
  versión actual.

Probado el 2027-01-01 en Windows 11 con dos instaladores de Nitu Beta, una clave de prueba y un servidor local: firma
mala rechazada, «Reiniciar ahora» e instalar al cerrar. Sin probar con una versión publicada.
