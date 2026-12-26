# Cómo se escribe la wiki

La wiki la mantiene el agente. El usuario da decisiones; el agente las convierte en páginas y las
mantiene al día con el código. La wiki crece a medida que se avanza: no se escribe nada por adelantado.

## Estructura

```text
wiki/
├── index.md              Catálogo: todas las páginas, una línea cada una.
├── log.md                Registro de cambios. Solo se añade, nunca se reescribe.
├── overview.md           Qué es la web, enlace al stack y decisiones globales.
└── features/
    └── <feature>/        Una zona de la web (la misma que su carpeta en src/app/features/).
        ├── index.md      La feature en una página, con su sección «Decisiones» (los ADR).
        └── <pantalla>.md Una página por pantalla, cuando haga falta.
```

- Una página de feature se crea cuando la feature tiene algo que contar, no antes.
- Si hace falta otro tipo de página (glosario, sistema de diseño…), se propone: es un cambio de schema.

## Un dato, un sitio

Cada dato se escribe en un solo sitio. Si está en dos, acaban diciendo cosas distintas.

| Dato                                  | Dónde se escribe                                      |
| ------------------------------------- | ----------------------------------------------------- |
| De qué va una página                  | Su `description`, y la misma frase en `wiki/index.md`.|
| Qué hace una feature y sus pantallas  | `wiki/features/<feature>/index.md`.                   |
| Decisiones de una feature (ADR)       | La sección «Decisiones» de su `index.md`.             |
| Qué es la web                         | `wiki/overview.md`.                                   |
| El stack y sus versiones              | [`schema/arch/stack.md`](arch/stack.md).              |
| Decisiones que afectan a todo el código | `schema/arch/`, con aprobación del usuario.     |
| Qué clases y tokens de estilos existen| `wiki/design-system.md`, el catálogo.                 |
| Cuándo y qué cambió                   | `wiki/log.md`. Es el histórico de la wiki.|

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

## Qué lleva una página de feature

En el `index.md`: qué hace, pantallas y rutas, datos que toca, reglas de
negocio, «Decisiones» (los ADR) y «Pendiente». Solo lo que exista o esté decidido.

## Cuándo se escribe

### Tras un cambio de código

La wiki tiene que describir lo que hace el código ahora: página de la feature, `overview.md` si cambia
algo global, y `index.md` / `log.md`.

### Al revisar

Cuando el usuario lo pida, comprueba:

- [ ] Cada página tiene `description`, y es la misma frase que su línea de `wiki/index.md`.
- [ ] `wiki/index.md` lista todas las páginas y ninguna que no exista.
- [ ] Ningún enlace apunta a un fichero que no existe.
- [ ] No hay contradicciones entre páginas ni con `schema/arch/`.

Informa de lo que encuentres y arregla lo que se deduzca sin dudas; lo demás, pregúntalo.

## Siempre, en cualquier escritura

1. Actualiza `wiki/index.md` si has creado, renombrado o borrado una página, o si ha cambiado una
   `description`.
2. Añade una entrada al principio de `wiki/log.md`:

   ```markdown
   ## [2026-12-23] update | terminals: split-view
   - Qué ha cambiado, en una o dos líneas.
   ```

   Tipos: `ingest` (fuente nueva), `update` (cambio de código), `lint` (revisión) y `schema` (cambio de
   reglas aprobado).

## Decisiones

Los ADR son la sección «Decisiones» del `index.md` de cada feature, con una línea por decisión vigente:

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
