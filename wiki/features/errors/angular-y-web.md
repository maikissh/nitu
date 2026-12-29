---
description: "Errores de Angular, HTML, CSS y SCSS."
---

# Errores de Angular, HTML, CSS y SCSS

## Angular

**Todo el proyecto**

- Con Angular instalado en Nitu, en las configuraciones que tienen `@angular/compiler-cli` (en su carpeta o en una
  superior, sin salir del proyecto) se ejecuta `angular-errors.mjs` en lugar de `tsc`, con el Node de la persona.
- Usa el `@angular/compiler-cli` y el TypeScript del proyecto, da en una pasada los errores de TypeScript y los de
  plantilla, en `.html` y en línea, y no escribe nada en el proyecto. No es incremental.
- Solo errores, sin los avisos de Angular. Los códigos de Angular salen como `NG8002`.
- Lo demás es igual que con `tsc`: una configuración detrás de otra, se corta con sus hijos, solo archivos de dentro
  del proyecto y sin repetidos.
- Si un `package.json` declara `@angular/core` pero falta el compilador, se dice y esa configuración se comprueba
  con `tsc`.

**Lo abierto**

- El [servidor](servidor-de-lenguaje.md#servidor-de-lenguaje) de Angular mira los `.html` y los `.ts`. Un `.ts` está a la vez en el de
  TypeScript y en el de Angular; un `.html`, solo en el de Angular.
- Solo arranca si por encima del archivo, dentro del proyecto, hay `node_modules/@angular/core`.
- Usa el TypeScript del proyecto. Si es anterior a 5.0 o es el 7, el 6.0.3 de su paquete.

## HTML, CSS y SCSS

Se revisan en cualquier proyecto, sea o no de Angular y tenga o no `tsconfig.json`. Los hace un guion propio
(`web-errors.mjs`), con el Node de la persona y los [paquetes instalados](lenguajes.md#lenguajes-instalados).

| Archivo | Error (rojo) | Aviso (azul) |
| --- | --- | --- |
| `.html` | Etiqueta sin cerrar, mal anidada o cortada, cierre que sobra, bloque `@` mal escrito y atributo repetido | |
| `.css` | Falta una llave, un paréntesis, un `:`, unas comillas o el cierre de un comentario | Propiedad o valor que no existe |
| `.scss` | No compila | Propiedad o valor que no existe en el CSS que sale |

- **HTML:** vale para páginas sueltas, plantillas de Angular y de Thymeleaf. Se trata como plantilla de Angular si un
  `package.json` por encima declara `@angular/core` y no es una página entera (sin `<!doctype>` ni `<html>`). No se
  pide cerrar lo que HTML deja sin cerrar (`li`, `p`, `td`, `option`…).
- **SCSS:** se compila en memoria cada archivo que no empieza por `_`, con el `sass` del proyecto si lo tiene y si no
  con el de Nitu, y con los `includePaths` de `angular.json`. El error sale en el archivo donde está, aunque sea
  importado. Se traducen el import que no se encuentra, la variable, el mixin o la función sin definir y lo que
  falta; el resto sale con «Sass:» y el texto de Sass.
- **Idioma:** los mensajes salen en el [idioma](../../general/idiomas.md) activo y cambian al momento, en la lista y
  en el editor. Lo de otros programas va tal cual: el texto de Sass, y lo del analizador de HTML que Nitu no
  reconoce, tras «HTML mal escrito:».
- **Avisos:** en el `.scss` señalan su línea, y el que sale de un mixin usado muchas veces sale una vez. Ante la duda
  se calla: variables, funciones como `var()`, prefijos de navegador y lo que `css-tree` no conoce con seguridad.

**Todo el proyecto**

- Va después de `tsc`, sobre los archivos de los lenguajes instalados, sin `.git`, `node_modules` ni lo que git ignora.
- No escribe nada en el proyecto y se cancela como `tsc`.

**Lo abierto**

- Un [servidor](servidor-de-lenguaje.md#servidor-de-lenguaje) propio, el mismo guion en marcha. Uno por proyecto.
- Mira los `.html`, `.css` y `.scss` abiertos. Al escribir en un parcial (`_`), recompila lo que lo importa, con el
  texto sin guardar de los abiertos.
- En un `.html` de Angular, el fallo de estructura que ya da esta revisión no se repite con el de Angular (`NG5002`).
