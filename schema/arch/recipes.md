# Recetas

En qué orden se hace cada pieza. Carpetas e imports: [frontend.md](frontend.md). Nombres: [naming.md](naming.md). Estilos: [styles.md](styles.md).

Al acabar, pasa la [lista de revisión](#lista-de-revisión) y actualiza la wiki.

## Receta: una página

1. `npx ng g c features/<feature>/pages/<page> --skip-selector`
2. Márgenes con un layout: `host: { class: 'l-page' }`.
3. Añade su ruta en `app.routes.ts`, con `title` y `loadComponent`.
4. Monta el `.html` con piezas que ya existen (`wiki/design-system/`). Si falta algo, [este orden](styles.md#cuando-una-página-necesita-algo-propio).
5. Los cálculos, en [funciones puras con test](#receta-lógica-con-test).
6. Escribe sus tests o borra el `.spec.ts` de ejemplo.
7. Mírala en claro y en oscuro.

## Receta: un componente

1. Comprueba que no existe ya y que no basta con un bloque `c-`.
2. `npx ng g c <path>/<name>`. Si es de una feature, va en `features/<feature>/components/`, la feature **de la que habla**. En `shared/` solo lo que no conoce el dominio.
3. Entradas con `input()`, salidas con `output()`, estado con `signal()` y `computed()`.
4. En el `.html`, usa primero los `c-`, `l-` y `g--` que hay.
5. Si falta estilo, `src/styles/s04_components/<grupo>/_<name>.scss` ([grupos](styles.md#árbol-de-estilos)) con un único bloque [BEM](styles.md#bem): tokens de bloque, [estado privado](styles.md#estado-privado), propiedades, `&__elemento` y `&--modificador`. Añádelo al `_index.scss` del grupo.
6. Si va sobre una etiqueta HTML (`<button ntButton>`): `host: { '[class]': 'classes()' }`.
7. La lógica, en una función pura con test.

## Receta: lógica con test

1. Mira si ya existe, sobre todo en `data/values/`.
2. Busca su carpeta en [Dónde va cada función](frontend.md#dónde-va-cada-función).
3. Escríbela pura: solo usa lo que recibe y no depende de Angular, de Tauri ni del almacenamiento.
4. Test al lado, con los casos límite: rutas de Windows y de Linux, listas vacías, textos con espacios.

## Receta: lógica compartida

Si otra pieza necesita una función que ya existe, **se mueve; no se copia**.

1. Mira quién la usa y quién la va a usar.
2. Varias piezas de una feature: `logic/`. Otra feature: `data/<dominio>/`. Fechas, rutas o textos: `data/values/`.
3. Muévela con `git mv`, junto con su test.
4. Actualiza los imports y comprueba [la tabla](frontend.md#quién-puede-importar-a-quién).

## Receta: un texto

1. Mira si la frase ya está en `texts/es/`.
2. Añádela en `texts/es/`, en el archivo de su parte de la app, y en su pareja de `texts/en/`.
3. Si lleva datos o plural, es una función: `moved: (name: string) => …`. No se juntan trozos en la plantilla.
4. Úsala con `texts()`. Ninguna constante de módulo guarda la frase: guarda un id o pasa a ser `computed`.

## Receta: una mutación de datos

Para lo que guarda Nitu: proyectos abiertos, pestañas y ajustes.

1. Función pura en `data/<dominio>/<grupo>/`: recibe los datos y devuelve unos nuevos, o `null` si el cambio no es válido.
2. Los ids y la fecha se reciben, no se crean dentro.
3. Test: el cambio válido, cada `null` y que la entrada no cambia.
4. Método en la parte de `data/store/` de ese tema, que pasa la función a `StoreState.commit`: primero guarda y después actualiza el signal.
5. El componente llama al método y avisa si no se ha podido guardar.

```ts
export function addProject(data: AppData, path: string): AppData | null {
  if (!path.trim() || data.projects.includes(path)) {
    return null;
  }
  return { ...data, projects: [...data.projects, path] };
}
```

## Receta: una llamada a Rust

1. El comando de Rust hace solo lo que no se puede hacer en Angular: terminales, git, archivos, portapapeles, ortografía y servidores de lenguaje.
2. En Angular, `invoke` solo se usa en `data/<dominio>/` y en `data/storage/`. Los componentes no lo llaman.
3. Los errores se devuelven y se muestran; no se ignoran.
4. Un error se devuelve con un código de `src-tauri/src/system/failure.rs` y sus datos, nunca con una frase. Su texto va en `texts/`, en `failures.ts` de cada idioma.
5. Las rutas se prueban en Linux y en Windows.
6. En `src-tauri/src/` rige la regla de [carpetas](frontend.md#carpetas): un módulo por tema, con 6 ficheros como mucho salvo excepción, y en la raíz solo `lib.rs` y `main.rs`.

## Receta: código propio de Windows

1. Hay un solo código para los dos sistemas.
2. Lo que Windows hace de otra forma va en `src-tauri/src/windows/`, un archivo por tema.
3. El código común llama a la función sin saber en qué sistema está.
4. Fuera de esa carpeta solo quedan diferencias de una palabra, como `java.exe` o `explorer`.
5. Escribe su test y pruébalo en Linux y en Windows.

## Receta: un icono

1. Mira si ya hay uno que sirva en `public/icons/`.
2. Guarda el SVG en la carpeta de [su uso](frontend.md#iconos), con `xmlns` y `viewBox`, en kebab-case.
3. Si es de un color, sin colores propios (`currentColor`): toma el del texto. Si tiene sus colores (SVG o PNG), añade
   su nombre a `OWN_COLORS`, en `shared/icon/icon.ts`.
4. Añade el nombre a `IconName` (`shared/icon/icon-name.ts`) y su ruta a `icon-files.ts`.
5. Apunta su origen y licencia en `public/icons/LICENSE`.

## Receta: un color nuevo

1. Mira si ya hay una función que sirva (`danger`, `text-muted`…).
2. Elige en `$palette` un tono para claro y otro para oscuro.
3. Añade la función en `$colors-white` y `$colors-dark`, con gama y tono, nunca un hexadecimal ([Paleta y temas](styles.md#paleta-y-temas)).
4. Úsala con `var(--nt-sys-color-<función>)`, comprueba el contraste en los dos temas y apúntala en el catálogo.

## Receta: un valor nuevo de una escala

1. Mira las [Escalas](styles.md#escalas). Si hay un valor parecido, usa ese.
2. Añade la clave a su mapa en `_variables.scss`. En escalas con paso, la clave es el valor entre el paso; en las de posición, se añade al final.
3. La clave nunca dice el uso. Actualiza la tabla de escalas.

## Receta: un bloque, un layout o una utilidad

| Qué | Dónde | Reglas |
| --- | --- | --- |
| Bloque `c-` | `s04_components/<grupo>/_c-<name>.scss` | [BEM](styles.md#bem) |
| Layout `l-` | `s05_layouts/_l-<name>.scss` | [Layouts](styles.md#layouts): solo posición y tamaño |
| Utilidad `g--` | `s06_global/_g-<type>.scss` | [Globales](styles.md#globales): una sola propiedad, con bucle |

Añádelo al `_index.scss` y apúntalo en el catálogo.

## Receta: puesta en marcha

Una sola vez, al empezar la fase 1.

1. Proyecto de Tauri con Angular, sin librería de UI y con prefijo `nt`. Cada dependencia nueva se pregunta.
2. En `angular.json`, componentes sin fichero de estilos (`"style": "none"`).
3. Crea `src/styles/` con las carpetas del [árbol](styles.md#árbol-de-estilos) y monta [`styles.scss`](styles.md#stylesscss).
4. Deja `node scripts/check-styles.mjs` dentro de la build.

## Qué no se hace

| No se hace | Qué se hace |
| --- | --- |
| Dar un `.scss` a un componente o a una página | Ponerlo en `src/styles/` |
| Volver a escribir una tarjeta o una fila | Usar su bloque `c-` o añadirle un modificador |
| Inventar un valor, usar `rem` o escribir un hexadecimal | Usar las escalas y las funciones de color |
| Copiar una función | [Moverla](#receta-lógica-compartida) |
| Importar algo de la carpeta de una página | Moverlo a `components/`, `logic/` o `data/` |
| Reglas o cálculos dentro de `DataStore` o de `data/store/` | Función pura en su dominio |
| Explicar el código con comentarios | Buscar un nombre mejor. El porqué va en la wiki |

## Lista de revisión

Estilos: `node scripts/check-styles.mjs`.

Pásala al acabar cada tarea. Se ejecuta desde la raíz del proyecto, en Linux o en Git Bash (en PowerShell no funciona).

**Si una orden no escribe nada, está bien.** Si escribe algo, cada línea es un sitio que hay que arreglar.

Antes, define estas variables con los valores del proyecto:

```bash
DOMINIOS='projects|files|search|settings|terminals|issues'
```

`DOMINIOS` son las carpetas de dominio de `data/`. `ALMACEN` no aplica: no hay paquete de almacenamiento, los datos los
escribe Rust.

### Revisión de páginas y carpetas

`selector` en una página:

```bash
grep -oE "features/[^']+" src/app/app.routes.ts | sed 's|.*|src/app/&.ts|' | xargs grep -sHnE 'selector:'
```

Páginas fuera de `pages/`:

```bash
grep -nE "import\('\./features/" src/app/app.routes.ts | grep -v '/pages/'
```

Ficheros sueltos en la raíz de una feature, o carpetas que no son `pages/`, `components/` ni `logic/`:

```bash
find src/app/features -mindepth 2 -maxdepth 2 ! -name pages ! -name components ! -name logic
```

Ficheros sueltos en la raíz de `values/` o de `shared/`:

```bash
find src/app/data/values src/app/shared -maxdepth 1 -type f
```

### Revisión de iconos

Un dibujo dentro de una plantilla:

```bash
grep -rn '<svg' src/app --include='*.html' --include='*.ts' --exclude='*.spec.ts'
```

### Revisión de comentarios

Las URL (`https://…`) no cuentan:

```bash
grep -rnE '(^|[[:space:];,{})])//|(^|[[:space:];,(){}])/\*|<!--' src --include='*.ts' --include='*.scss' --include='*.html'
```

### Revisión de textos

Una frase fuera de `texts/`. Los `*.spec.ts` no cuentan:

```bash
grep -rnE 'á|é|í|ó|ú|ü|ñ|Á|É|Í|Ó|Ú|Ü|Ñ|¿|¡|«|»' src/app src/index.html --exclude-dir=texts --exclude='*.spec.ts'
```

Una frase en Rust o en sus scripts. Los módulos `mod tests` del final de cada archivo no cuentan:

```bash
find src-tauri/src src-tauri/scripts -type f -exec awk 'FNR == 1 { tests = 0 } /^mod tests/ { tests = 1 } !tests && /á|é|í|ó|ú|ü|ñ|Á|É|Í|Ó|Ú|Ü|Ñ|¿|¡|«|»/ { print FILENAME ":" FNR ": " $0 }' {} +
```

### Revisión de imports

Salen de [la tabla de imports](frontend.md#quién-puede-importar-a-quién).

`shared/` importa de una feature o de un dominio:

```bash
grep -rnE "'\.[^']*/(features|$DOMINIOS)/" src/app/shared --include='*.ts'
```

`data/` importa interfaz (las excepciones anotadas se descartan a ojo):

```bash
grep -rnE "'\.[^']*/(features|shared)/" src/app/data --include='*.ts'
```

`values/` importa algo que no es de `values/` ni `models.ts`:

```bash
grep -rnE "'\.[^']*/($DOMINIOS|storage|shared|features)/" src/app/data/values --include='*.ts'
```

Un fichero de las carpetas de `data/` importa `data-store.ts`:

```bash
grep -rnE "'\.\./[^']*data-store'" src/app/data --include='*.ts'
```

La interfaz importa `data/storage/`. Descarta los tests:

```bash
grep -rnE "'\.[^']*/storage/" src/app/features src/app/shared --include='*.ts' --exclude='*.spec.ts'
```

Alguien importa de una página. La primera descarta `app.routes.ts`; la segunda busca una página que importa de otra:

```bash
grep -rnE "'\.[^']*/pages/" src/app --include='*.ts' | grep -v '^src/app/app\.routes\.'
grep -rnE "'\.\./[a-z]" src/app/features --include='*.ts' | grep -E '^[^:]*/pages/'
```

`logic/` importa un componente:

```bash
grep -rnE "'\.[^']*/components/" src/app/features --include='*.ts' | grep -E '^[^:]*/logic/'
```

Angular dentro de `data/`. Descarta `data-store.ts` y `store/`:

```bash
grep -rn "'@angular/" src/app/data --include='*.ts' | grep -vE '^src/app/data/(data-store\.|store/)'
```

### Revisión a ojo

Esto no lo encuentra ninguna orden:

- [ ] No hay dos bloques, dos funciones ni dos listas que hagan lo mismo.
- [ ] Dos ficheros no se importan el uno al otro.
- [ ] Cada nombre dice para qué sirve algo.
- [ ] La pantalla se ve bien en claro y en oscuro.
- [ ] `npm run build` y `npx ng test --watch=false` pasan.
