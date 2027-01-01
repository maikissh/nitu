---
description: "Cambios, git init y worktrees, e issues con gh."
---

# git-y-github

En `src-tauri/src/`.
| Fichero | Qué hace |
| --- | --- |
| `changes.rs` | Lista de cambios, diff y crear el repositorio. |
| `repository.rs` | La raíz y la rama. |
| `worktrees.rs` | Listar los worktrees y las ramas, y crear y borrar worktrees. |
| `worktree_include.rs` | Copiar a un worktree nuevo lo que diga [`.worktreeinclude`](../features/projects/worktrees.md#worktreeinclude). |
| `github_cli.rs` | Buscar y ejecutar `gh`. |
| `issues.rs` | Issues, tableros, crear, empezar y terminar. |

## Rutas y Windows

- Las rutas que se pasan a git salen de `folders::real`, sin `\\?\` ([Windows](windows.md#rutas)).
- En Windows, crear y borrar worktrees y `git status` llevan `-c core.longpaths=true`, orden a orden.
- En Windows, la comparación de un archivo con lo de git (`git diff --no-index`) lleva `--ignore-cr-at-eol`: con
  `core.autocrlf` salían como cambiadas todas las líneas. Lo ignorado se compara sin distinguir mayúsculas.
- `gh` y los `.cmd` se lanzan como en [Windows](windows.md#cmd).

## En macOS

Todas las órdenes de git salen de `git_command` (`changes.rs`), que en macOS usa `macos/git.rs`.

- `git`, y lo que él lance (hooks, `git-lfs`), se busca en el `PATH` de la persona: abierta desde el Dock, Nitu no tiene
  el de Homebrew.
- El `/usr/bin/git` de Apple sin sus herramientas solo pide instalarlas: cuenta como que falta `git` y no se ejecuta.
- El `git` encontrado y el `PATH` se guardan hasta reiniciar Nitu mientras ese `git` exista. Si falta, se vuelve a
  buscar pasados 30 s.

## Crear el repositorio

`git_init` (`changes.rs`) ejecuta `git init --quiet` en la carpeta.

- No pasa rama inicial ni crea archivos: vale lo que la persona tenga configurado en Git.
- Si la carpeta ya está en un repositorio, no hace nada y va bien.
- Sus [errores](errores.md): `folderMissing`, `programMissing` (sin `git`) y `createFailed`, con lo que dice git.

## Worktrees

`git_worktrees` (`worktrees.rs`) lee `git worktree list --porcelain -z`, que pide Git 2.36 o más nuevo. De cada
worktree da la carpeta que se abre, su raíz, la rama, el commit corto, si es el original, el motivo si está bloqueado
y si falta.

- El original es el primero de la lista. Un submódulo no es un worktree, y un repositorio `bare` no sale.
- La carpeta que se abre es la misma subcarpeta que la del proyecto, o la raíz si no existe.
- Con `known`, las rutas que Nitu tiene guardadas, responde con ellas aunque pasen por enlaces simbólicos.
- Sin `git` o fuera de un repositorio, la lista sale vacía. Si Git falla, es un [error](errores.md) (`gitRunFailed`),
  para no dar nada por desaparecido. Con un Git anterior a 2.36 queda, por tanto, una sola tarjeta.

## Crear un worktree

- `git_branches` da las ramas locales y las remotas ya descargadas, en qué worktree está abierta cada local, la actual
  del original y la carpeta `.worktrees`. Sin Git, sin repositorio o sin commits, lo dice en la respuesta.
- `git_add_worktree` ejecuta `git worktree add --quiet`: con rama nueva, `--no-track -b`, para que no siga a una base
  remota; desde una rama solo remota, `--track -b`; con una local, sin `-b`. Sin límite de tiempo.
- El nombre se valida con `git check-ref-format --branch`, y ninguna rama puede pasar por una opción de Git.
- Si falla, quita la carpeta, la rama y la carpeta `.worktrees` que haya creado él.
- [Errores](errores.md): `repositoryWithoutCommits`, `branchNameInvalid`, `branchExists`, `branchInUse`, `branchGone`
  (la rama elegida ya no está), `folderExists` y `worktreeFailed`, con lo que dicen las líneas `fatal:` y `error:` de
  Git.

## Borrar un worktree

`git_remove_worktree` ejecuta `git worktree remove`, con `--force` solo si se pide. Antes comprueba que la carpeta es
un worktree enlazado de ese repositorio.

- No borra el original ni otra carpeta (`notAWorktree`), uno bloqueado (`worktreeLocked`) ni uno que tenga dentro
  otro worktree o los datos del repositorio (`worktreeHoldsRepository`).
- Los archivos nuevos cuentan como cambios aunque Git esté configurado para no enseñarlos.
- Si Git falla pero la carpeta ya no está, va bien. Si no, `worktreeNotRemoved`.
- En Windows, antes de llamar a git se comprueba que la carpeta no está en uso, renombrándola a `.nitu-closing` y
  devolviéndole su nombre (`folderInUse`). Si Nitu se corta entre los dos pasos, al listar los worktrees se recupera.
- En Windows nunca sigue una unión ni un enlace: lo que hay detrás no se toca. Lo que git deje de la carpeta lo borra
  Nitu, y si el borrado se queda a medias se restaura el registro del worktree para poder repetirlo.
- `git_worktree_has_submodules` dice si tiene submódulos con datos: Git solo borra entonces con `--force`.

