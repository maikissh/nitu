---
description: "Qué errores salen, de dónde y cuándo se comprueban."
---

# Qué errores salen, de dónde y cuándo se comprueban

Los errores de TypeScript, JavaScript, [Angular](angular-y-web.md#angular), [HTML, CSS y SCSS](angular-y-web.md#html-css-y-scss) y
[Java](java.md#java-y-spring-boot) del proyecto activo,
y los avisos de CSS: una lista en el bloque derecho del
[espacio de trabajo](../projects/espacio-de-trabajo.md#espacio-de-trabajo), y en rojo (en azul si solo hay avisos) los archivos y
carpetas del [árbol](../files/marcas.md#errores-en-el-árbol) y las [pestañas](../editor/pestanas.md#pestañas) que los tienen. En los
archivos abiertos, además, [subrayados en el editor](../editor/codigo-del-editor.md#errores-subrayados) mientras se escribe. Cada
error se puede [enviar al agente](lista.md#enviar-al-agente). No tiene ruta propia.

Salen de dos sitios: lo que mira todo el proyecto ([`tsc`](#de-dónde-salen), en Angular [su compilador](angular-y-web.md#angular), y la
[revisión de HTML y estilos](angular-y-web.md#html-css-y-scss)) y los [servidores de lenguaje](servidor-de-lenguaje.md#servidor-de-lenguaje) para lo abierto.
En [Java](java.md#java-y-spring-boot), un solo servidor hace las dos cosas. Todo depende de los
[lenguajes instalados](lenguajes.md#lenguajes-instalados).

## De dónde salen

Con TypeScript instalado en Nitu, los da `tsc`, el TypeScript instalado en el propio proyecto, ejecutado con Node
(en las configuraciones con Angular, [el compilador de Angular](angular-y-web.md#angular)). Termina y se cierra: no se queda
vigilando. Lee lo que hay en el disco, no lo que está sin guardar: eso lo ven los
[servidores](servidor-de-lenguaje.md#servidor-de-lenguaje), en los archivos abiertos.

**Qué se comprueba**

- Cada `tsconfig.json` del proyecto y de sus subcarpetas, sin `.git`, `node_modules` ni lo que git ignora. Un
  `jsconfig.json` vale igual si en su carpeta no hay `tsconfig.json`.
- También lo que sus `references` señalan dentro del proyecto. El que tiene `references` y `files: []` no se comprueba
  él, solo sus referenciados. Se admiten comentarios y comas finales.
- Para cada uno, `node_modules/typescript` de su carpeta o de una superior, sin salir de la del proyecto.
- Node se busca en el `PATH` de la shell de la persona, que se guarda para las siguientes veces.

**Cómo se ejecuta**

- `node --max-semi-space-size=1 tsc --noEmit --incremental true --tsBuildInfoFile <archivo en la caché de la app> --pretty false -p <config>`,
  desde la carpeta de la configuración. Ese archivo, uno por configuración, se conserva para la siguiente vez: no se escribe nada en el proyecto.
- Una configuración detrás de otra, nunca a la vez, para no sumar memoria.
- La comprobación se corta, con sus procesos hijos, al cambiar de proyecto, apagar la búsqueda, quitar el proyecto,
  recargar la página o salir de la app.
- Un error sin archivo (una opción que no vale, por ejemplo) sale en su `tsconfig.json`, línea 1.
- Solo salen los errores de archivos de dentro del proyecto. El que aparece en dos configuraciones cuenta una vez.

## Cuándo se comprueba

Solo el proyecto activo, haya o no una lista a la vista.

| Cuándo | Cuánto tarda en empezar |
| --- | --- |
| Al abrir o activar el proyecto, o dar el permiso | Al momento |
| Al guardar desde Nitu | Al momento |
| Con «Actualizar», con la lista a la vista | Al momento |
| Cambia en el disco un archivo de los que git da por cambiados, o cuáles son | 2,5 s sin más cambios |
| Al volver a la ventana, sin git o si la última vez faltó algo o falló | Al momento |

- Los cambios del disco se miran con la [lectura de cada 2 s](../changes/lista.md#cuándo-se-relee), comparando fecha y
  tamaño (`stat_files`).
- Con git, al volver a la ventana y sin nada que faltara, solo se comprueba si ha cambiado algo de eso.
- Si hace falta otra comprobación mientras hay una en marcha, se deja acabar y se repite una vez.
- Los errores de cada proyecto se guardan en memoria: al volver a él se ven los últimos mientras se comprueba de
  nuevo. Al reabrir la app se empieza de cero.
- Mientras se comprueba siguen a la vista los anteriores. Si una configuración falla, se conservan los suyos y se dice.
