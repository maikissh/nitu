# Cómo se lee la wiki

## Orden de lectura

Se baja de índice en índice, solo por la rama de la tarea:

1. **`wiki/index.md`**: las secciones.
2. **El `index.md` de la sección** (`features/<feature>/`, `data/`, `shared/`, `rust/`…): la lista de sus páginas.
3. **Solo las páginas que la tarea necesite.** Cómo está ordenada la wiki: [`arch/wiki.md`](arch/wiki.md).

Mientras la wiki esté vacía o no cubra algo, la fuente es `raw/roadmap.md`.

No leas la wiki entera. Antes de cambiar una feature, lee su `adr.md`.

## Qué fuente manda

| Si no coinciden…  | Manda     | Y además                                                  |
| ----------------- | --------- | --------------------------------------------------------- |
| Código y wiki     | El código | Avisa y corrige la wiki (`schema/update.md`).             |
| Wiki y `raw/`     | La wiki   | La wiki recoge las decisiones actuales del proyecto.      |
| Código y `schema/`| `schema/` | El código está mal. Avisa al usuario antes de arreglarlo. |

Si algo no está en la wiki, búscalo en `raw/` y en el código. `raw/statement.md` explica qué es la app a las personas: solo se lee su apartado «Marca». Si lo que encuentras sirve
para más tareas, ingrésalo en la wiki.

## Buscar sin abrir páginas

Cada página lleva en su frontmatter una `description` que dice qué contiene.

```bash
# Qué contiene cada página
grep -r "^description:" wiki/

# Últimos cambios de la wiki
grep "^## \[" wiki/log.md | head -10
```
