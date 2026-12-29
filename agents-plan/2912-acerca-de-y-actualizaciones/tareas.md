---
description: Rehacer «Acerca de», actualizar Nitu con un clic y dejar preparada la publicación de versiones firmadas en GitHub.
---

# Acerca de y actualizaciones

Que «Acerca de» sea una pantalla cuidada y útil, y que «Buscar actualizaciones» quede hecho para que funcione en cuanto el repositorio sea público y haya versiones publicadas.

## Intención

«Acerca de», en Ajustes, son dos filas grises, un botón desactivado con «Próximamente» y una frase. La persona la ve vacía y fea. No enseña el logo ni lleva al proyecto, y no hay forma de saber si hay una versión nueva.

El repositorio es privado y será público cuando esté la versión de Windows y quizá la de Mac. La persona quiere tener todo programado antes, para que ese día baste con hacerlo público y publicar una versión. Por eso el plan incluye también los instaladores, la firma y el proceso que publica: sin ellos el botón no tendría nada que encontrar.

## Contexto

Leído el 29/12/2026. No se ha ejecutado nada. Lo marcado con (?) hay que comprobarlo al aplicarlo.

### Hoy, en el código

- El apartado está en `src/app/features/settings/components/settings-dialog/`: `settings-dialog.html:284-306` (`@case ('about')`) y `settings-dialog.ts:146-165` (nombre, versión y enlace del autor). «Aplicar» sale también en este apartado.
- «Buscar actualizaciones» es un `ntUpcomingSetting` desactivado. `settings-dialog.spec.ts:389-395` exige que lo esté.
- Otros apartados tienen componente propio en `features/settings/components/` (por ejemplo, `language-settings-list`).
- Textos: `src/app/texts/es/settings.ts:121-127` y `en/settings.ts:122-128`.
- Versión: solo en `package.json` (`0.1.0`). La leen `data/settings/about/app-version.ts` y `app-name.ts`.
- Piezas: `c-settings-group`, `c-setting-row`, `button[ntButton]`, `c-notice`, `openWebLink` (`data/terminals/session/web-links.ts`), logo en `/logo-n.svg`. El resplandor del logo y el lema están en `src/styles/s04_components/onboarding/_welcome-intro.scss`.
- La CSP no deja que Angular se conecte a internet: la red va por Rust.
- `lib.rs` cierra terminales, hooks y servidores en `RunEvent::Exit`.
- `tauri.conf.json` es Nitu Beta. `tauri.daily.conf.json`, encima, es Nitu. `npm run install:local` compila con `--no-bundle` y copia el binario a `~/.local/share/nitu-app/`.
- No hay `.github/`, etiquetas, versiones publicadas, `LICENSE` ni README. El repositorio es `maikissh/nitu`, privado, con `develop` como rama por defecto. `main` la crea `git flow-publish` la primera vez.
- La [fase 8](../2812-fase-8-windows/tareas.md) está a medias y también prevé un archivo en `.github/workflows/`, `checks.yml`. No se tocan sus tareas.

### El actualizador de Tauri

Fuentes: [plugin updater](https://v2.tauri.app/plugin/updater/), su [código](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/updater/src/updater.rs), [AppImage](https://v2.tauri.app/distribute/appimage/), [GitHub](https://v2.tauri.app/distribute/pipelines/github/) y [tauri-action](https://github.com/tauri-apps/tauri-action).

- Exige firmar cada versión con una clave propia. La pública va escrita en la configuración; la privada firma al compilar, con `TAURI_SIGNING_PRIVATE_KEY` y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Si se pierde la privada, las Nitu instaladas no se pueden actualizar.
- Lee `latest.json`, con versión, dirección y firma por sistema. Puede estar en `https://github.com/maikissh/nitu/releases/latest/download/latest.json`. Los borradores no cuentan como última versión.
- Un 404 da `ReleaseNotFound`, igual que cualquier otra respuesta que no sea correcta. Un fallo de red da otro error (`Reqwest`).
- No tiene tiempo límite si no se le pone.
- Si el binario no viene de un paquete, podría sobrescribirlo (?). Por eso Nitu no llega a instalar en ese caso.
- En Windows, la app se cierra sola al instalar.
- Un AppImage pesa más de 70 MB y solo funciona en sistemas con una glibc igual o más nueva que la de donde se compiló. Tauri recomienda compilarlo en Ubuntu 22.04.

## Antes de empezar: la persona

1. Crear la clave, con contraseña:

   ```bash
   npm run tauri signer generate -- -w ~/.tauri/nitu.key
   ```

2. Guardar copia de `~/.tauri/nitu.key` y de su contraseña fuera de este equipo y del repositorio.

El agente solo lee `~/.tauri/nitu.key.pub`. Nunca abre `nitu.key`. Sin la clave, la fase 1 se puede hacer; la 2, no.

Antes de publicar la primera versión, no para aplicar el plan, hay que crear en GitHub los secretos `TAURI_SIGNING_PRIVATE_KEY` (el contenido de `nitu.key`) y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.

## La pantalla

La de la fase 1, como quedó tras revisarla: está descrita en `wiki/features/settings/ventana.md` («Acerca de»). Las actualizaciones van en la tarjeta «Actualizaciones», con el botón a la derecha y la línea bajo el nombre.

| Momento | Botón | Línea bajo «Actualizaciones» |
| --- | --- | --- |
| Sin buscar | «Buscar» | |
| Buscando | «Buscando…», desactivado | |
| Al día | «Buscar» | «Tienes la última versión» |
| Sin versiones o repositorio privado | «Buscar» | «Todavía no hay versiones publicadas» |
| Hay una nueva | «Actualizar a 1.0.1» | |
| Hay una nueva, en copia local o Nitu Beta | «Ver la versión 1.0.1», abre GitHub | |
| Descargando | «Descargando… 40 %», desactivado | |
| Descargada | «Reiniciar ahora» | «Se instalará al cerrar Nitu» y, si hay terminales abiertas, «Reiniciar las cerrará» |
| Fallo al buscar | «Buscar» | «No se ha podido buscar» |
| Fallo al descargar o instalar | «Buscar» | «No se ha podido actualizar» |

Nitu busca al abrirse y una vez al día. Si hay versión nueva, sale un aviso dentro de Nitu que lleva a «Acerca de». Nada se descarga sin pulsar «Actualizar». Descargada, se reinicia en el momento o se deja: al cerrar Nitu del todo se instala sola.

## Tareas

Tres fases, en orden. Cada una deja la app compilando, con sus tests en verde y usable.

1. [Acerca de](tareas-001.md): la pantalla nueva, con «Buscar actualizaciones» todavía desactivado.
2. [Buscar y actualizar](tareas-002.md): el botón, completo, probado con versiones simuladas.
3. [Instaladores y publicación](tareas-003.md): AppImage y `.exe` firmados, y el proceso de GitHub que los publica.

Para todas:

- Textos en español e inglés. Estilos solo en `src/styles/`, con tokens.
- Sin commits ni push: los pide la persona. No se lanza ningún proceso de GitHub ni se cambia nada allí.
- Solo se cierran los procesos arrancados para probar, por su PID.
- «Comprobar» es `npm run build`, `npx ng test --watch=false`, `cargo test --manifest-path src-tauri/Cargo.toml`, `cargo clippy --manifest-path src-tauri/Cargo.toml`, `node scripts/check-styles.mjs` y la lista de revisión de `schema/arch/recipes.md`. Las pruebas pesadas, con tope de memoria de 2.500 MB.

## Decisiones

- **La actualización se programa ahora**, adelantando parte de la fase 10, y se anota en el roadmap. *Por qué:* que funcione en cuanto el repositorio sea público.
- **Un clic para descargar y otro para reiniciar.** *Por qué:* reiniciar cierra las terminales y los agentes que estén trabajando; la persona elige cuándo. *Candidata a ADR* (`wiki/features/settings/adr.md`).
- **Se busca al abrir, una vez al día y con el botón** (cambiado el 29/12/2026). *Por qué:* la persona quiere enterarse sin ir a buscarlo. *Candidata a ADR* (`settings`).
- **Lo descargado se instala al cerrar Nitu si no se ha reiniciado antes.** *Por qué:* se pidió con «Actualizar»; no hay que descargarlo otra vez. *Candidata a ADR* (`settings`).
- **Las copias que no vienen de un instalador nunca se actualizan solas:** buscan y abren la página de GitHub. *Por qué:* el actualizador podría sobrescribirlas. *Candidata a ADR* (`settings`).
- **En Linux, solo AppImage.** *Por qué:* vale para casi cualquier distribución y se actualiza sin contraseña. En Windows, el instalador `.exe` (NSIS). *Candidata a ADR* (`wiki/general/adr.md`).
- **Una sola dependencia nueva, `tauri-plugin-updater` en Rust.** Angular la usa con comandos de Nitu. *Por qué:* evita los paquetes de npm y el plugin de reinicio.
- **La clave de firma la crea y la guarda la persona.** *Por qué:* la privada no pasa por el agente. *Candidata a ADR* (`general`).
- **Publicar se lanza a mano sobre `main`, con la versión de `package.json`, y deja un borrador.** *Por qué:* la persona decide qué sale y cuándo. *Candidata a ADR* (`general`).
- **Se publica con `tauri-action`, fijada a una versión exacta.** *Por qué:* compila, firma y crea `latest.json`. Es una excepción a «solo acciones oficiales de GitHub» de la fase 8.
- **Sin versiones se dice «Todavía no hay versiones publicadas».** *Por qué:* es cierto tanto con el repositorio privado como sin versiones, y no parece un fallo.
- **«Datos técnicos» copia versión, sistema y arquitectura**, por ejemplo «Nitu 0.1.0 · Linux · x86_64». *Por qué:* basta para situar un fallo y no lleva nada personal.
- **«Hecho con» es una fila: «Tauri, Angular y Rust».**
- **Los enlaces al proyecto se ponen ya**, aunque a los demás les den 404 hasta que sea público.
- **«Acerca de» no lleva «Aplicar».** *Por qué:* no hay nada que guardar.

## Documentación

Al acabar cada fase, sus páginas, los `index.md` si cambia una `description` y `wiki/log.md`.

**Fase 1**
- `wiki/features/settings/ventana.md`: la fila «Acerca de», «Aplicar» y el enlace del autor.
- `wiki/features/settings/codigo.md`: el componente nuevo.
- `wiki/data/settings/about.md`: los ficheros nuevos.
- `wiki/design-system/`: las clases nuevas.
- `wiki/features/settings/pruebas.md`: lo probado.

**Fase 2**
- `raw/roadmap.md` (autorizado): un apartado propio, sin marcar, con «Buscar actualizaciones» y actualizar desde «Acerca de». Con el aviso automático.
- `schema/arch/stack.md`: `tauri-plugin-updater` y su versión.
- `wiki/features/settings/ventana.md`: los momentos del botón; «Buscar actualizaciones» sale de «Próximamente».
- `wiki/rust/app.md`, `wiki/data/settings/about.md` y `wiki/features/settings/codigo.md`: ficheros y comandos nuevos.
- `wiki/features/settings/pruebas.md` y `pendiente.md`: lo simulado y lo que falta por probar de verdad.
- ADR nuevos en `wiki/features/settings/adr.md`:
  - **2026-12-29** · Actualizar son dos clics: uno descarga y otro reinicia.
    *Por qué:* reiniciar cierra las terminales y los agentes que estén trabajando.
  - **2026-12-29** · Nitu busca actualizaciones al abrirse y una vez al día.
    *Por qué:* la persona quiere enterarse sin ir a buscarlo.
  - **2026-12-29** · Lo descargado se instala al cerrar Nitu.
    *Por qué:* ya se pidió, y así no hay que descargarlo otra vez.
  - **2026-12-29** · Nitu Beta y la copia de `install:local` no se actualizan solas: abren la página de la versión.
    *Por qué:* el actualizador podría sobrescribir un binario que no viene de un instalador.

**Fase 3**
- `raw/roadmap.md` (autorizado): en la fase 10, lo que queda hecho y lo que falta por probar.
- `wiki/general/apps-y-plataformas.md`: los instaladores y cómo se publica una versión.
- `wiki/rust/terminales.md` y `wiki/general/avisos.md`: el entorno dentro del AppImage.
- `docs/linux.md`: instalar y abrir el AppImage. `docs/windows.md`: el instalador, diciendo que está sin probar.
- `docs/publicar.md`, nueva: clave, secretos y pasos para publicar.
- ADR nuevos en `wiki/general/adr.md`:
  - **2026-12-29** · En Linux solo se publica AppImage.
    *Por qué:* vale para casi cualquier distribución y se actualiza sin contraseña.
  - **2026-12-29** · Las versiones se publican a mano desde `main` y salen en borrador.
    *Por qué:* la persona decide qué sale y cuándo.
  - **2026-12-29** · La clave privada que firma las versiones solo la tiene la persona.
    *Por qué:* quien la tenga puede publicar actualizaciones, y si se pierde nadie se puede actualizar.

## Dudas pendientes

Se resuelven al aplicar:

- Si al reiniciar se ejecuta el cierre de terminales y servidores, y si la instancia única deja abrir la nueva (fase 2).
- Si el entorno del AppImage llega a las terminales y qué variables hay que quitar (fase 3).

Límites conocidos:

- Si GitHub responde con un error suyo, también sale «Todavía no hay versiones publicadas»: el plugin no lo distingue de un 404.
- Una actualización real no se puede probar hasta que el repositorio sea público y haya dos versiones publicadas. El instalador de Windows no se puede probar en Linux.

## Descartado

- **Solo avisar y abrir la descarga** en las copias instaladas: la persona quiere actualizar con un clic.
- **Reiniciar sin avisar o preguntar en una ventana:** se prefiere elegir el momento con un segundo botón.
- **Ocultar el botón en las copias locales:** la persona no lo vería.
- **Decir «Tienes la última versión» sin haber podido comprobarlo:** no es cierto.
- **Paquetes de npm del actualizador y plugin de reinicio:** bastan comandos en Rust.
- **Script propio en vez de `tauri-action`:** más código que mantener.
- **Que el agente cree la clave:** la privada pasaría por la sesión.
- **Lista de dependencias con licencias o tarjeta de proyectos enlazados:** basta una fila.
- **Añadir distribución y escritorio a los datos técnicos:** hay que leerlos de forma distinta en cada sistema.
- **Diseño a dos columnas o sin tarjetas.**

## Fuera de alcance

- Paquetes `.deb` y `.rpm`.
- Instaladores y actualizaciones de Mac (fase 9).
- Hacer público el repositorio, revisar su historial y publicar la primera versión.
- README, archivo `LICENSE` y enlace a las novedades de cada versión.
- «Cambiar los atajos», que sigue en «Próximamente».
- Las tareas de la fase 8.
