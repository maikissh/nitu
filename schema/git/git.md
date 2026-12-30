# Git

Repositorio público en GitHub, `maikissh/nitu`. Trabaja una sola persona, desde varios ordenadores.

## Ramas

```text
develop ──(git flow-publish, solo si la persona lo decide)──▶ main
```

| Rama      | Para qué                                                | ¿Se trabaja en ella? |
| --------- | ------------------------------------------------------- | -------------------- |
| `develop` | Donde se implementa todo, siempre.                      | Sí                   |
| `main`    | Lo definitivo. Puede ir muy por detrás de `develop`.    | No, solo se publica  |

Las versiones de Nitu salen solo de `main`; en `develop` solo se desarrolla. Hasta la primera publicación, `main` es un commit sin archivos, que `git flow-publish` sustituye. Es la rama principal en GitHub: al clonar, `git switch develop`. No hay más ramas. Al empezar una tarea, antes de editar, ejecuta `git branch --show-current`: si no
estás en `develop`, avisa y no edites. Los comandos del flujo se niegan a ejecutarse fuera de `develop`
(salvo `issue-create` y `flow-publish`).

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
| `git issue-start N`                                      | Pasa la issue a In Progress y trae lo último de `origin/develop`.                                  |
| `git flow-commit`                                        | **Guardar el trabajo**: commits agrupados (ver abajo), trae `origin/develop` y sube `develop`.     |
| `git flow-update`                                        | Trae `origin/develop` (por ejemplo, lo subido desde otro equipo).                                  |
| `git issue-finish N`                                     | Lo de `flow-commit` y pasa la issue a Done y la cierra. No toca `main`.                            |
| `git flow-publish`                                       | `main` = `develop`. Es lo único que cambia `main`; se lanza cuando se quiere publicar.             |

`update` y `commit` llevan el prefijo `flow-` porque Git ignora un alias con el nombre de un comando suyo.

Las issues se crean en el Project **Nitu IDE - Issues** de `maikissh` (columnas Todo, In Progress y Done). No son
obligatorias para commitear: `flow-commit` funciona sin issue. Si hay conflicto al traer `origin/develop`, el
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

Todo, también `raw/`, `schema/`, `wiki/`, `CLAUDE.md` y `.claude/`, para trabajar entre ordenadores. No se suben las dependencias ni lo compilado (`node_modules/`, `dist/`, `src-tauri/target/`), ni archivos con claves (`.env`, `.claude/settings.local.json`).

El repositorio es público: antes de subir algo, comprobar que no lleva claves, contraseñas ni datos personales.

## Antes de cada commit

- [ ] Compila (`npm run build`) y los tests pasan (`npx ng test --watch=false`).
- [ ] `node scripts/check-styles.mjs` dice `OK`.
- [ ] La wiki refleja el cambio ([../update.md](../update.md)) y hay entrada en `wiki/log.md`.

## Publicar en `main`

Solo cuando la persona lo pida: `develop` compila, los tests pasan y `git flow-publish`. El agente no lo propone ni lo lanza por su cuenta.

## Mantenimiento del script

`node schema/git/scripts/test.mjs` prueba el flujo completo con Git real, un remoto local y un doble de
GitHub CLI. Tiene que imprimir `OK` después de cualquier cambio en `dev-flow.mjs` o `github.mjs`.
