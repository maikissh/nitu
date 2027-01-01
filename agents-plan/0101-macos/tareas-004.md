---
description: Paquete de Mac, scripts de curl para Mac y Linux, actualización y prueba de arranque en GitHub.
---

# Fase 4 · Instalar y actualizar

Deja listo todo para que, al publicar, Nitu se instale con una orden en Mac y en Linux y se actualice sola en Mac.

Antes de empezar: si ya hay resultado de GitHub en Mac de la fase 3 y falla, arreglarlo primero.

- [✅] Configurar el paquete de macOS en Tauri.
  - En `src-tauri/tauri.release.conf.json`, añadir `app` a `targets` (`["appimage", "nsis"]`), sin `dmg`. Con
    `createUpdaterArtifacts` sale el `.app.tar.gz` firmado para el actualizador.
  - Firma ad hoc (`bundle.macOS.signingIdentity: "-"`) y `minimumSystemVersion` `14.0`. Los iconos `.icns` ya existen.
  - Hecho cuando la configuración es válida y `npm run install:local` sigue funcionando en Linux.
- [✅] Actualizar Nitu sola en macOS (`src-tauri/src/updates.rs`).
  - `can_self_update` (`:55-62`) solo admite Windows y AppImage. Añadir la app de macOS, si se ejecuta desde un `.app` que se
    puede escribir. No, si macOS la ejecuta desde una ruta temporal (`AppTranslocation`) o desde un disco montado.
  - Repasar `install_on_quit` y `restart_nitu` (`:143-215`), que en macOS seguirían el camino de Linux: se instala al salir y
    se vuelve a abrir la nueva.
  - Hecho cuando hay tests de cada caso y los de Linux y Windows siguen igual.
- [✅] Escribir `scripts/install/install-macos.sh`.
  - `sh` POSIX, todo dentro de una función que se llama en la última línea, para que una descarga cortada no ejecute nada.
  - Comprueba que es macOS 14 o posterior y el tipo de procesador; con Rosetta (`sysctl.proc_translated`) elige Apple Silicon.
  - Si Nitu está abierta, pide cerrarla y para sin cambiar nada. No confundirla con Nitu Beta.
  - Baja `SHA256SUMS` y el `.app.tar.gz` de la última release, por HTTPS y a una carpeta temporal que borra al acabar. Saca el
    nombre del archivo de `SHA256SUMS` y comprueba su suma con `shasum -a 256`.
  - Instala en `/Applications` o, sin permiso de escritura, en `~/Applications`. Si ya hay una en una de las dos, usa esa.
    Nunca usa `sudo`. La anterior se conserva hasta que la nueva está en su sitio, y vuelve si algo falla.
  - No quita marcas de cuarentena. Una variable de entorno permite instalar desde una carpeta local, para las pruebas.
  - Mensajes cortos, en español si el sistema está en español y, si no, en inglés. Dice dónde ha quedado. No menciona Unstable.
  - Hecho cuando `sh -n` no da errores y se han probado en Linux, con programas simulados, los casos de versión antigua, Nitu
    abierta, suma incorrecta y sin permiso.
- [✅] Escribir `scripts/install/install-linux.sh`, con la misma estructura y reglas que el de Mac.
  - Solo x86_64; en otro procesador lo dice y para.
  - Deja el AppImage en `~/.local/share/nitu-app/`, ejecutable, con su icono y `~/.local/share/applications/nitu.desktop`, los
    mismos nombres que `scripts/install-local.mjs`: leerlo antes, para que solo haya una Nitu en el menú. Si había una copia
    de `install:local`, la sustituye.
  - El `.desktop` apunta al AppImage, con un nombre fijo sin versión, para que siga valiendo cuando Nitu se actualice sola.
    Comprobar que `install:local` también sustituye bien a la del script.
  - Comprobar si el AppImage necesita FUSE. Si falta, decir qué instalar; no instalarlo.
  - Hecho cuando se ha probado en Linux con una carpeta personal temporal (`HOME` y `XDG_DATA_HOME`), sin tocar la Nitu de
    diario: instalar, reinstalar, suma incorrecta y Nitu abierta.
- [✅] Publicar macOS y los scripts en `.github/workflows/release.yml`.
  - Añadir las dos máquinas Mac a la matriz de `publish`, con el mismo `tauri-action` y los mismos secretos. Sigue de uno en
    uno (`max-parallel: 1`), para que `latest.json` acabe con todos los sistemas.
  - Después, un trabajo que baje lo que hay en el borrador, cree `SHA256SUMS` y lo suba con `install-macos.sh` e
    `install-linux.sh`. Permisos mínimos y acciones fijadas por su hash, como las demás.
  - Las notas del borrador dicen que la versión de macOS es Unstable.
  - Hecho cuando el YAML es válido, y se repasa que los nombres que buscan los scripts son los que genera `tauri-action`.
- [✅] Instalar y abrir Nitu en las máquinas Mac de GitHub antes de publicar.
  - En `release.yml`, tras compilar en cada Mac y **antes de subir nada al borrador**: instalar con `install-macos.sh` desde los
    archivos locales, comprobar la firma (`codesign --verify --deep --strict`), abrir Nitu, esperar y comprobar que sigue
    abierta. Guardar una captura y los registros como artefacto.
  - Si se cierra sola o no arranca, no se publica. Si GitHub no deja hacer la captura, avisa pero no falla.
  - Que se pueda lanzar también a mano sobre `develop`, sin publicar, sin secretos de firma y sin subir nada a las releases:
    así se prueba antes del día de la release.
  - Hecho cuando el YAML es válido y está explicado a la persona cómo lanzarlo y dónde ver la captura.
- [✅] Comprobar que todo funciona.
  - Las mismas órdenes que en la fase 1 pasan en Linux. El AppImage de prueba se instala con `install-linux.sh` en una carpeta
    personal temporal y se abre, con sus datos aparte.
  - Repasar los dos scripts con `shellcheck` si está instalado.
  - Decir a la persona que hace falta un push y lanzar a mano la prueba de Mac, y revisar con ella la captura.
