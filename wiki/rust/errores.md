---
description: "Cómo devuelve Rust un error y cómo se convierte en frase, también los de HTML y estilos."
---

# errores

## Un código y sus datos

`src-tauri/src/system/failure.rs` tiene `Failure`, con todos los errores que devuelven los comandos. Rust no escribe
frases.

- La lista de códigos y los datos de cada uno están en la macro `failures!`. A Angular llega como
  `{ code, …datos }`, con el código y los datos en camelCase.
- Un dato puede ser otro error (`cause`): así una frase lleva otra dentro.
- Lo que dice el sistema u otro programa va tal cual, como `system` con su `detail` (`Failure::system`) o como dato
  de otro código.
- También viaja así lo que va dentro de una respuesta correcta: el aviso al empezar una issue, el tablero que no se
  enlaza o el proyecto de Java que no carga, entre otros.
- Para saber de qué error se trata se mira el código, nunca la frase: el nombre repetido al crear un archivo nuevo
  (`nameTaken`) o la duda de si una issue se ha creado (`leaves_doubt`, en `github_cli.rs`).

## La frase

La pone `failureText`, en `src/app/texts/failures.ts`: es el único sitio que convierte un error en frase, con los
textos de `failures.ts` de cada [idioma](../general/idiomas.md#los-textos). `failureCode` da el código de un error.

- Lo que no conoce lo muestra con `String(error)`.
- Quien lo recibe guarda el error tal cual y pone la frase al pintar, así cambia de idioma en pantalla.
- Un test de `failure.rs` falla si un código no tiene su texto en español o el texto no usa sus datos; que esté en
  inglés lo exige la compilación.

Lo que Rust solo escribe en la consola va en inglés y sin traducción.

## Errores de HTML, CSS y SCSS

`src-tauri/scripts/web-errors.mjs` tampoco escribe frases: cada [error](../features/errors/angular-y-web.md#html-css-y-scss)
lleva un `problem`, con su `code`, sus datos y, si está en otro archivo, `file`. Es igual al revisar el proyecto
y en el servidor de lo abierto, donde va en el `data` del diagnóstico. La frase la pone `problemMessage`, en
`src/app/texts/web-problems.ts`.
