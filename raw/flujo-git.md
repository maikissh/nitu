# Nitu — Flujo de issues y git

Sacado de `temp/schema/git/` (proyecto DUNA) y adaptado. Lo marcado con "por confirmar" no está decidido.

## Lo que hace el flujo original

| Paso | Qué hace |
|---|---|
| Crear | Issue con título, descripción y tipo (`feature` = etiqueta `enhancement`, o `bug`), asignada a quien la crea, en **Todo**. |
| Empezar | Exige que no haya cambios sin commit, pasa a **In Progress** y trae lo último de `origin/develop`. |
| Guardar | Commits agrupados, trae `origin/develop` y sube `develop`. |
| Terminar | Guardar, pasar a **Done** y cerrar la issue. No toca `main`. |
| Publicar | `main` avanza hasta `develop`. |

Si hay conflicto al traer cambios, se para antes de subir nada.

Commits: `tipo:título`, o `tipo(#N):título` si son de una issue. Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`. En inglés, en imperativo y en minúsculas.

## Lo que hace Nitu (por ahora)

Solo tres botones:

- **Crear:** la issue, asignada a quien la crea, en Todo.
- **Empezar:** pasa a In Progress y abre un agente con la issue ya escrita.
- **Terminar:** pasa a Done y la cierra.

Nitu no hace commits, merges ni push: eso se sigue haciendo en la terminal. Publicar tampoco entra.

Configurable por proyecto: el nombre del tablero (`issues`).

Propuesta (por confirmar): hacerlo por dentro llamando a `gh`, sin copiar los scripts a cada repo ni depender de Node.
