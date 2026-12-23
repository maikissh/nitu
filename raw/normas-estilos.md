# Nitu — Normas de estilos

Base: `temp/schema/frontend/styles.md` (DUNA), con una diferencia: **ningún componente tiene estilos propios**.

## Regla

Todo el estilo de la aplicación vive en `src/styles/`. En `src/app/` no hay `.scss`, `.css`, `styleUrl`, `styles` ni `style=""`. Sin excepciones para componentes, tampoco `:host`.

## Carpetas

| Carpeta | Qué va |
|---|---|
| `s01_utilities/` | Valores (paleta, temas, escalas) y mixins |
| `s02_vendor/` | Librerías de terceros (CodeMirror, xterm.js) |
| `s03_base/` | Tokens de sistema, reset, fuentes, animaciones |
| `s04_components/` | Bloques `c-`, incluidos los de cada componente Angular |
| `s05_layouts/` | Colocación `l-` |
| `s06_global/` | Utilidades `g--` |

## Cómo se hace cumplir

- Angular configurado para que `ng generate` no cree `.scss`.
- Una comprobación automática que falla si hay estilos en `src/app/`, o colores y medidas escritos a mano fuera de los tokens.
- El agente la ejecuta antes de dar una tarea por terminada.

## A tener en cuenta

- CodeMirror y xterm.js reciben parte de sus colores desde TypeScript: ahí se usan los tokens, nunca un color escrito a mano.
