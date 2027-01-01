---
description: "Qué es la web, sus rutas, cómo se compila y decisiones globales."
---

# La web de Nitu

Página informativa de Nitu, un IDE de escritorio ligero para trabajar con agentes de código en terminales.
Stack: [schema/arch/stack.md](../schema/arch/stack.md). Estilos: [design-system.md](design-system.md).

| Ruta | Qué es |
| --- | --- |
| `#/` | [Portada](features/home/index.md) |
| `#/linux`, `#/windows`, `#/macos` | [Guías](features/guides/index.md) |

Cualquier otra ruta lleva a la portada.

`npm start` la sirve en `localhost:4200`. `npm run build` pasa `check-styles` y la deja en
`dist/nitu-web/browser/`.

## Idiomas

Inglés por defecto y español, con un botón en la cabecera. `Language` (`shared/language/`) guarda la elección en
el navegador; cada pantalla tiene sus textos en un `*.texts.ts` al lado. Las capturas también cambian con el idioma.

## Decisiones

- **2027-01-01** · La web está en inglés y en español, con inglés por defecto y sin librería de traducción.
  *Por qué:* la persona pidió el botón e inglés por defecto.
- **2026-12-26** · La web es una app de Angular, con las mismas reglas y comprobaciones que la app.
  *Por qué:* lo pidió la persona, para desarrollar las dos igual.
- **2026-12-26** · Rutas con `#` y `<base href="./">`.
  *Por qué:* un alojamiento estático la sirve desde cualquier carpeta sin configurar nada.

- **2026-12-27** · La web presenta la app completa (roadmap terminado) en las tres plataformas, sin nombrar a Orca.
  *Por qué:* lo decidió la persona.
- **2026-12-27** · Una sola página con scroll, con composiciones a izquierda y derecha en vez de todo centrado.
  *Por qué:* la persona quiere que sea vistosa e intuitiva.

## Publicación

Publicada en <https://maikissh.github.io/nitu/>; cada subida a `gh-pages` la actualiza
([cómo funciona](../schema/git/git.md#publicar-la-web)).
