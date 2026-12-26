# Web de Nitu

Página web **informativa** de Nitu, el IDE de escritorio para trabajar con agentes de código en terminales.
Cuenta qué es y cómo instalarlo. No es la app: el código de la app está en la rama `develop`.

Está hecha con Angular y vive en la rama `gh-pages`.

## Estructura


| Carpeta    | Qué es                                | Quién la escribe                          |
| ---------- | ------------------------------------- | ----------------------------------------- |
| `raw/`     | Fuentes: ideas, plan y marca de Nitu  | La persona. El agente, solo si se le pide |
| `wiki/`    | Lo que la web es y cuenta hoy         | El agente, según `schema/update.md`       |
| `schema/`  | Reglas de cómo se trabaja             | Se cambian solo con permiso               |
| `scripts/` | Comprobaciones automáticas            | El agente, con permiso                    |
| `src/`     | La web                                | El agente                                 |
| `public/`  | Letras, logo y capturas               | El agente                                 |


## Qué leer

No lo leas todo: solo lo que necesite la tarea.


| Cuándo                                      | Qué                                                |
| ------------------------------------------- | -------------------------------------------------- |
| Siempre                                     | `wiki/index.md` (cómo seguir, en `schema/read.md`) |
| Para contar algo de la app                  | Lo de `develop` (ver abajo)                        |
| Antes de tocar Angular                      | `schema/arch/frontend.md`                          |
| Para saber qué tecnologías y versiones hay  | `schema/arch/stack.md`                             |
| Antes de crear algo                         | `schema/arch/naming.md` y `schema/arch/recipes.md` |
| Antes de tocar estilos o un `.html`         | `schema/arch/styles.md`                            |
| Colores y logo                              | `raw/marca/`                                       |
| Ramas, commits e issues                     | `schema/git/git.md`                                |
| Después de un cambio                        | `schema/update.md`                                 |


`raw/` es una copia de la de `develop`. Su roadmap es el de la app: no dice qué hacer en la web.

Los planes van en `agents-plan/`.

Skills:
`/do-plan` y `/do-plan-apply` para planificar y aplicar,
`/do-program` para una tarea,
`/do-create-issue` para issues.

## Lo que se cuenta en la web

La web presenta la app **completa**, como será con el roadmap terminado, no solo lo que hace hoy. Para saber
qué es Nitu, sin cambiar de rama:

```bash
git show develop:raw/roadmap.md
git show develop:raw/novedades.md
git show develop:wiki/index.md
git show develop:wiki/features/terminals/index.md
git show develop:docs/linux.md
```

- Se anuncia lo del roadmap, sin marcarlo como «próximamente». No se inventa nada fuera de él.
- Se cuenta que está para Linux, Windows y macOS.
- Se destaca lo que Nitu hace distinto (`raw/novedades.md`), **sin nombrar a Orca ni compararse**. La única mención es la de «Sobre este proyecto», como inspiración.
- Las guías son cortas: instalar y los fallos que más afectan. Los comandos de Linux salen de `docs/linux.md`
  de `develop`; si allí cambian, se cambian aquí. Windows y macOS muestran un error 500 hasta que la persona pida sus guías.
- Textos en español, claros, con un tono profesional y sin exagerar.

## Cómo se hace un cambio

1. **Entender:** la wiki y, si no basta, la de `develop` o `raw/`. Las dudas se preguntan antes de seguir.
2. **Decidir:** lo que no esté decidido se propone y se espera respuesta. También cualquier dependencia nueva.
3. **Implementar:** siguiendo `schema/arch/`.
4. **Documentar:** la wiki, con su índice y su registro.

## Reglas

1. **Solo lo que pida la persona.** Nada de extras.
2. **Todo el estilo va en `src/styles/`.** En `src/app/` no hay estilos. Colores, medidas y letras salen de tokens.
3. **La web es estática:** sin servidor, sin analíticas y sin cargar nada de otros dominios.
4. **Se trabaja siempre en `gh-pages`.** No se toca `develop` ni `main` desde aquí.
5. **Commits y push solo cuando se pidan**, con el flujo de `schema/git/git.md`.
6. **La persona es la única autora de los commits.** Nunca se añade `Co-Authored-By` ni ninguna otra mención al agente, ni en commits ni en PR.

## Antes de decir que algo está terminado

- `npm run build` compila y `npx ng test --watch=false` pasa.
- `node scripts/check-styles.mjs` dice `OK`, desde la raíz. No se cambia el script para que pase: se arregla el código.
- La lista de revisión de `schema/arch/recipes.md` no encuentra nada.
- Se ha mirado en el navegador, en claro, en oscuro y en estrecho. Lo que no se haya podido probar, se dice.
- La wiki describe lo que hace el código.
