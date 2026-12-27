# Git

El repositorio de Nitu, en GitHub, **privado** por ahora, en la cuenta `maikissh` (nombre por decidir: `nitu` o `nitu-ide`). Trabaja una sola persona, desde varios ordenadores.

## Ramas

La web vive en `gh-pages` y se implementa siempre ahí. La app vive en `develop` (con su `main`): desde la web
no se tocan. Las dos ramas no se mezclan.

Al empezar una tarea, antes de editar, ejecuta `git branch --show-current`: si no estás en `gh-pages`, avisa y
no edites. Los comandos del flujo se niegan a ejecutarse fuera de `gh-pages` (salvo `issue-create`).

## Flujo

Todo se hace con [scripts/dev-flow.mjs](scripts/dev-flow.mjs), a través de los alias de
[aliases.gitconfig](aliases.gitconfig). Se activan una vez por clon, desde la raíz:

```bash
git config --local include.path ../schema/git/aliases.gitconfig
```

Cada alias equivale a `node schema/git/scripts/dev-flow.mjs <subcomando>`, lanzado desde cualquier
carpeta. Al cambiar de ordenador hay que activarlos otra vez. Requiere Node y la CLI de GitHub (`gh`) con sesión iniciada y el permiso `project`.

| Alias                                                    | Qué hace                                                                                          |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `git issue-create "título" "descripción" [feature\|bug]` | Crea la issue (etiqueta `enhancement` o `bug` en GitHub), te la asigna y la pone en Todo.          |
| `git issue-start N`                                      | Pasa la issue a In Progress y trae lo último de `origin/gh-pages`.                                  |
| `git flow-commit`                                        | **Guardar el trabajo**: commits agrupados (ver abajo), trae `origin/gh-pages` y sube `gh-pages`.     |
| `git flow-update`                                        | Trae `origin/gh-pages` (por ejemplo, lo subido desde otro equipo).                                  |
| `git issue-finish N`                                     | Lo de `flow-commit` y pasa la issue a Done y la cierra.                            |

`update` y `commit` llevan el prefijo `flow-` porque Git ignora un alias con el nombre de un comando suyo.

Las issues se crean en el Project **nitu** de `maikissh` (columnas Todo, In Progress y Done). No son
obligatorias para commitear: `flow-commit` funciona sin issue. Si hay conflicto al traer `origin/gh-pages`, el
comando se para antes de subir nada: se resuelven los ficheros y se repite el mismo comando.

### Agrupar commits

`flow-commit` e `issue-finish` reciben por la entrada estándar un array JSON. Cada grupo es un commit:

```json
[{"message":"feat:add file tree","files":["src/app/.../file-tree.ts","src/app/.../file-tree.html"]},
 {"message":"test:cover file paths","files":["src/app/.../file-paths.spec.ts"]}]
```

Rutas relativas al repositorio, incluidos los ficheros nuevos y borrados. Cada fichero con cambios debe
estar en un grupo. Sin cambios sueltos (o al repetir tras un conflicto), se lanzan sin entrada.

## Commits

Los commits y los push se hacen **solo cuando el usuario lo pide**, con `git flow-commit`.

```text
type:title

Explanation (optional)
```

- Título y explicación en inglés, en imperativo y en minúsculas: `feat:add file tree`.
- Si el commit es de una issue, `type(#N):title`: `feat(#3):add file tree`.
- Un commit, un propósito. Si un cambio necesita «and» en el título, probablemente son dos.

| type       | Cuándo                                                        |
| ---------- | ------------------------------------------------------------- |
| `feat`     | Funcionalidad nueva.                                          |
| `fix`      | Arreglo de un error.                                          |
| `docs`     | Solo documentación.                                           |
| `style`    | Solo formato (tabuladores, espacios, puntos y comas…).        |
| `refactor` | Mejora del código sin cambiar lo que hace.                    |
| `test`     | Solo tests.                                                   |
| `chore`    | Build, dependencias, release.                                 |

Formato tomado de [logongas.es](https://logongas.es/doku.php?id=clase:daw:daw:tema01).

## Qué se sube

Todo, también `raw/`, `schema/`, `wiki/`, `CLAUDE.md` y `.claude/`, para trabajar entre ordenadores. No se suben las dependencias ni lo compilado (`node_modules/`, `dist/`), ni archivos con claves (`.env`, `.claude/settings.local.json`).

Antes de hacer público el repositorio hay que revisar todo lo subido, también el historial.

## Antes de cada commit

- [ ] Compila (`npm run build`) y los tests pasan (`npx ng test --watch=false`).
- [ ] `node scripts/check-styles.mjs` dice `OK`.
- [ ] La wiki refleja el cambio ([../update.md](../update.md)) y hay entrada en `wiki/log.md`.

## Publicar la web

La publica `.github/workflows/publicar-web.yml` al subir `gh-pages`, pero solo si la variable del repositorio
`PUBLICAR_WEB` vale `si`. Sin ella no hace nada. Para activarlo, en GitHub:

1. El repositorio tiene que ser público, o la cuenta tener GitHub Pro. La web queda pública en los dos casos.
2. *Settings → Pages → Source*: **GitHub Actions**.
3. *Settings → Environments → github-pages*: permitir la rama `gh-pages`.
4. *Settings → Secrets and variables → Actions → Variables*: crear `PUBLICAR_WEB` con el valor `si`.
5. Subir un cambio a `gh-pages`.

Quedará en `https://maikissh.github.io/nitu/`. Para dejar de publicar, borra la variable (la web ya publicada
sigue hasta que se desactive Pages).

## Mantenimiento del script

`node schema/git/scripts/test.mjs` prueba el flujo completo con Git real, un remoto local y un doble de
GitHub CLI. Tiene que imprimir `OK` después de cualquier cambio en `dev-flow.mjs` o `github.mjs`.
