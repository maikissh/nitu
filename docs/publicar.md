# Publicar una versión

> Todavía no hay versiones publicadas y el proceso no se ha lanzado nunca. No se publica ninguna hasta que Nitu esté en Linux, Windows y macOS; el proceso aún no compila macOS.

## 1. La clave de firma

Se crea una sola vez, con contraseña:

```sh
npm run tauri signer generate -- -w ~/.tauri/nitu.key
```

Guarda una copia de `~/.tauri/nitu.key` y de su contraseña fuera del equipo y del repositorio. Si se pierden, las Nitu instaladas no se podrán actualizar.

El contenido de `nitu.key.pub` va en `plugins.updater.pubkey`, en `src-tauri/tauri.conf.json`.

## 2. Los secretos

Ya están creados. Si hay que rehacerlos:

```sh
gh secret set TAURI_SIGNING_PRIVATE_KEY < ~/.tauri/nitu.key
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD
```

## 3. Publicar

1. En `develop`, sube la versión (la primera, `1.0.0`, ya está puesta):

   ```sh
   npm version 1.0.1 --no-git-tag-version
   ```

2. Guarda y sube el cambio con `git flow-commit` ([cómo](../schema/git/git.md#agrupar-commits)).
3. Pasa `develop` a `main`:

   ```sh
   git flow-publish
   ```

4. Lanza el proceso, en GitHub → «Actions» → «Publicar versión» → «Run workflow» sobre `main`, o con:

   ```sh
   gh workflow run release.yml --ref main
   ```

5. En «Releases», revisa el borrador: el AppImage, el instalador `.exe`, sus firmas `.sig` y `latest.json` con Linux y Windows.
6. Pulsa «Publish release».

## Si algo falla

- Si fallan los tests de Linux o de Windows, no se publica nada.
- Si falla la compilación de Windows, puede quedar un borrador solo con Linux: **no lo publiques**.
- Antes de relanzar después de cambiar `main`, borra el borrador.

## Qué probar

### Con la primera versión

- [Linux](linux.md#nitu-con-el-appimage): el AppImage abre; funcionan una shell, `git`, un agente y sus avisos, abrir un enlace y los errores de un proyecto.
- [Windows](windows.md#instalar-nitu), sin probar hasta ahora: el instalador, el acceso en el menú Inicio, que la app abre con todo lo anterior y que se puede desinstalar.
- «Ajustes» → «Acerca de» → «Buscar» dice «Tienes la última versión».

### Con la segunda

Con la primera instalada, en Linux y en Windows:

- Sale el aviso de versión nueva.
- «Actualizar» descarga con porcentaje.
- «Reiniciar ahora» avisa si hay terminales abiertas y abre la versión nueva, con los datos intactos.
- Sin reiniciar, al cerrar Nitu del todo se instala sola.
- Nitu Beta y la copia de `install:local`, si tienen una versión anterior, solo ofrecen abrir la página.
