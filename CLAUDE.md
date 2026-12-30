# Nitu — Native IDE for Terminal Users

IDE de escritorio, ligero y open source (GPL 3.0), para trabajar con agentes de código en terminales.  
Windows y Linux, con Tauri y Angular. Inspirado en Orca IDE.

## Estructura


| Carpeta    | Qué es                       | Quién la escribe                          |
| ---------- | ---------------------------- | ----------------------------------------- |
| `raw/`     | Fuentes: ideas, plan y marca | La persona. El agente, solo si se le pide |
| `wiki/`    | Lo que la app es y hace hoy  | El agente, según `schema/update.md`       |
| `schema/`  | Reglas de cómo se trabaja    | Se cambian solo con permiso               |
| `scripts/` | Comprobaciones automáticas   | El agente, con permiso                    |
| `docs/`    | Guías de instalación y uso   | El agente                                 |


## Qué leer

No lo leas todo: solo lo que necesite la tarea.


| Cuándo                                      | Qué                                                              |
| ------------------------------------------- | ---------------------------------------------------------------- |
| Siempre                                     | `wiki/index.md`, si ya existe (cómo seguir, en `schema/read.md`) |
| Para saber qué toca hacer                   | `raw/roadmap.md`                                                 |
| Antes de tocar Angular                      | `schema/arch/frontend.md`                                        |
| Para saber qué tecnologías y versiones hay  | `schema/arch/stack.md`                                           |
| Antes de crear algo                         | `schema/arch/naming.md` y `schema/arch/recipes.md`               |
| Antes de tocar estilos o un `.html`         | `schema/arch/styles.md`                                          |
| Cómo se organiza la wiki                    | `schema/arch/wiki.md`                                            |
| Colores y logo                              | `raw/statement.md`, «Marca»                                      |
| Ramas, commits e issues de este repositorio | `schema/git/git.md`                                              |
| Después de un cambio                        | `schema/update.md`                                               |


Los planes van en `agents-plan/`.  
  
Skills:   
`/do-plan` y `/do-plan-apply` para planificar y aplicar,   
`/do-program` para una tarea,  
`/do-create-issue` para issues.

## Cómo se hace un cambio

1. **Entender:** la wiki y, si no basta, `raw/`. Las dudas se preguntan antes de seguir.
2. **Decidir:** lo que no esté decidido se propone y se espera respuesta. También cualquier dependencia nueva.
3. **Implementar:** siguiendo `schema/arch/`.
4. **Documentar:** la wiki, con su índice y su registro.

## Reglas

1. **Solo lo que está en el roadmap.** Nada de extras.
2. **Una fase cada vez.** No se pasa a la siguiente sin que la persona la haya revisado y probado.
3. **Todo el estilo va en `src/styles/`.** En `src/app/` no hay estilos. Colores, medidas y letras salen de tokens.
4. **La parte en Rust es la mínima:** terminales, git, archivos, portapapeles, ortografía y servidores de lenguaje.
5. **Se desarrolla primero para Linux,** sin dar por hecho el sistema (rutas, terminales y atajos), para añadir Windows después.
6. **Se trabaja siempre en `develop`.** A `main` solo se pasa cuando la persona lo pida.
7. **Commits y push solo cuando se pidan**, con el flujo de `schema/git/git.md`.
8. **La persona es la única autora de los commits.** Nunca se añade `Co-Authored-By` ni ninguna otra mención al agente, ni en commits ni en PR.
9. **Se trabaja en español.** Todo texto que se añada o cambie en español se aplica también al inglés, en `src/app/texts/`.

## Antes de decir que algo está terminado

- Compila y los tests pasan.
- `node scripts/check-styles.mjs` dice `OK`, desde la raíz. No se cambia el script para que pase: se arregla el código.
- La lista de revisión de `schema/arch/recipes.md` no encuentra nada.
- Se ha probado en la app. Lo que no se haya podido probar (por ejemplo, en Windows), se dice.
- La wiki describe lo que hace el código.