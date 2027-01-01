---
description: "La ventana de Ajustes y sus apartados."
---

# La ventana de Ajustes y sus apartados

Una ventana modal de 1024 × 760 px, o lo que quepa, que se abre con el engranaje del panel de proyectos del
[espacio de trabajo](../projects/espacio-de-trabajo.md#espacio-de-trabajo). No tiene ruta propia. Código en
`src/app/features/settings/components/settings-dialog/`.

Los apartados, cada uno con su icono, van a la izquierda; el elegido lleva fondo y el icono en verde. A la derecha,
centrado y con 864 px de ancho como mucho, su nombre y su contenido. Con el engranaje, o con
`Ctrl + ,` desde cualquier sitio salvo con otra ventana abierta, se abre en «Apariencia»;
desde el [menú «+»](../terminals/abrir.md#menú-), en «Agentes», y con «Ver» del
[aviso de versión nueva](actualizaciones.md#buscar-sola-y-el-aviso), en «Acerca de».

| Apartado | Qué funciona |
| --- | --- |
| Apariencia | El [idioma](apariencia.md#idioma), la [barra de título](apariencia.md#barra-de-título) (solo en Linux), el [tema](apariencia.md#tema), el [zoom](apariencia.md#zoom), [reducir animaciones](apariencia.md#reducir-animaciones) y el [icono de la bandeja](apariencia.md#icono-de-la-bandeja) |
| Editor | Tamaño de letra, ajuste de línea, tabulación y ortografía: [editor](editor-y-terminales.md#editor) |
| Terminales | Letra y tamaño de letra: [terminales](editor-y-terminales.md#terminales) |
| Agentes | Los instalados, con [sus ajustes](agentes-y-lenguajes.md#agentes), y los no instalados, con su web |
| Lenguajes | Instalar y quitar [lenguajes](agentes-y-lenguajes.md#lenguajes), y «Preguntar por proyecto» |
| Notificaciones | Sonidos, volumen, probarlos y la notificación del sistema según el caso: [notificaciones](notificaciones-y-proyectos.md#notificaciones) |
| Proyectos | El nombre, el color y el icono de cada proyecto, su tablero de issues y si se buscan sus errores: [proyectos](notificaciones-y-proyectos.md#proyectos) |
| Atajos | [Cambiar las teclas](atajos.md) de los atajos |
| Acerca de | Qué es la app, sus actualizaciones, los enlaces al proyecto, la licencia y el autor: [Acerca de](#acerca-de) |

- Se cierra con «Aceptar», con la X de arriba a la derecha o con `Esc`, no al pulsar fuera, y el foco vuelve a quien
  la abrió.
  Al abrirla, el foco está en el apartado elegido.
- Con la ventana abierta no actúan los atajos de las pestañas, los proyectos, los cambios, los errores, las issues
  ni las búsquedas.
- Cada opción es una fila, con el nombre a la izquierda y el control a la derecha, agrupadas en tarjetas. Las de
  sí o no son interruptores.
- Los cambios quedan pendientes hasta pulsar «Aplicar» o «Aceptar», abajo a la derecha; entonces se aplican
  también en lo que ya está abierto. Las excepciones son «Apariencia», que se guarda y se aplica al momento, y
  [«Lenguajes»](agentes-y-lenguajes.md#lenguajes); ninguna de las dos tiene «Aplicar». «Aplicar» deja la ventana abierta y solo está activo si hay algo pendiente.
  Volver al valor guardado lo quita de pendientes (`logic/settings-draft.ts`).
- Los botones van abajo del contenido, sobre el mismo fondo y sin línea; la lista de apartados llega hasta abajo.
  En «Apariencia» y «Acerca de» no hay botones, salvo «Aceptar» si quedan cambios pendientes de otro apartado.
- Con cambios pendientes, la X y `Esc` preguntan «¿Quieres salir sin guardar?»: «Seguir editando» o «Salir sin
  guardar».
- Con «Argumentos extra» no válidos, «Aceptar» no cierra y lleva a «Agentes».
- Si algo no se puede guardar, sale «No se ha podido guardar el ajuste.» arriba del apartado, hasta que se cambia
  de apartado o se guarda bien. El cambio sigue pendiente.

Toda la ventana está en los dos [idiomas](../../general/idiomas.md). Al cambiarlo con ella abierta cambia todo,
también el título, los apartados, los desplegables y los avisos que ya estén a la vista.

## Acerca de

En una columna, con la misma separación entre bloques (`about-settings/`):

1. La cabecera: el logo en grande a la izquierda y, al lado, el nombre de la app con su versión («Nitu 1.0.0», o
   «Nitu Beta 1.0.0» en [la de desarrollo](../../general/apps-y-plataformas.md#las-dos-apps)) y el lema, en inglés en
   los dos idiomas. En macOS lleva al lado la etiqueta «Unstable» y, debajo de la cabecera, una tarjeta que enlaza a
   las issues (`https://github.com/maikissh/nitu/issues`): «En Mac no se ha probado a mano» y «Cuenta los fallos en
   GitHub».
2. La tarjeta «Actualizaciones», con [su botón](actualizaciones.md#el-botón).
3. Una tarjeta de filas:

| Fila | A la derecha |
| --- | --- |
| Informar de un problema | El icono de enlace externo; lleva a `https://github.com/maikissh/nitu/issues/new` |
| Tablero de issues de Nitu | El mismo icono; lleva al tablero público, `https://github.com/users/maikissh/projects/9` |
| Código en GitHub | El mismo icono; lleva a `https://github.com/maikissh/nitu` |
| Stack | Tauri, Angular y Rust, cada uno con su logo |
| Licencia | «GPL 3.0» y el mismo icono; abre la licencia en una ventana |

4. La tarjeta del autor: su foto de GitHub (`public/author.jpg`, va dentro de la app), «Creado por» y «Daniel
   (@maikissh)», con el mismo icono; lleva a su GitHub.
   Debajo, «Dale una estrella al proyecto», con una estrella y «Si te gusta Nitu, apóyalo en GitHub»; lleva al
   repositorio.

- En las filas con ese icono, toda la fila se pulsa: se llega a ella con `Tab` y se abre con `Enter`.
- Los enlaces se abren en el navegador predeterminado.
- El logo y la foto son decorativos: el lector de pantalla no los lee.
- Con la ventana a su tamaño de inicio (1280 × 800) cabe entero, sin desplazarse.
- La ventana de la licencia (`license-dialog/`) muestra los archivos `NOTICE` y `LICENSE` de la raíz, en inglés en
  los dos idiomas; solo cambia su título. `Esc` y la X la cierran sin cerrar los ajustes.
- El texto va en una columna estrecha, en una ventana mediana. Todo va sobre el mismo fondo: una línea separa el aviso
  de Nitu (`NOTICE`) de la GPL, los títulos centrados, cada apartado de la GPL separado por una línea, los puntos de las listas sangrados y las
  plantillas de texto con sus saltos de línea.

## Versión

Solo se escribe en `package.json`. `tauri.conf.json` la lee de ahí y la app la pide a Tauri. Si no se puede
leer el nombre de la app, en su sitio sale «No disponible»; si falta la versión, sale solo el nombre.
