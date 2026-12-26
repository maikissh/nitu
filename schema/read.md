# Cómo se lee la wiki

## Orden de lectura

1. **`wiki/index.md`**: el catálogo. Cada página con una línea que dice qué contiene.
2. **`wiki/overview.md`**: qué es la web y las decisiones que afectan a todo. El stack está en
   [`schema/arch/stack.md`](arch/stack.md).
3. **`wiki/features/<feature>/index.md`**: una feature en una página (qué hace, pantallas, modelo de
   datos, «Decisiones»). Se crea cuando la feature existe.
4. **`wiki/features/<feature>/<pantalla>.md`**: el detalle de una pantalla, solo si la tarea la toca.

Lo que se cuenta de la app se comprueba en la wiki de `develop`: `git show develop:wiki/index.md`.

No leas la wiki entera. Baja solo hasta donde necesite la tarea. Antes de cambiar una feature, lee
entera su página (sobre todo «Decisiones»).

## Qué fuente manda

| Si no coinciden…  | Manda     | Y además                                                  |
| ----------------- | --------- | --------------------------------------------------------- |
| Código y wiki     | El código | Avisa y corrige la wiki (`schema/update.md`).             |
| Wiki y `raw/`     | La wiki   | La wiki recoge las decisiones actuales del proyecto.      |
| Código y `schema/`| `schema/` | El código está mal. Avisa al usuario antes de arreglarlo. |

Si algo no está en la wiki, búscalo en el código, en la wiki de `develop` y en `raw/`. `raw/bruto.md` es la idea original y no se lee. Si lo que encuentras sirve
para más tareas, ingrésalo en la wiki.

## Buscar sin abrir páginas

Cada página lleva en su frontmatter una `description` que dice qué contiene.

```bash
# Qué contiene cada página
grep -r "^description:" wiki/

# Últimos cambios de la wiki
grep "^## \[" wiki/log.md | head -10
```
