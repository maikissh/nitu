# Frontend: Angular con SASS

Reglas del código Angular de Nitu.\
Las de estilos están en [styles.md](styles.md). Las cumple todo el código. Si una tarea necesita saltarse una, se pregunta antes.\
Los ejemplos usan un dominio inventado (`orders`, `products`). Se sustituye por el de Nitu.

## Índice

1. [Qué rellenar en cada proyecto](#qué-rellenar-en-cada-proyecto)
2. [Arquitectura](#arquitectura)
3. [Estilos](styles.md), [nombres](naming.md), [recetas](recipes.md) y [wiki](wiki.md), en sus propios archivos

## Qué rellenar en cada proyecto

| Qué                 | Para qué se usa                                                              | Valor en este proyecto |
| ------------------- | ---------------------------------------------------------------------------- | ---------------------- |
| Prefijo             | Selectores, tokens `--<prefijo>-sys-*` y `@keyframes` globales. Corto, en minúsculas | `nt` |
| Paleta              | Gamas de `$palette` y qué tono usa cada [función](styles.md#paleta-y-temas) en cada tema | «Marca» en `raw/statement.md`: blanco y negro, verde solo en detalles |
| Fuentes             | Las de texto, títulos y cifras (`body`, `display`, `numeric`) y su ancho     | Figtree (texto), JetBrains Mono (código y terminales), Liberation Mono (solo el título) |
| Features            | Las partes de la app: una carpeta en `features/` cada una                    | projects, files, editor, search, terminals, changes, errors, issues, settings |
| Dominios            | Las partes de los datos: una carpeta en `data/` cada una                     | projects, files, search, settings, terminals, issues |
| Almacenamiento      | Dónde se guardan los datos y con qué librería                                | JSON propio desde Rust, en la carpeta de datos de la app |
| Plataforma          | Solo web, o también móvil (y con qué se empaqueta)                           | Escritorio con Tauri: Windows y Linux |
| Idioma de la interfaz | El de los textos que ve el usuario                                         | Inglés (por defecto) y español, en `texts/` |
| Documentación       | Dónde se anota qué bloques, layouts y utilidades hay, y para qué es cada color. Aquí se llama **el catálogo** | `wiki/design-system/` (el catálogo) |

Las sombras de cada tema también se ajustan a la paleta ([Sombras](styles.md#sombras)).

---

## Arquitectura

Qué carpetas hay, qué va en cada una y quién puede importar a quién.

Las pantallas nuevas y la navegación se deciden a medida que se programa. Cuando se decidan, se añaden a estas reglas.

### Stack

Las tecnologías, sus versiones y su estado están en [stack.md](stack.md).

- Sin librería de UI (Angular Material, Ionic…): todos los componentes son propios. Una librería que da solo
  comportamiento, como `@angular/cdk` para arrastrar y soltar, no cuenta.
- No se añade una dependencia sin preguntar.

### Idea central

- **Interfaz propia con HTML nativo.** Se usan los elementos del navegador (`<dialog>`, `<button>`, `<input>` con su
  `inputmode`…) antes que reinventarlos.
- **Un solo estado.** `StoreState` guarda los datos en signals y es lo único que los escribe. Encima van servicios
  independientes, uno por tema (`SettingsStore`, `ProjectsStore`, `TabsStore`, `TerminalsStore` y `DraftsStore`, en
  `data/store/`). Cada componente inyecta solo los que usa, lee sus signals y llama a sus métodos; no toca el
  almacenamiento. `DataStore` solo carga al arrancar y escribe lo pendiente al cerrar. Solo `data-store.ts` y `store/`
  usan `StoreState`.
- **La lógica va fuera de los componentes:** los cálculos, en funciones puras, para poder probarlas.
  [Dónde va cada función](#dónde-va-cada-función) dice en qué carpeta.
- Si la app es móvil: móvil primero, `viewport-fit=cover`, `env(safe-area-inset-*)`, zonas táctiles de al menos 48 px y
  el botón «atrás» del sistema gestionado.

### Carpetas

```text
src/
├── index.html
├── main.ts
├── styles.scss              Entrada de los estilos globales.
├── styles/                  SASS global (ver Estilos).
└── app/
    ├── app.ts, app.html             Marco de la app (cabecera, página y navegación).
    ├── app.config.ts        Arranque: datos, tema y transiciones entre páginas.
    ├── app.routes.ts        Rutas: qué página abre cada URL.
    ├── data/                Los datos y sus reglas. Nada de interfaz.
    │   ├── data-store.ts    `DataStore`: la carga al arrancar y el cierre.
    │   ├── store/           El estado (`StoreState`) y un servicio por tema.
    │   ├── models.ts        Tipos de los datos guardados y en memoria.
    │   ├── <dominio>/       Una carpeta por dominio (orders/, products/, settings/).
    │   │   └── <grupo>/     Con varios temas, una carpeta por tema (settings/alerts/).
    │   ├── storage/         Datos iniciales y conversión entre lo guardado y la memoria.
    │   └── values/          Valores sueltos, que no saben de ningún dominio.
    │       ├── dates/       Fechas, periodos y sus textos.
    │       ├── color/       Colores.
    │       └── text/        Nombres, límites de caracteres e ids.
    ├── texts/               Los textos que ve el usuario. Usa signals de Angular.
    │   ├── texts.ts         El idioma activo y `texts`, los textos de ese idioma.
    │   ├── es/              La base: un archivo por parte de la app y un `index.ts` que los une.
    │   └── en/              Los mismos archivos, con el tipo de los de `es/`.
    ├── shared/              Interfaz que sirve en cualquier pantalla. Una carpeta por pieza.
    │   ├── app-header/, tab-bar/            Marco de la app.
    │   ├── button/, field/, select/         Controles.
    │   ├── dialog/, icon/                   Diálogo e iconos.
    │   └── theme/, reduce-motion/           Servicios.
    └── features/            Una carpeta por parte de la app.
        └── <feature>/
```

- Cuando una carpeta mezcla temas o pasa de 6 ficheros sin contar tests, se divide en carpetas por tema, con un nombre
  concreto (`logic/documents/`). En `settings/`, los grupos son las secciones de Ajustes. Puede pasar de 6, como
  excepción, si todos son de un solo tema (`texts/es/`, `texts/en/`). Cada test se mueve con su fichero.
- Un fichero que pasa de unas 500 líneas o hace dos cosas se divide por lo que hace cada parte.
- Se crean carpetas cuando tienen contenido. Los grupos de `values/` son los que hagan falta (por ejemplo, `numbers/`).
- Código en inglés: carpetas y ficheros en kebab-case, clases en PascalCase.
- Cada componente va en su propia carpeta `<name>/`.

### Servicios

- **Un servicio hace una sola cosa**, y su nombre la dice. Si hace dos, se divide.
- **Lo que usan varios va en una pieza aparte**, que cada uno llama: una función pura o, si guarda estado, otro servicio.
- El código se reparte inyectando piezas, no heredando clases.

### Dentro de una feature

Todas se ordenan igual. Cada una tiene solo las carpetas que necesita, y ningún fichero suelto en su raíz:

```text
features/<feature>/
├── pages/<page>/              Lo que abre app.routes.ts.
├── components/<component>/    Piezas de interfaz de la feature.
└── logic/                     Funciones y servicios que usan varias piezas de la feature (con carpetas por tema si crece).
```

- **Una página** es un componente que `app.routes.ts` carga con `loadComponent`. Como ningún componente, no tiene `.scss`: ver
  [Dónde va cada estilo](styles.md#dónde-va-cada-estilo).
- **Un componente va en la feature de la que habla**, aunque lo usen otras. La fila de un pedido (`order-row`) está en
  `orders/`, y otra feature la importa de ahí.
- **`shared/` no conoce el dominio.** Una pieza que recibe un `Order` o un `Product` va en su feature. Una que solo
  recibe un color o un texto puede estar en `shared/`.

### Iconos

Todos los iconos e imágenes de marca de la interfaz están en `public/icons/`, cada uno en su archivo y en la carpeta de
su uso. Para cambiar un dibujo se sustituye su archivo, sin tocar código.

| Carpeta | Qué lleva |
| --- | --- |
| `actions/` | Botones y menús: copiar, buscar, flechas, paneles… |
| `agents/` | Los logos de los agentes. |
| `app/` | El logo de Nitu. |
| `editor/` | La barra y el menú del editor. |
| `files/` | El árbol de archivos y las pestañas, por tipo de archivo. |
| `languages/` | Los lenguajes y frameworks que se instalan. |
| `projects/` | Los que se eligen para un proyecto. |
| `settings/` | Los apartados de Ajustes, con el nombre de su apartado. |
| `stack/` | Los de «Acerca de». |
| `status/` | Estados y avisos. |
| `tray/` | Las miniaturas del icono de la bandeja. |

- Un icono va en la carpeta de su uso principal, aunque se use en más sitios. Los apartados de Ajustes tienen los
  suyos, aunque el dibujo coincida con otro, para cambiarlos por separado.
- No se dibuja un `<svg>` en una plantilla: se añade el archivo y se usa `<nt-icon>` ([receta](recipes.md#receta-un-icono)).
- La excepción son los de la aplicación y la bandeja que empaqueta Tauri, en `src-tauri/icons/`.

### Quién puede importar a quién

| Quién importa                  | Puede importar                                                                       | Nunca                                  |
| ------------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------- |
| `app.*`                        | `data/`, `texts/`, `shared/` y `features/`. Las páginas, solo `app.routes.ts`        |                                        |
| `pages/` y `components/`       | `data/` menos `storage/`, `texts/`, `shared/`, y `components/` y `logic/` de cualquier feature | Una página, suya o de otra feature     |
| `logic/`                       | `data/` menos `storage/`, `texts/`, `shared/` y `logic/` de cualquier feature        | `pages/` ni `components/`              |
| `shared/`                      | Otras piezas de `shared/`, `data-store.ts`, `store/` (sin `StoreState`), `models.ts`, `values/` y `texts/`        | `features/` ni los dominios de `data/` |
| `data-store.ts` y `store/`     | Todo `data/` y `texts/`                                                              | `features/` ni `shared/`               |
| `data/<dominio>/` y `storage/` | `models.ts`, `values/`, `texts/` y otro dominio                                      | `data-store.ts`, `features/` ni `shared/` |
| `values/`                      | Otros ficheros de `values/`, `texts/` y los tipos de `models.ts`                     | Todo lo demás                          |
| `texts/`                       | Otros ficheros de `texts/` y los tipos de `models.ts`                                | Todo lo demás                          |
| `models.ts`                    | Nada                                                                                 | Todo                                   |

- La única excepción posible de `data/` hacia `shared/` es una lista sin nada de Angular que los datos necesiten para
  validar (por ejemplo, los nombres de icono que se pueden elegir). Se deja escrita como excepción.
- **Nadie importa la carpeta de una página**, tampoco las funciones que tiene al lado. Si otra pieza necesita una, la
  función [se mueve](recipes.md#receta-lógica-compartida).
- Dos ficheros no se importan el uno al otro.
- Nadie importa `app.*`, salvo `main.ts`.
- La librería de almacenamiento solo se importa en `data-store.ts` y `store/`. En `data/`, solo ellos usan Angular.
- `texts/` puede usar signals de Angular.
- Los tests siguen la misma tabla, con dos permisos más: preparar datos con `data/storage/` e importar la librería que
  sustituyen.

_Por qué:_ las dependencias van en un solo sentido, `features/` → `shared/` → `data/`. Así se puede cambiar una
pantalla sin romper los datos ni las demás pantallas.

### Dónde va cada función

Busca la primera fila que encaje:

| Qué hace la función                                                           | Dónde va                          | Ejemplo                               |
| ----------------------------------------------------------------------------- | --------------------------------- | ------------------------------------- |
| Lee o guarda los datos                                                        | `data/data-store.ts`              | `load`                                |
| Crea los datos iniciales o convierte lo guardado                              | `data/storage/`                   | `parseStoredData`                     |
| Pone una frase que ve el usuario                                              | `texts/es/` y `texts/en/`         | `moved`, con el nombre de lo movido   |
| Trata una fecha, un color o un texto, sin saber de qué es                     | `data/values/<grupo>/`            | `formatDate`, en `dates/`             |
| Cambia los datos, cumple una regla de la app o calcula algo de un dominio para varias features | `data/<dominio>/` | `totalFor`, en `orders/`              |
| Sirve a la interfaz de cualquier pantalla                                     | `shared/<pieza>/`                 | `isDialogUrl`, en `dialog/`           |
| Solo sirve a un componente o a una página                                     | Junto a él, en su carpeta         | `validateOrderForm`, junto a `order-form` |
| Sirve a varias piezas de una feature                                          | `logic/` de la feature            | `groupProducts`, en `products/`       |

- **Preparar los datos de un componente cuenta como servirle solo a él.** La función que calcula las barras de un
  gráfico va junto al gráfico, aunque la llame la página.
- **Una función empieza cerca y sube cuando hace falta.** Nace junto a su componente. Si la usa otra pieza de la
  feature, pasa a `logic/`. Si es un cálculo sobre los datos y lo usa otra feature, pasa a `data/<dominio>/`.
- Antes de escribir una función de fechas o textos, mira si ya está en `values/`.

### Datos

- **Los servicios de `store/` no deciden: guardan.** Cada cambio es una función pura de su dominio. Recibe los datos y
  devuelve los nuevos, o `null` si no son válidos. El servicio se la pasa a `StoreState.commit`, que guarda y después
  actualiza el signal.
- Hay un solo estado: los datos no se copian en otro sitio.
- Una función pura no crea ids ni mira qué día es hoy: se le pasan. Así el test siempre da lo mismo.
- Los datos guardados llevan un campo `version` para poder migrarlos.
- Fechas como texto ISO (`2026-10-15`), meses como `2026-10`.
- Campos en inglés (`createdAt`, `productId`).
- Lo que se carga o se importa se valida antes de sustituir los datos.

### Reglas comunes

- **Componentes:** standalone, `OnPush`, estado con signals, `input()` / `output()`, selector `<prefijo>-*`. Las
  páginas no llevan selector.
- **Tema:** claro, oscuro o «Sistema», que sigue al dispositivo. El usuario elige. Los colores salen de tokens, nunca a
  mano ([Paleta y temas](styles.md#paleta-y-temas)).
- **Sin comentarios:** el código no lleva comentarios ni documentación (`//`, `/** */`, `<!-- -->`), ni en `.ts`,
  `.html` o `.scss`, ni en los tests.

### Tests

Hay tests de la **lógica** (funciones puras y servicio de datos). Otros tipos se añaden cuando hagan falta. Cada test va
junto al fichero que prueba y se ejecuta con `ng test`.

---

---

---

---
