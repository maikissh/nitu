# Stack

Las tecnologías de la web de Nitu y su estado. Es el único sitio donde se detallan: el resto enlaza aquí.
Son las mismas versiones que usa la app en `develop`.

| Tecnología | Versión | Para qué se usa | Estado |
| --- | --- | --- | --- |
| Angular (`@angular/core`, `common`, `compiler`, `platform-browser`, `compiler-cli`) | 22.3.4 | La web, con componentes standalone | Decidido (Angular 22) |
| `@angular/router` | 22.3.4 | Portada y guías | Decidido |
| `rxjs`, `tslib` | 7.8.2, 2.8.1 | Los necesita Angular | Decidido |
| SASS | la que trae `@angular/build` | Estilos | Decidido |
| `@angular/build`, `@angular/cli` | 22.3.2 | Compilar y `ng test` | Decidido |
| TypeScript (`typescript`) | 6.0.3 | Lenguaje | Decidido |
| Vitest (`vitest`) | 5.1.2 | Tests (`ng test`) | Decidido |
| `jsdom` | 31.3.0 | DOM de los tests | Decidido |

Requisitos para compilar: Node `^22.22.3`, `^24.15.0` o `>=26`.
