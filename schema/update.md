# Cómo se escribe la wiki

La wiki la mantiene el agente. El usuario da decisiones; el agente las convierte en páginas y las
mantiene al día con el código. La wiki crece a medida que se avanza: no se escribe nada por adelantado.

## Estructura

Qué carpetas y ficheros tiene la wiki, y qué lleva cada uno: [`arch/wiki.md`](arch/wiki.md). Un `index.md` solo
enumera. Una página se crea cuando hay algo que contar, no antes. Otro tipo de página se propone: es un cambio de schema.

## Un dato, un sitio

Cada dato se escribe en un solo sitio. Si está en dos, acaban diciendo cosas distintas.

| Dato                                    | Dónde se escribe                                        |
| --------------------------------------- | ------------------------------------------------------- |
| De qué va una página                    | Su `description`, y la misma frase en el `index.md` de su carpeta. |
| Qué hace una feature                    | `wiki/features/<feature>/<tema>.md`.                    |
| Qué hace cada fichero de código         | Su página de `features/`, `data/`, `shared/` o `rust/`. |
| Decisiones de una feature (ADR)         | Su `adr.md`.                                            |
| Pruebas y medidas                       | Su `pruebas.md`.                                        |
| Qué es la app                           | `wiki/general/`.                                        |
| El stack y sus versiones                | [`schema/arch/stack.md`](arch/stack.md).                |
| Decisiones que afectan a todo el código | `schema/arch/`, con aprobación del usuario.             |
| Qué clases y tokens de estilos existen  | `wiki/design-system/`, el catálogo.                     |
| Cuándo y qué cambió                     | `wiki/log.md`. Es el histórico de la wiki.              |

## Frontmatter

Todas las páginas, salvo `wiki/index.md` y `wiki/log.md`, empiezan con un frontmatter que solo lleva su
`description`:

```markdown
---
description: "Terminales: abrir varias y lanzar agentes."
---
```

- Una frase que dice qué contiene la página. Es la misma que en `wiki/index.md`.
- Tiene que ser YAML válido: si la frase lleva `: ` o empieza por `` ` ``, va entre comillas dobles.
- No se añaden más claves.

## Cuándo se escribe

### Tras un cambio de código

La wiki tiene que describir lo que hace el código ahora: las páginas afectadas (también las de ficheros
creados, movidos o borrados), los `index.md` de sus carpetas y `log.md`.

### Al revisar

Cuando el usuario lo pida, comprueba:

- [ ] Cada página tiene `description`, y es la misma frase que su línea en el `index.md` de su carpeta.
- [ ] Cada `index.md` lista todo lo de su carpeta, nada que no exista y ningún contenido.
- [ ] Cada fichero de código aparece en la página que le toca.
- [ ] Ningún enlace apunta a un fichero que no existe.
- [ ] No hay contradicciones entre páginas ni con `schema/arch/`.

Informa de lo que encuentres y arregla lo que se deduzca sin dudas; lo demás, pregúntalo.

## Siempre, en cualquier escritura

1. Actualiza el `index.md` de la carpeta si has creado, renombrado o borrado una página, o si ha cambiado una
   `description`.
2. Añade una entrada al principio de `wiki/log.md`:

   ```markdown
   ## [2026-12-23] update | terminals: split-view
   - Qué ha cambiado, en una o dos líneas.
   ```

   Tipos: `ingest` (fuente nueva), `update` (cambio de código), `lint` (revisión) y `schema` (cambio de
   reglas aprobado).

## Decisiones

Los ADR van en el `adr.md` de cada carpeta, con una entrada por decisión vigente:

```markdown
- **2026-12-23** · La app no hace commits ni push.
  *Por qué:* cada persona tiene su flujo y se hacen en la terminal.
```

- Solo es ADR lo que condiciona cambios futuros o lo descartado que no hay que volver a probar. Lo obvio o
  lo que solo vale para una tarea no se apunta.
- Si una decisión deja de valer, se reescribe o se borra; el historial queda en `log.md`.
- Las decisiones que afectan a todo el código (o algo raro que el usuario quiera modificar) van a
  `schema/arch/`, y solo cuando el usuario lo autorice.

## Estilo

- Español claro, frases cortas. Tablas para estados; listas para reglas.
- La wiki describe el presente. Lo que deja de ser cierto se corrige o se borra, no se tacha.
- Nombres de código entre comillas invertidas y tal cual aparecen en el código.
- Enlaces relativos entre páginas. Nunca copies el contenido de otra página: enlázala.
- Nombres de fichero en minúsculas y kebab-case.
