---
description: AppImage e instalador de Windows firmados, y el proceso de GitHub que los publica en borrador.
---

# Fase 3 · Instaladores y publicación

Deja todo listo para publicar: cuando el repositorio sea público, la persona lanza el proceso, revisa el borrador y lo publica.

- [ ] **Configuración de los instaladores.** Un archivo nuevo en `src-tauri/`, que se aplica encima de `tauri.daily.conf.json`, con `createUpdaterArtifacts` y los formatos AppImage y NSIS. NSIS instala solo para la persona, sin permisos de administrador.
  - `npm run tauri dev` y `npm run install:local` siguen igual y no piden la clave.
  - Está hecho cuando se crea un AppImage en este equipo, firmado con una clave de prueba de la carpeta temporal de la sesión. Con tope de memoria.

- [ ] **Terminales dentro del AppImage.** Un AppImage cambia variables de entorno (`LD_LIBRARY_PATH`, `PATH`, las de GTK y otras) que pueden llegar a las terminales, a los agentes y a los programas que lanza Nitu, y romperlos. Comparar `env` en una terminal de la copia normal y en una del AppImage.
  - Si llegan, dar a todos los procesos que lanza Nitu el entorno original, en una sola función. Mirar `pty.rs`, `github_cli.rs`, `language_server.rs`, `java_server.rs`, `language_packages.rs`, `type_errors.rs`, `changes.rs` y el abrir enlaces y carpetas.
  - Comprobar también `hook_messenger.rs`, que usa la ruta del propio ejecutable: dentro del AppImage es una carpeta temporal.
  - Está hecho cuando, en el AppImage, funcionan una shell, `git`, un agente con sus avisos, abrir un enlace y los errores de un proyecto. Con tests de la función.

- [ ] **Actualización completa en Linux.** Con dos AppImage de prueba, de versiones distintas, y un servidor local, comprobar el recorrido entero: buscar, descargar con porcentaje, cerrar y abrir Ajustes a mitad, aviso de terminales abiertas y reiniciar.
  - Se abre la versión nueva, con los datos intactos y sin procesos sueltos. Un archivo con la firma mal se rechaza y la app sigue como estaba.
  - Usa un identificador de prueba para no tocar los datos de Nitu ni de Nitu Beta. Las versiones, claves y direcciones de prueba no quedan en el repositorio.

- [ ] **Proceso de publicación.** Crear `.github/workflows/release.yml`, que solo se lanza a mano (`workflow_dispatch`) y se niega fuera de `main`.
  - Compila en `ubuntu-22.04` (AppImage) y `windows-latest` (NSIS), con los paquetes de `docs/linux.md`, Node 26, Rust estable y `npm ci`. Pasa los tests antes de publicar nada.
  - Usa `tauri-action` fijada al commit exacto de una versión publicada, con las dos configuraciones, la etiqueta `v` + versión de `package.json` y `releaseDraft: true`. Las demás acciones, solo de `actions/`.
  - Permiso `contents: write` solo en el trabajo que publica. Los secretos, solo en el paso que firma.
  - Si ya hay una versión publicada con esa etiqueta, se para antes de compilar.
  - Que los dos sistemas no creen dos borradores distintos ni pisen `latest.json`: comprobar en la documentación cómo lo resuelve `tauri-action`.
  - Está hecho cuando el YAML es válido. Que funcione en GitHub no se puede comprobar todavía: decirlo.

- [ ] **Guías.** Crear `docs/publicar.md`, corta: crear y guardar la clave, los dos secretos, subir la versión en `package.json`, `git flow-publish`, lanzar el proceso, revisar el borrador y publicarlo. Al final, qué probar con la primera y la segunda versión.
  - `docs/linux.md`: descargar el AppImage, darle permiso, abrirlo y actualizarlo. Convive con la copia de `install:local`, pero comparten identificador y datos, y no pueden estar abiertas a la vez.
  - `docs/windows.md`: el instalador, y que Windows avisará de que no está firmado con un certificado de pago.

- [ ] **Comprobar la fase 3.** Pasa todo lo de «Comprobar» del [plan](tareas.md#tareas), `npm run tauri dev` abre sin errores y `npm run install:local` termina bien. `git status` no enseña claves, instaladores ni archivos de prueba. Decir a la persona qué queda por probar cuando el repositorio sea público.
