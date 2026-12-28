---
description: "Ajustes: ventana con el tema, las animaciones, el editor, las terminales, los agentes, los lenguajes, las notificaciones, los proyectos, los atajos, los datos de la app y lo que llegará."
---

# Ajustes

Una ventana modal de 864 × 640 px, o lo que quepa, que se abre con el engranaje del panel de proyectos del
[espacio de trabajo](../projects/index.md#espacio-de-trabajo). No tiene ruta propia. Código en
`src/app/features/settings/components/settings-dialog/`.

Los apartados, cada uno con su icono, van a la izquierda; el elegido lleva fondo y el icono en verde. A la derecha,
centrado y con 640 px de ancho como mucho, su nombre y su contenido. Con el engranaje se abre en «Apariencia»;
desde el [menú «+»](../terminals/index.md#menú-), en «Agentes».

| Apartado | Qué funciona | [«Próximamente»](#próximamente) |
| --- | --- | --- |
| Apariencia | El [tema](#tema), el [zoom](#zoom) y [reducir animaciones](#reducir-animaciones) | Idioma |
| Editor | Tamaño de letra, ajuste de línea y tabulación: [editor](#editor) | |
| Terminales | Letra y tamaño de letra: [terminales](#terminales) | |
| Agentes | Claude y OpenCode: [sus ajustes](#agentes) | ChatGPT, Copilot y GLM |
| Lenguajes | Instalar y quitar [lenguajes](#lenguajes), y «Preguntar por proyecto» | |
| Notificaciones | Sonidos, volumen, probarlos y la notificación del sistema según el caso: [notificaciones](#notificaciones) | |
| Proyectos | El nombre, el color y el icono de cada proyecto, su tablero de issues y si se buscan sus errores: [proyectos](#proyectos) | |
| Atajos | La lista de [atajos](../../design-system.md#componentes-y-piezas-de-shared), con las teclas del sistema. Solo se ven | Cambiar los atajos |
| Acerca de | Nombre de la app, «Nitu» o «Nitu Beta» ([las dos apps](../../overview.md#las-dos-apps)), lema, versión, licencia MIT y «Creado por Daniel (@maikissh)», con el nombre enlazado a su GitHub | Buscar actualizaciones |

- Se cierra con «Aceptar», con la X de arriba a la derecha o con `Esc`, no al pulsar fuera, y el foco vuelve a quien
  la abrió.
  Al abrirla, el foco está en el apartado elegido.
- Con la ventana abierta no actúan los atajos de las pestañas, los proyectos, los cambios, los errores, las issues
  ni las búsquedas.
- El enlace de «Acerca de» va subrayado, se alcanza con `Tab` y se abre en el navegador predeterminado. Que se abra,
  sin probar en la app.
- Cada opción es una fila, con el nombre a la izquierda y el control a la derecha, agrupadas en tarjetas. Las de
  sí o no son interruptores.
- Los cambios quedan pendientes hasta pulsar «Aplicar» o «Aceptar», abajo a la derecha; entonces se aplican
  también en lo que ya está abierto. Las excepciones son «Apariencia», que se guarda y se aplica al momento y no tiene
  «Aplicar», y [«Lenguajes»](#lenguajes). «Aplicar» deja la ventana abierta y solo está activo si hay algo pendiente.
  Volver al valor guardado lo quita de pendientes (`logic/settings-draft.ts`).
- Con cambios pendientes, la X y `Esc` preguntan «¿Quieres salir sin guardar?»: «Seguir editando» o «Salir sin
  guardar».
- Con «Argumentos extra» no válidos, «Aceptar» no cierra y lleva a «Agentes».
- Si algo no se puede guardar, sale «No se ha podido guardar el ajuste.» arriba del apartado, hasta que se cambia
  de apartado o se guarda bien. El cambio sigue pendiente.

## Próximamente

Filas desactivadas, con la etiqueta «Próximamente» (`upcoming-setting/`): no se activan ni guardan nada. Los
agentes son los de `AGENTS` que aún no se lanzan; no salen en el menú «+» ni en la [primera apertura](#primera-apertura).

## Agentes

Una tarjeta por cada uno de los que funcionan ([agentes](../terminals/index.md#agentes)), con su logo:

- Si está instalado.
- «Mostrar en el menú «+»». Sin instalar tampoco sale.
- «Argumentos extra»: se separan respetando las comillas, sin pasar por una shell, y se aplican la próxima vez que
  se abra el agente. Se rechazan, diciendo por qué, los que pone Nitu: `--settings`, `--session-id`, `--resume`,
  `--session` y lo que empiece por `-r` o `-s`, en cualquier agente.

Se guardan en `agents` de `data.json` ([datos](../terminals/index.md#datos)).

## Lenguajes

Qué se instala para [ver errores](../errors/index.md#lenguajes-instalados). Ninguno viene instalado. Código en
`language-settings-list/`; la lista, en `data/settings/languages.ts`; instalar y quitar, en
`logic/language-installs.ts`.

- Hoy se pueden instalar TypeScript y JavaScript, que comparten paquete, HTML, CSS, SCSS, Java y los frameworks
  Angular, que necesita TypeScript, y Spring Boot, que necesita Java y comparte su paquete. Solo sale lo que ya funciona, bajo los títulos «Lenguajes» y «Frameworks».
- Cada fila: icono, nombre, estado («Comprobando…», «Sin instalar», «Instalando…» o «Instalado») y sus botones:
  «Instalar», «Desinstalar», «Cancelar» mientras instala y, además, «Actualizar» si Nitu trae otra versión. La
  instalada sigue funcionando hasta actualizarla, y no se descarga nada sin pedirlo.
- Si algo falla, el motivo sale en la fila y el botón para repetirlo pasa a «Reintentar».
- Todo va al momento: aquí no sale «Aplicar», y lo pendiente de otros apartados se conserva. La instalación sigue
  aunque se cierre Ajustes.
- «Preguntar por proyecto» (encendido al empezar) decide el [permiso](../errors/index.md#permiso) de los proyectos
  sin elegir.
- Arriba se avisa: «Nitu ocupa más con cada lenguaje que instalas.».
- Si un framework necesita un lenguaje sin instalar, o se quita uno que otro necesita, se pregunta abajo en
  `language-question/` antes de hacer las dos cosas.
- Lo elegido es `languages` de `data.json`, y `askErrorCheck`, el interruptor ([datos](../../overview.md#datos)). Un
  lenguaje cuenta como instalado si está elegido y su paquete está en el disco.

## Primera apertura

A quien abre Nitu sin proyectos y sin haber elegido nada le sale, por orden: la intro, las dos ventanas de agentes y
programas, y la pregunta por el proyecto. No sale nada de la intro ni de la pregunta con un `data.json` que no se ha
podido leer.

**Intro.** A toda la ventana (`welcome-intro/`): logo, «Bienvenido a Nitu» en grande, con «Nitu» cambiando cada
0,26 s entre doce letras de terminal, y debajo, a un lado, el lema. Entra por partes. Con las animaciones reducidas se
queda quieto. «Empezar», `Intro` o `Esc` pasan a lo siguiente.

La intro y los tres pasos van sobre el mismo fondo, como el de la web, y se funden de uno a otro. Los pasos no
llevan caja ni textos explicativos. Arriba a la izquierda, «Atrás» vuelve al anterior con lo que estaba elegido. Los
lenguajes marcados se instalan al terminar, no al pasar de paso.

**Agentes.** Sin haber elegido, sale «¿Qué agentes usas?» (`agents-choice/`), con los agentes instalados, marcados; si
no hay ninguno, con todos sin marcar. Debajo, en pequeño, que se podrán cambiar. «Continuar» guarda la elección;
cerrar con `Esc`, los instalados. Si no se puede guardar, lo dice, y al cerrarla no vuelve hasta reabrir la app. No
sale con un `data.json` que no se ha podido leer, ni si ya hay algún agente escondido.

**Programas.** Después sale «¿Con qué programas?» (`languages-choice/`), con los lenguajes de
[«Lenguajes»](#lenguajes) sin marcar. A quien ya usaba Nitu le sale solo esta, una vez.
Las tarjetas van en tres columnas. De entrada se ven Java, JavaScript y TypeScript; «Ver todos», abajo a la izquierda, despliega el resto y pone los títulos «Lenguajes», que encabeza también los tres primeros, y «Frameworks», desplegándose, y «Ver menos» lo recoge igual.

- «Continuar» instala lo marcado en segundo plano; si algo falla, lo dice un aviso flotante que no bloquea.
- «Saltar» y `Esc` no instalan nada. Las dos formas guardan `languagesChosen`.
- Si no se puede guardar, lo dice, y al cerrarla no vuelve hasta reabrir la app. No sale con un `data.json` que no
  se ha podido leer.

**Proyecto.** Al final, «¿Quieres añadir un proyecto?» (`features/projects/components/project-question/`): «Abrir
carpeta» abre el selector del sistema y «Ahora no» (o `Esc`) deja en [el inicio](../projects/index.md#pantallas).

## Notificaciones

Deciden cómo se [avisa](../terminals/index.md#estado-y-avisos). Código en `alert-settings-list/`.

| Opción | Valores | Al empezar |
| --- | --- | --- |
| «Sonidos» | Sí o no: todo el sonido | Sí |
| «Volumen» | De 0 a 100 %, de 5 en 5 | 50 % |
| «El mismo sonido para todo» | Sí o no | No |
| «Ha terminado» y «Tiene una pregunta» | «Clásico», «Campana», «Gota», «Ascenso», «Suave» o «Ninguno» | «Clásico» |
| «Notificación del sistema», una para cada caso | Sí o no | Sí |

- El 50 % suena como antes de poder elegirlo, y el 100 %, al doble. Con 0 % no suena nada.
- Con «El mismo sonido para todo» queda una sola lista, «Sonido», con el de «Ha terminado». El de la pregunta se
  conserva para cuando se desactive.
- Cada lista tiene su botón «Probar», desactivado con «Ninguno». Al elegir un sonido, suena.
- Las muestras suenan con lo elegido aunque esté sin aplicar.
- Al soltar el volumen o encender «Sonidos» suena una muestra: el de «Ha terminado» o, si es «Ninguno» y hay dos
  listas, el de la pregunta.
- Con «Sonidos» apagado quedan desactivados el volumen, «El mismo sonido para todo», las listas y «Probar». Las
  notificaciones del sistema no dependen de él.
- Un sonido nuevo corta el que esté sonando.
- Se guardan en `alerts` de `data.json` ([datos](../terminals/index.md#datos)).

## Tema

- «Oscuro», «Claro» o «Sistema», cada uno con su miniatura (son radios).
- Cambia también el editor y las terminales.
- Al elegirlo, el nuevo se abre en un círculo desde su tarjeta hasta cubrir la ventana (600 ms,
  con View Transitions). Cambia de golpe si los colores no cambian, con las animaciones reducidas (por la opción o
  por el sistema) o si la vista web no tiene la API o falla. Tampoco se anima al arrancar ni cuando cambia el tema
  del sistema.
- El inicial es «Oscuro». «Sistema» sigue a `prefers-color-scheme`.
- Con `gtk-application-prefer-dark-theme=true` en la configuración de GTK, WebKitGTK puede quedarse en oscuro
  con «Sistema». Sin comprobar en una sesión Wayland de KDE.
- El dato es `theme` de `data.json` ([datos](../../overview.md#datos)); la regla, en `data/settings/theme.ts`.

## Zoom

Toda la interfaz, del 50 % al 250 % por los escalones habituales de un navegador, con `Ctrl + +`, `Ctrl + -` y
`Ctrl + 0`. Su fila enseña las teclas y el porcentaje actual. Con «Zoom con Ctrl y la rueda» (desactivado al
empezar), también con la rueda. Se guarda como `zoom` y `wheelZoom` en `data.json`. Al cambiarlo sale un momento
el porcentaje abajo en el centro (`c-zoom-badge`), siempre del mismo tamaño. Dentro de la vista previa de HTML
estos atajos no actúan.

## Reducir animaciones

Desactivado al empezar. Deja sin movimiento la interfaz, como la preferencia del sistema
([tokens](../../design-system.md#temas-y-letras)), y para el parpadeo del cursor de las terminales.

- El sistema sigue reduciendo el movimiento aunque la opción esté apagada. El cursor de las terminales solo atiende
  a la opción.
- Su interruptor sí se mueve al activarlo.
- Se guarda como `reduceMotion` en `data.json`.

## Editor

| Opción | Valores | Al empezar |
| --- | --- | --- |
| «Tamaño de letra» | De 10 a 24 px, de 2 en 2 | 14 px |
| «Ajuste de línea» | Sí o no | Sí |
| «Tabulación» | «Predeterminada», 2, 4 u 8 | «Predeterminada» |

- Debajo del tamaño hay una muestra de código que cambia con él.
- A qué afecta cada una, en el [editor](../editor/index.md#opciones).
- Se guardan en `editor` de `data.json`, solo lo que difiere del valor inicial
  (`data/settings/editor-settings.ts`).

## Terminales

| Opción | Valores | Al empezar |
| --- | --- | --- |
| «Letra» | JetBrains Mono, la primera, y las de ancho fijo instaladas en el sistema | JetBrains Mono |
| «Tamaño de letra» | De 10 a 24 px, de 2 en 2 | 14 px |

- Debajo hay una muestra de terminal que cambia con las dos.
- La lista se pide al abrir el apartado. Mientras llega, o si falla, solo están JetBrains Mono y la elegida; si
  falla, se dice: «No se han podido leer las letras instaladas.»
- Una letra elegida que ya no está instalada sigue en la lista, con «(No instalada)».
- Cómo se aplican, en las [terminales](../terminals/index.md#letra-y-tamaño).
- Se guardan en `terminal` de `data.json`, solo lo que difiere del valor inicial
  (`data/settings/terminal-settings.ts`).

## Proyectos

Arriba, «Preguntar antes de quitar» (activado) decide si [quitar un proyecto](../projects/index.md) pide
confirmación. Se guarda con «Aplicar» o «Aceptar».

Una tarjeta con todos los proyectos abiertos, en el orden de la lista. De cada uno:
su icono con su color, el nombre, la ruta, y para elegir: el nombre que se enseña, el color, el icono, el tablero de
issues y «Buscar errores». El nombre no cambia la carpeta; vacío, se usa el de la carpeta. Desde «Ajustes del proyecto» se abre con el foco en su nombre.

| Opción | Valores | Al empezar |
| --- | --- | --- |
| Color | «Sin color», «Verde», «Azul», «Cian», «Magenta», «Ámbar» o «Naranja» | «Sin color» |
| Icono | «Código», «Carpeta», «Terminal», «Llaves», «Rama de git», «Globo», «Servidor», «Base de datos», «Paquete», «Libro», «Cohete» o «Estrella» | «Código» |

- El color y el icono son radios, con el nombre de cada valor al pasar el ratón y para lectores de pantalla. El elegido lleva borde, y
  «Sin color» es un círculo discontinuo.
- Dónde se ven y cómo se guardan, en [proyectos](../projects/index.md#color-e-icono).
- «Tablero de issues» dice cuál es o «Sin tablero». «Elegir» o «Cambiar» abre su
  [ventana](../issues/index.md#tablero) y «Quitar» lo quita, sin borrar nada en GitHub. Los dos cambios esperan a
  «Aplicar» o «Aceptar»; crear o enlazar un tablero se hace en GitHub al momento, y la ventana lo avisa.
- «Buscar errores» es un interruptor: sin haber elegido, está apagado, o encendido si «Preguntar por proyecto» está
  apagado ([permiso](../errors/index.md#permiso)).

## Versión

Solo se escribe en `package.json`. `tauri.conf.json` la lee de ahí y la app la pide a Tauri. Si no se puede
leer, sale «No disponible».

## Decisiones

- **2026-12-26** · En Ajustes nada se aplica hasta «Aplicar» o «Aceptar», salvo «Apariencia» y «Lenguajes», y no se sale con cambios pendientes sin
  preguntar. Salvo en «Lenguajes».
  *Por qué:* lo pide la persona: se elige con calma y se decide cuándo cambia la app.
- **2026-12-27** · Ningún lenguaje viene instalado: cada persona elige los suyos.
  *Por qué:* solo sirven para ver errores, y así Nitu ocupa lo que cada uno usa.
- **2026-12-27** · El apartado «Lenguajes» no espera a «Aplicar».
  *Por qué:* instalar lleva su tiempo, y se ve el progreso y si falla.
- **2026-12-26** · El zoom va del 50 % al 250 %.
  *Por qué:* fuera de ahí la interfaz deja de ser usable.
- **2026-12-26** · Lo que aún no funciona sale en su apartado, desactivado y con «Próximamente», y solo si está
  en el roadmap.
  *Por qué:* se ve qué va a llegar sin que parezca roto. Sin la etiqueta, una opción que no hace nada confunde.
- **2026-12-26** · En Ajustes solo se explica lo que no se entiende con el nombre: ni descripciones de apartado ni
  títulos que repitan lo que ya se ve.
  *Por qué:* el texto de sobra no aporta y quita sitio.
- **2026-12-26** · «Reducir animaciones» solo reduce: si el sistema ya lo pide, apagarla no reactiva el movimiento.
  *Por qué:* la preferencia del sistema es una necesidad de accesibilidad.

## Pendiente

- Los apartados nuevos, según lleguen sus partes de la app, y lo que hoy sale como «Próximamente».
