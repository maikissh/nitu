---
description: El botón que busca, descarga e instala una versión nueva, probado con versiones simuladas.
---

# Fase 2 · Buscar y actualizar

Deja «Buscar actualizaciones» funcionando entero, con los momentos de la tabla del [plan](tareas.md#la-pantalla). Hoy responderá «Todavía no hay versiones publicadas».

- [✅] **Plugin y clave pública.** Comprobar que existe `~/.tauri/nitu.key.pub`; si no, parar y pedir a la persona que siga «Antes de empezar» del [plan](tareas.md#antes-de-empezar-la-persona). No abrir `nitu.key`.
  - Añadir `tauri-plugin-updater` a `Cargo.toml` con versión exacta, la compatible con el Tauri del proyecto, y registrarlo en `lib.rs`.
  - En `tauri.conf.json`, la clave pública y la dirección `https://github.com/maikissh/nitu/releases/latest/download/latest.json`. En Windows, instalación en modo `passive`.
  - No añadir permisos del plugin a `capabilities/`: Angular no lo usa directamente.
  - Está hecho cuando la app compila y arranca.

- [✅] **Buscar, en Rust.** Un módulo nuevo en `src-tauri/src/` con un comando que consulta y responde: al día, sin versiones, o versión nueva con su número y si esta copia se puede actualizar sola.
  - `ReleaseNotFound` es «sin versiones». Lo demás es un fallo, con su código en `failure.rs` y su texto en `texts/{es,en}/failures.ts`.
  - Con tiempo límite para buscar, porque el plugin no lo pone.
  - La copia se puede actualizar sola solo si viene de un AppImage o del instalador de Windows. Comprobar en la documentación cómo lo dice Tauri (`bundle_type` y la variable `APPIMAGE`). Ante la duda, no se puede.
  - Está hecho cuando hay tests de cada respuesta y de que una copia sin instalador nunca se da por actualizable.

- [✅] **Descargar, en Rust.** Un comando que descarga la versión encontrada, comprueba su firma y la guarda lista para instalar, avisando del porcentaje. Si no se sabe el tamaño, sin porcentaje.
  - El estado vive en Rust: la descarga sigue aunque se cierre Ajustes, y otro comando dice por dónde va. Dos clics seguidos no lanzan dos descargas.
  - Se niega en las copias que no se actualizan solas, aunque Angular lo pida.
  - Está hecho cuando hay tests del estado y de la negativa.

- [✅] **Instalar y reiniciar, en Rust.** Un comando que instala lo descargado y reinicia Nitu.
  - Antes de salir se cierra lo mismo que en `RunEvent::Exit` de `lib.rs`, escrito en una sola función. En Windows el plugin termina la app por su cuenta: usar su aviso previo a la salida (`on_before_exit`).
  - Comprobar que la nueva se abre aunque haya instancia única (`tauri-plugin-single-instance`) y que no se pierden los datos ni las pestañas que Nitu recupera al reabrir.
  - Si instalar falla, Nitu sigue abierta y no se han cerrado las terminales. En Windows puede no ser posible: si es así, decirlo.
  - Está hecho cuando compila en Linux y hay test de la función de cierre.

- [✅] **Instalar al cerrar, en Rust.** Si hay una versión descargada y Nitu se cierra del todo (no al esconderla en la bandeja), se instala sin volver a abrirla. Comprobar en la documentación del plugin cómo se hace en Linux y en Windows. Si instalar falla, Nitu se cierra igual. Está hecho cuando hay tests de que solo pasa con algo descargado.

- [✅] **Buscar sola y avisar.** Al abrir Nitu y cada 24 horas mientras siga abierta. Solo avisa si hay versión nueva: un aviso dentro de Nitu, en los dos idiomas, que se puede cerrar y que lleva a «Acerca de». Los fallos de la búsqueda automática no se enseñan. No se descarga nada. Está hecho cuando hay tests del aviso, de a dónde lleva y de que sin versión nueva no sale.

- [✅] **Datos en Angular.** En `src/app/data/settings/about/`, las llamadas a esos comandos y el estado de la actualización, compartido para que se conserve al cerrar y abrir Ajustes. Saber si hay terminales abiertas, con lo que ya exista en `data/terminals/`. Está hecho cuando hay tests con `mockIPC` de cada momento de la tabla.

- [✅] **El botón.** Activar el botón de la tarjeta «Actualizaciones» y poner la línea bajo el nombre, con los textos de la tabla en los dos idiomas.
  - La línea se anuncia al lector de pantalla y el foco no se pierde al cambiar el botón. El porcentaje no se anuncia a cada paso.
  - «Ver la versión X» abre `https://github.com/maikissh/nitu/releases/latest`.
  - El sitio de la línea se reserva: la tarjeta no salta.
  - Cambiar el test que exigía que estuviera desactivado.
  - Está hecho cuando los tests cubren todos los momentos.

- [✅] **Prueba simulada.** Con un servidor local temporal y una clave de prueba, ambos en la carpeta temporal de la sesión, comprobar en Nitu Beta: sin versiones, al día, versión nueva que abre GitHub y sin conexión. Las direcciones y claves de prueba se pasan con una configuración aparte (`--config`) y no quedan en el repositorio. Descargar e instalar de verdad se prueba en la fase 3, con un AppImage.

- [✅] **Comprobar la fase 2.** Pasa todo lo de «Comprobar» del [plan](tareas.md#tareas). En `npm run tauri dev`, sin configuración de prueba, el botón dice «Todavía no hay versiones publicadas», y se ve bien en claro, en oscuro y en los dos idiomas.
