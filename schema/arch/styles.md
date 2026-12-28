# Estilos: SASS

Reglas de estilos de Nitu. El código Angular está en [frontend.md](frontend.md).

Dónde va cada estilo y cómo se escribe. Siguen el sistema de diseño de los apuntes de logongas.es (carpetas, BEM,
tokens, globales y layouts). Las diferencias están [al final de este apartado](#en-qué-se-aparta-de-logongas).

## Dónde va cada estilo

Es lo primero que se decide. Busca la primera fila que encaje:

| Lo que quieres escribir                                          | Dónde va                                         |
| ---------------------------------------------------------------- | ------------------------------------------------ |
| Un **valor**: color, medida, tiempo, sombra…                     | `s01_utilities/_variables.scss`                  |
| Un mixin o una función de SASS                                   | `s01_utilities/_mixins.scss`                     |
| Estilos para las clases de una **librería de terceros**          | `s02_vendor/`                                    |
| Un token de sistema, el reset, una fuente o una animación global | `s03_base/`                                      |
| Un **bloque sin componente Angular** (tarjeta, etiqueta…)        | `s04_components/<grupo>/`, clase `c-`            |
| **Colocación**: márgenes de página, columnas, separación         | `s05_layouts/`, clase `l-`                       |
| **Una sola propiedad** en una etiqueta                           | `s06_global/`, clase `g--`                       |
| El estilo de un **componente Angular**                           | `s04_components/<grupo>/_<name>.scss`            |

**En `src/app/` no hay `.scss`, `.css`, `styleUrl`, `styles` ni `style=""`.** Sin excepciones, tampoco `:host`.

Una página es lo que carga `app.routes.ts`. Se monta en su `.html` con componentes y con clases `c-`, `l-` y `g--`.
No lleva estilos propios.

**Correcto:** la página usa piezas que ya existen.

```html
<section class="c-card">
  <h2 class="c-heading">Issues abiertas</h2>
  <p class="g--color-text-secondary">Todavía no hay issues.</p>
</section>
```

**Incorrecto:** se crea un `.scss` para la página y vuelve a escribir una tarjeta.

```scss
.dashboard {
  &__summary {
    padding: var(--nt-sys-space-4);
    border-radius: var(--nt-sys-radius-6);
    background: var(--nt-sys-color-surface-raised);
  }
}
```

_Por qué:_ si cada página tiene sus estilos, la misma tarjeta acaba escrita varias veces y para cambiarla hay que
buscarlas todas.

## Cuando una página necesita algo propio

Por este orden. Se pasa al siguiente solo si el anterior no basta:

1. **Usa lo que hay:** un componente, un `c-`, un `l-` o una `g--`.
2. **Amplía lo que hay:** un modificador en un bloque o un layout, o una familia más de `g--`.
3. **Crea un `c-` o un `l-`**, si es una pieza que se entiende fuera de esa página.
4. **Crea un componente Angular** en `components/` de su feature, si la pieza tiene comportamiento. Sus estilos van en
   `s04_components/<grupo>/`.

Ningún componente puede usar `:host`. Los márgenes y el `display` se los da un layout:

```ts
@Component({
  templateUrl: './order-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page' },
})
```

## Librerías que se pintan desde TypeScript

CodeMirror y xterm.js reciben parte de sus colores y letras desde TypeScript. Se leen de los tokens `--nt-sys-*`; nunca se escribe un color o una medida a mano. Sus clases se estilan en `s02_vendor/`. Al cambiar de tema hay que volver a leerlos.

## Árbol de estilos

```text
src/styles/
├── s01_utilities/    _variables.scss (paleta, temas y escalas) y _mixins.scss.
├── s02_vendor/       Un fichero por cada uso de una librería (_drag-and-drop.scss).
├── s03_base/         _system-tokens.scss, _reset.scss, _typography.scss (@font-face) y _motion.scss.
├── s04_components/   Bloques, en una carpeta por grupo (ver abajo).
├── s05_layouts/      l-*: colocación.
└── s06_global/       g--*: _g-spacing, _g-typography, _g-box y _g-color.
```

- Cada carpeta tiene un `_index.scss` que hace `@forward` de sus ficheros. Un fichero nuevo se añade ahí.
- En `s04_components/` no hay ficheros sueltos. Cada bloque va en su grupo:

| Grupo | Qué lleva |
| --- | --- |
| `controls/` | Lo que se pulsa, se escribe o se elige, y los iconos. |
| `content/` | Piezas que presentan contenido: paneles, títulos, avisos, vacíos. |
| `overlays/` | Lo que va por encima o entre zonas: diálogos, menús, tiradores. |
| `onboarding/` | La primera apertura. |
| `<feature>/` | Lo de esa feature, con el nombre de su carpeta en `features/`. |

  El `_index.scss` de `s04_components/` carga los grupos en ese orden: los generales antes que las features.
- `s01_utilities` no emite CSS: solo variables, mixins y funciones de SASS.
- Un fichero de `s02_vendor` se llama por su función, no por la librería.
- No se crean ficheros vacíos, salvo los `_index.scss`.

## `styles.scss`

- Se usa `@use`, nunca `@import`.
- Orden: `s01_utilities` como `u`, `s02_vendor` como `vendor` y `s03`…`s06` en orden.
- Un fichero que necesita mapas o mixins hace `@use '../s01_utilities' as u;`. Para leer un token de sistema no hace
  falta ningún `@use`.

## Orden de `_variables.scss`

Es un único fichero. Como el código no lleva comentarios, las secciones se reconocen por este orden, por el nombre de
los mapas y por una línea en blanco entre ellos:

| Nº | Sección           | Mapas                                                                         |
| -- | ----------------- | ----------------------------------------------------------------------------- |
| 1  | Paleta            | `$palette`                                                                    |
| 2  | Temas             | `$colors-white`, `$colors-dark`                                               |
| 3  | Tipografía        | `$font-family`, `$font-stretch`, `$font-weight`, `$font-size`, `$line-height` |
| 4  | Espacios          | `$space`                                                                      |
| 5  | Tamaños           | `$size`                                                                       |
| 6  | Bordes y radios   | `$border-width`, `$radius`                                                    |
| 7  | Sombras           | `$shadow-white`, `$shadow-dark`                                               |
| 8  | Opacidad y tintes | `$opacity`, `$tint`                                                           |
| 9  | Movimiento        | `$duration`, `$easing`, `$scale`                                              |
| 10 | Capas             | `$layer`                                                                      |
| 11 | Breakpoints       | `$breakpoints`                                                                |

## Orden de `_motion.scss`

1. `@keyframes`.
2. Transición entre páginas.
3. Otras transiciones globales del proyecto.
4. Cambio de tema.
5. Reducir animaciones.

Aquí solo van los `@keyframes` que usa más de un sitio, con prefijo `nt-`. Los de un único componente van en su
fichero de `s04_components/`.

## Escalas

Si un valor no está en una escala, no se usa. Si de verdad hace falta, [se añade a su
escala](recipes.md#receta-un-valor-nuevo-de-una-escala).

Cada mapa se convierte en tokens de sistema: `--nt-sys-<escala>-<clave>`. Por ejemplo, `$space` da
`--nt-sys-space-4`.

| Mapa                            | Claves                                                   | Valor                                                             |
| ------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------- |
| `$space`                        | 0-16                                                     | N × 4 px                                                          |
| `$size`                         | 0-20, 24, 30, 40, 44, 52, 56, 64, 80, 96, 120, 160, 216  | N × 4 px                                                          |
| `$size`                         | `screen`                                                 | `100dvh`                                                          |
| `$font-size`                    | 1-18                                                     | 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48, 72, 128 px |
| `$line-height`                  | 1-7                                                      | 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6                                   |
| `$font-weight`                  | `regular`, `medium`, `semibold`                          | 400, 500, 600                                                     |
| `$font-family`                  | `body`, `display`, `numeric`                             | Texto, títulos y cifras; las demás, intro |
| `$font-stretch`                 | `display`                                                | El ancho de la fuente de títulos (100 % es el normal)             |
| `$radius`                       | 0-8, `full`                                              | 0, 2, 4, 6, 8, 12, 16, 20, 24 px; `full` = 9999px                 |
| `$border-width`                 | 0-4                                                      | N px                                                              |
| `$opacity`                      | 0-10                                                     | N × 0.1                                                           |
| `$tint`                         | 0-20                                                     | N × 5 %                                                           |
| `$scale`                        | 0-10                                                     | 0.90 + N × 0.01                                                   |
| `$duration`                     | 0-10                                                     | N × 100 ms                                                        |
| `$easing`                       | `standard`, `gentle`, `out`                              | Dos curvas propias; `out` = `ease-out`                            |
| `$layer`                        | 0-10                                                     | N (`z-index`)                                                     |
| `$shadow-white`, `$shadow-dark` | 0-5                                                      | De ninguna a la más marcada. Se emiten como `--nt-sys-shadow-N` |
| `$breakpoints`                  | `tablet`, `desktop`, `fulldesktop`                       | Ver [Breakpoints](#breakpoints). No se emiten                     |

- **Número × paso.** En las escalas regulares el valor se calcula: `space-4` = 4 × 4 = 16 px, `duration-6` = 6 × 100 =
  600 ms. En `$font-size`, `$line-height`, `$radius` y las sombras el número es solo la posición: se mira en la tabla.
- **Siempre `px`, nunca `rem`.**
- **La clave es un número, no un uso.** No hay `opacity-disabled` ni `size-touch`: el uso lo nombra el token del bloque
  (`--button-opacity-disabled`). Solo tienen nombre las claves que no son una cantidad, como `full` o `semibold`.
- **`space` separa y `size` mide.** `space` es para `margin`, `padding`, `gap` y desplazamientos; `size`, para el ancho
  y el alto.
- Las escalas están completas a propósito: que un valor no se use no es motivo para borrarlo.
- La zona táctil mínima, 48 px, es `size-12`.
- `$tint` es el porcentaje de un color dentro de `color-mix`:

```scss
background: color-mix(in srgb, var(--nt-sys-color-danger) var(--nt-sys-tint-4), transparent);
```

## Sombras

Punto de partida. En cada tema se puede cambiar el color de la sombra para que acompañe a la paleta.

| Clave | `$shadow-white`                    | `$shadow-dark`                     |
| ----- | ---------------------------------- | ---------------------------------- |
| 0     | `none`                             | `none`                             |
| 1     | `0 1px 3px rgb(0 0 0 / 0.1)`       | `0 1px 3px rgb(0 0 0 / 0.3)`       |
| 2     | `0 2px 8px rgb(0 0 0 / 0.14)`      | `0 2px 8px rgb(0 0 0 / 0.35)`      |
| 3     | `0 4px 14px rgb(0 0 0 / 0.22)`     | `0 4px 14px rgb(0 0 0 / 0.55)`     |
| 4     | `0 6px 20px rgb(0 0 0 / 0.2)`      | `0 6px 20px rgb(0 0 0 / 0.5)`      |
| 5     | `0 15px 35px rgb(0 0 0 / 0.25)`    | `0 15px 35px rgb(0 0 0 / 0.6)`     |

## Qué valores no son del sistema

Estos no van en ninguna escala. Se escriben en su bloque, y llevan un token de bloque si el número solo no se entiende
(`--summary-digit-width: 0.67`):

- Número de columnas o de caracteres y ancho de un dígito.
- Valores relativos: `100%`, `50%`, `1fr`, `100cqi`, `1lh`, `2ch`.
- Ángulos, degradados de un selector de color y las medidas internas de un dibujo SVG.
- El `1px` y el `inset(50%)` de `g--sr-only`, que esconden el texto sin quitarlo para el lector de pantalla.
- Palabras de CSS (`auto`, `transparent`, `inherit`, `currentColor`), `env(safe-area-inset-*)` y el `0` que quita algo
  (`margin: 0`, `border: 0`).

`calc()` se puede usar si sus medidas salen de tokens: `calc(-1 * var(--nt-sys-space-2))`.

La opacidad, el interlineado y el `z-index` sí tienen escala, aunque el valor sea 0 o 1.

## Paleta y temas

La app tiene dos temas, claro y oscuro. El usuario elige uno de los dos o «Sistema», que sigue al dispositivo.

Un color pasa por tres niveles:

| Nivel       | Ejemplo                            | Qué es                                          | Quién lo usa              |
| ----------- | ---------------------------------- | ----------------------------------------------- | ------------------------- |
| **Gama**    | `neutral`, tono 9                  | Un color de `$palette`. Aquí está el hexadecimal | Solo los temas           |
| **Función** | `background`                       | Para qué sirve el color. Cada tema le da un tono | Componentes, `c-` y `g--` |
| **Token**   | `--nt-sys-color-background` | La función en CSS. Cambia sola al cambiar de tema | Las propiedades          |

- Cada gama tiene **9 tonos: 1 es el más oscuro y 9 el más claro**. `black` y `white` van aparte, sin tonos.
- `$colors-white` (claro) y `$colors-dark` (oscuro) tienen **las mismas funciones**. Cada una guarda gama y tono (o `black` / `white`,
  que no tienen tonos), nunca un hexadecimal.
- Un componente usa **la función**, nunca la gama ni un hexadecimal.

```scss
$colors-white: (
  background: (neutral, 9),
  text: (neutral, 1),
);

$colors-dark: (
  background: (neutral, 1),
  text: (neutral, 9),
);
```

Funciones de partida (se añaden o quitan según el proyecto):

| Grupo  | Funciones                                                              |
| ------ | ---------------------------------------------------------------------- |
| Fondos | `background`, `surface`, `surface-raised`, `border`, `scrim`           |
| Texto  | `text`, `text-secondary`, `text-muted`                                 |
| Acento | `accent`, `accent-strong`, `accent-pressed`, `on-accent`               |
| Estado | `success`, `warning`, `danger`, `danger-pressed`, `on-danger`, `info`  |

| Correcto                                            | Incorrecto                                     | Por qué falla                          |
| --------------------------------------------------- | ---------------------------------------------- | -------------------------------------- |
| `color: var(--nt-sys-color-text)`            | `color: var(--nt-sys-color-neutral-1)`  | No cambiaría con el tema               |
| `background: var(--nt-sys-color-surface)`    | `background: #ffffff`                          | No cambia con el tema ni con la paleta |

- Las sombras también cambian con el tema: se usa `--nt-sys-shadow-N` y cada tema pone la suya.
- Fuera de `_variables.scss` no hay hexadecimales. Las excepciones inevitables (el `theme-color` de `index.html`, los
  colores de un selector de color) se anotan aquí.
- Cada tema se comprueba: texto y estados cumplen contraste AA (4,5:1) sobre sus fondos, y los elementos gráficos, 3:1.
  El color nunca es la única señal de un estado: le acompaña texto o icono.

## BEM

- En cada etiqueta, **una sola clase de bloque o de elemento**. Si hacen falta dos, se anida otra etiqueta.
- Las clases de elemento (`bloque__elemento`) van dentro de su bloque.
- Un bloque o un elemento solo lleva otras clases si son modificadores suyos (`--modificador`) o globales `g--`.
- Un componente de atributo, como `ntButton`, pone él mismo la clase de su bloque. Esa no cuenta: la etiqueta
  puede llevar además un elemento del bloque que la contiene.
- Prefijos:

| Prefijo   | Qué es                                                    | Dónde                             |
| --------- | --------------------------------------------------------- | --------------------------------- |
| `c-`      | Bloque sin componente Angular                             | `s04_components/<grupo>/_c-<name>.scss` |
| `l-`      | Layout                                                    | `s05_layouts/_l-<name>.scss`      |
| `g--`     | Utilidad global                                           | `s06_global/_g-<type>.scss`       |
| (ninguno) | Bloque de un componente Angular, con su nombre (`switch`) | `s04_components/<grupo>/_<name>.scss` |

- Un fichero por bloque. Todo anidado con `&`: `&__elemento`, `&--modificador`.
- El fichero de un componente Angular tiene solo su bloque. Si una parte ya la
  da un `c-`, un `l-` o una `g--`, se usa en el `.html` y no se vuelve a escribir.
- `!important` solo en las globales `g--`.
- Dos peligros:
  - **Nombrar el contenido en vez de la función**: `__title`, no `__greeting`; `--warning`, no `--red`.
  - **Crear dos elementos que son uno con un modificador**: `__item` y `__item--active`, no `__item` y `__active-item`.

## Tokens

| Tipo           | Nombre                             | Dónde se declara                             |
| -------------- | ---------------------------------- | -------------------------------------------- |
| De sistema     | `--nt-sys-<escala>-<clave>` | `s03_base/_system-tokens.scss`, con un mixin |
| De bloque      | `--<bloque>-<decisión>`            | Al principio del bloque                      |
| Estado privado | `--<bloque>-privateState-<x>`      | Después de los de bloque                     |

- Los de sistema se generan desde los mapas de `_variables.scss`. No se escriben a mano.
- Los de bloque van sin `c-`: `.c-card` usa `--card-padding`. Los de un layout conservan la `l-`: `--l-flex-gap`.
- Todo valor acaba en un token de sistema, salvo [los que no son del sistema](#qué-valores-no-son-del-sistema).

### Antes de crear un token de bloque

Una propiedad **puede leer un token de sistema directamente**. Es lo normal. Solo se crea un token de bloque si se
cumple una de estas condiciones:

| ¿Qué pasa con el valor?                                | Qué se hace                                                          |
| ------------------------------------------------------ | -------------------------------------------------------------------- |
| Es fijo y la propiedad ya dice para qué es             | **Sin token.** `padding: var(--nt-sys-space-4)`               |
| Cambia con un modificador o un estado                  | Token de bloque y [estado privado](#estado-privado)                  |
| Se personaliza desde fuera del bloque                  | Token de bloque: `--button-inline-size`                              |
| El nombre explica un uso que la propiedad sola no dice | Token de bloque: `--switch-thumb-size: var(--nt-sys-size-6)`  |

No se copian tokens de sistema uno a uno. Si el nombre del token repite el de la escala, sobra:

```scss
.summary {
  --summary-space-4: var(--nt-sys-space-4);
  --summary-font-size-3: var(--nt-sys-font-size-3);

  padding: var(--summary-space-4);
  font-size: var(--summary-font-size-3);
}
```

Así es correcto. `bar-size` se queda porque nombra un uso:

```scss
.summary {
  --summary-bar-size: var(--nt-sys-size-3);

  padding: var(--nt-sys-space-4);
  font-size: var(--nt-sys-font-size-3);

  &__bar {
    block-size: var(--summary-bar-size);
  }
}
```

### Estado privado

Guarda lo que cambia con los modificadores y los estados (`--danger`, `:hover`, `:disabled`).

- Toma su valor de un token de bloque, y lo leen las propiedades.
- Los modificadores y los estados solo cambian el estado privado, nunca los tokens de bloque.
- Desde fuera del bloque no se toca.

```scss
.c-tag {
  --tag-background: var(--nt-sys-color-surface-raised);
  --tag-background-active: var(--nt-sys-color-accent);

  --tag-privateState-background: var(--tag-background);

  padding-inline: var(--nt-sys-space-2);
  border-radius: var(--nt-sys-radius-full);
  background: var(--tag-privateState-background);

  &--active {
    --tag-privateState-background: var(--tag-background-active);
  }
}
```

`padding-inline` y `border-radius` no cambian: leen el sistema directamente. El fondo cambia: lleva token y estado
privado.

## Personalizar un bloque desde fuera

| Quién lo cambia                              | Cómo                                                                    |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| Una página                                   | Con un modificador del bloque o una entrada (`input()`) del componente  |
| Un componente, a un botón o un campo suyo    | Su elemento cambia el token: `&__action { --button-inline-size: 100%; }` |
| Un dato que solo se sabe al ejecutar         | En el `.html`: `[style.--order-row-color]="colorVar()"`                 |

El token se cambia **en la misma etiqueta** que lleva el bloque. En una etiqueta de fuera no funciona, porque el bloque
lo vuelve a declarar.

Si TypeScript lee algún token, antes de renombrarlo se busca en los `.ts`, no solo en los `.scss`.

## Movimiento

- Toda animación o transición usa los tokens `duration-*`, `easing-*` y, si cambia de tamaño, `scale-*`. Con un valor a
  mano, «Reducir animaciones» no la quitaría.
- Al reducir animaciones, `duration-*` pasa a `0s` y `scale-*` a `1`. Lo hace un único mixin de `_mixins.scss`, que
  usan el ajuste de la app (`:root.reduce-motion`) y el del sistema (`prefers-reduced-motion`). Un componente no lo
  programa por su cuenta.
- `$duration` se emite dos veces. `--nt-sys-duration-kept-N` vale lo mismo que
  `--nt-sys-duration-N`, pero **no se anula**. Es una excepción: solo para un control que debe verse moverse,
  como el interruptor de «Reducir animaciones».

## Layouts

- Solo posición y tamaño. Nada de colores, fuentes ni bordes.
- Dos niveles cuando reparte a sus hijos: el padre (`l-<name>`) y sus áreas (`l-<name>__area` o `__area-<nombre>`).
  `l-page` solo pone los márgenes de la página, así que no necesita áreas.
- `gap`, `align-items`, `justify-content` y `wrap` son modificadores del layout (`l-flex--gap-6`,
  `l-flex--align-items-center`).
- `text-align` no es del layout: va en `_g-typography`.
- Layouts genéricos antes que layouts de una pantalla. Solo se crea uno nuevo cuando una pantalla lo necesita.
- Las variantes por ancho son modificadores con sufijo (`l-grid--2\@tablet`), generadas con el mixin `responsive` al
  final del fichero, y solo si una pantalla las usa.

## Globales

- Nombre: `g--<propiedad>-<clave de la escala>` (`g--margin-4`, `g--font-size-8`, `g--color-text-secondary`). La clave
  es la misma que la del token de sistema.
- Cada una cambia **una sola propiedad**, con su token de sistema y `!important`. Si alguna tiene que saltarse esta
  regla, se anota aquí.
- Dos se saltan la regla de una sola propiedad, porque cada una es un efecto que no funciona por partes:
  `g--truncate` (una línea que acaba en puntos suspensivos) y `g--sr-only` (texto que solo lee el lector de pantalla).
- Las que no salen de una escala llevan el valor de CSS como clave (`g--text-align-center`, `g--flex-none`); el `100%`
  es `full` (`g--inline-size-full`).
- Se generan con `@each` sobre una lista con las claves que se usan. No se escriben una a una.
- Cuatro ficheros: `_g-spacing`, `_g-typography`, `_g-box` y `_g-color`.
- Solo se generan las clases que se usan: para una nueva se añade su clave a la lista, y la que se queda sin uso se
  quita. Lo mismo vale para los modificadores de un `c-` o un `l-`. _Por qué:_ todo este CSS se descarga al abrir la
  app.
- Las variantes por ancho llevan el sufijo `\@tablet`, `\@desktop` o `\@fulldesktop`, y se generan con el mixin
  `responsive` al final del fichero, solo si una pantalla las usa. `_g-color` nunca las tiene.
- Si una etiqueta necesita muchas `g--`, lo que falta es un bloque `c-`.

## Breakpoints

| Nombre        | Desde  |
| ------------- | ------ |
| `tablet`      | 600px  |
| `desktop`     | 960px  |
| `fulldesktop` | 1280px |

- Están en `$breakpoints` de `_variables.scss`. No se emiten como token, porque un `@media` no puede leer un `var()`.
- Nunca se escriben px a mano en un `@media`: se usa el mixin `responsive` o `map.get(u.$breakpoints, <name>)`.

```scss
@use 'variables' as v;

@mixin responsive {
  @each $name, $width in v.$breakpoints {
    @media (min-width: $width) {
      @content ($name);
    }
  }
}
```

- Nitu es de escritorio: lo normal es una ventana de ordenador.

## En qué se aparta de logongas

- **Escalas de más:** opacidad, tintes, escala de tamaño, tiempos y capas. Sus apuntes no las dan.
- **Un único `space`** para `margin` y `padding`, en vez de una escala para cada uno. El paso es el mismo, de 4 en 4 px.
- **Escalas más largas:** `space` llega a 16 (64 px) y `font-size` a 16 (48 px).
