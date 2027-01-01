# Nitu — Roadmap

Qué es la app y su marca: [statement.md](statement.md).

## Fases

Cada fase se hace y se prueba en Linux. Windows se adapta y se probará en la fase que lo requiera, con la app ya completa. Sin firma de pago en Windows ni en Mac.

### 0. Prueba rápida

- [x] En Tauri, una terminal con Claude y un editor con un archivo grande.
- [x] Probarlo en Linux y en Windows: que vaya fluido, y copiar, pegar y escribir bien.
- [x] Comprobar si se puede saber cuándo un agente ha terminado o está esperando.
- [x] Comprobar si se puede pasar de CLI a chat sin perder la conversación.

### 1. Archivos y editor

- [x] Pantalla de inicio sin proyectos: logo, lema, botón "Abrir carpeta" y los atajos principales.
- [x] Abrir proyectos y cambiar entre ellos desde la lista de la izquierda, con la rama de cada uno y un buscador.
- [x] Si la carpeta no es un repo de git, preguntar si se quiere abrir igualmente.
- [x] Ajustes en una ventana modal grande, con todas las opciones.
- [x] Árbol de archivos a la derecha, con buscar, actualizar y crear archivos y carpetas.
- [x] Mover archivos y carpetas en el árbol.
- [x] Editor con pestañas y guardar.
- [x] Leer y editar los `.md` con formato, además de en código.
- [x] Vista previa de los `.html` del proyecto, sin salir a internet.
- [x] Buscar archivos por nombre y texto en el proyecto.
- [x] Al reabrir, todo como se dejó: proyecto, pestañas, carpetas desplegadas y tamaño de la ventana.
- [x] Zoom con `Ctrl + +` y `Ctrl + -` (`Ctrl + 0`, normal) y, si se activa en Ajustes, con `Ctrl` y la rueda.

### 2. Terminales

Los agentes se usan solo por su CLI: abrir Claude es abrir una terminal que ejecuta `claude`.

**Meta:** hacer el primer cambio de la fase 3 desde dentro de Nitu.

- [x] Varias terminales a la vez.
- [x] `Ctrl + T` abre una shell. Botón «+» junto a las pestañas, como en Orca: un menú con accesos a nueva terminal, nuevo archivo Markdown y ajustes, la lista de los agentes habilitados para lanzar uno y «Ajustes de agentes». Los agentes se eligen la primera vez que se abre la app y se cambian en Ajustes.
- [x] Al cerrar la pestaña de un agente (`Ctrl + W`), preguntar antes.
- [x] Dividir la pantalla para verlas a la vez.
- [x] Los enlaces se abren en el navegador predeterminado.
- [x] Lanzar agentes: Claude, ChatGPT, OpenCode, Copilot y GLM. De momento, Claude y OpenCode, también con los avisos y retomar la conversación.
- [x] Copiar y pegar bien.
- [x] Ver en cada proyecto el estado de su agente.
- [x] Al reabrir, las terminales vuelven a su sitio (retomando la conversación del agente cuando se pueda).
- [x] Aviso de que un agente ha terminado o está esperando: sonido, icono y notificación del sistema.
- [x] Enviar al agente una línea o un bloque marcado, con su archivo y número de línea.
- [x] Usar a diario la app compilada: en modo desarrollo, cada cambio la recarga y se lleva las terminales.
- [x] Datos separados para la app de diario y la de pruebas, para tener las dos abiertas sin pisarse.
- [x] Probar cambios de Nitu sin cerrar la de diario.
- [x] Más opciones en Ajustes: tamaño de letra del editor, ajuste de línea, reducir animaciones y tamaño de tabulación.
- [x] Cambiar la letra y el tamaño en las terminales.
- [x] Color e icono para cada proyecto, elegidos en sus ajustes.
- [x] Elegir los sonidos de los avisos, su volumen y cuándo sale la notificación.

### 3. Cambios

- [x] Lista de archivos modificados y su diff.
- [x] El editor se actualiza cuando un agente cambia un archivo, sin pisar lo que está sin guardar.
- [x] Enviar al agente líneas del diff.

### 4. Errores en TypeScript y JavaScript

- [x] Marcados en el editor y en una lista del proyecto.
- [x] Enviar un error al agente.

**Aquí ya debería servir para el día a día.**

### 5. Issues de GitHub

Solo crear, empezar y terminar. Nitu no hace commits, merges ni push al hacerlo.
Usa `gh`, la herramienta oficial de GitHub, con la sesión de cada persona.

- [x] Avisar si falta `gh`, iniciar sesión o el permiso de tableros (`project`), y explicar cómo arreglarlo.
- [x] Elegir un tablero existente o crear uno desde Nitu, ya enlazado al repo y con sus columnas (por hacer, haciendo, hecho).
- [x] Crear issues desde Nitu (`feature` o `bug`), asignadas a quien las escribe, en "por hacer".
- [x] Empezar una issue: pasa a "haciendo" en el tablero y abre una pestaña con el agente y la issue ya escrita.
- [x] Terminar la issue: pasa a "hecho" y se cierra.
- [x] El tablero se elige por proyecto.
- [x] Las issues son opcionales: sin configurarlas, Nitu funciona igual.

### 6. Errores en Angular

- [x] Lenguajes que se instalan desde Nitu, ninguno incluido: apartado «Lenguajes» en Ajustes (TypeScript, JavaScript, HTML, CSS, SCSS y Java) y frameworks (Angular y Spring Boot).
- [x] La primera vez, preguntar «¿Con qué programas?». A quien ya usa Nitu, una vez.
- [x] Los errores salen solos; «Preguntar por proyecto» se puede activar en Ajustes y cada proyecto se puede apagar.
- [x] Errores de las plantillas: en el editor y en la lista del proyecto, y enviarlos al agente.
- [x] Errores de HTML: etiquetas sin cerrar o mal anidadas y atributos repetidos.
- [x] Errores de SCSS que no compila.
- [x] Errores de CSS mal escrito (propiedades o valores que no existen), como avisos.

### 7. Errores en Java y Spring Boot

- [x] Errores de compilar de todo el proyecto: en el editor y en la lista, y enviarlos al agente.
- [x] También en proyectos Spring Boot y con Lombok.
- [x] Sin Java 25, decirlo y explicar cómo instalarlo. Nitu no lo descarga.

### 8. Inglés y español

- [x] Inglés por defecto y español, elegidos en la bienvenida y en Ajustes, con esas dos pantallas en los dos idiomas.
- [x] El resto de pantallas en los dos idiomas.
- [x] Errores de Rust, errores web y bandeja en los dos idiomas.

### 9. Acerca de, actualizaciones y publicación

- [x] «Buscar actualizaciones» y actualizar desde «Acerca de», con el aviso dentro de Nitu cuando hay versión nueva.
- [x] «Buscar actualizaciones» también en el menú de la bandeja: abre «Acerca de» y busca.
- [x] Revisar todo lo subido, también el historial, antes de hacer público el repositorio.
- [x] Hacer público el repositorio.
- [x] Rama `main` sin código, como futura rama estable.
- [x] Licencia GPL 3.0, con la autoría y el nombre y el logo reservados.

### 10. Fallos pendientes

- [x] Revisar los fallos menores apuntados en la wiki y arreglarlos.

### 11. Derivados sobrantes.

- [x] Si la carpeta no es un repositorio de Git, ofrecer convertirlo en uno (con opción a dejar de preguntar).
- [x] Cambiar los atajos al gusto del usuario, dentro de la sección de Opciones en "Atajos".
- [x] Integrar al hacer click derecho en un .md un panel con opciones de negrita, cursiva y demás opciones.
- [x] En un .md, corregir los tamaños de los títulos, # no se suma con ## para hacer ###, sino que se queda en #.
- [x] Los textos expresados con `comillas de código` son el doble de grandes que la fuente por defecto, a modificar.
- [x] Al darle a Enter a una línea que contiene una checkbox, este debe salir de la casilla y borrarla, no mantenerla.
- [x] Además, al darle a Enter el texto debe iniciar desde el principio, no con la sangría por defecto que viene ahora. No tiene sentido.
- [x] Se deben de poder revisar los errores de letra dentro de un .md dependiendo del Idiona y la opción de preguntar por ellos en Ajustes.
- [x] Poder tener la opción de "Enviar a un agente" desde los .md en formato visual.

### 12. Worktrees

- [x] El botón «+» del panel de proyectos, hoy con la ventana vacía, con los worktrees como referencia de Orca.
- [x] Empezar una issue en un worktree.
- [x] Al terminar los worktrees: a veces, al cambiar de pestaña y volver a un agente, se pega solo en su chat el texto del portapapeles. Solo se debe pegar cuando se pide.
  - Causa, confirmada por la persona: al cerrar una pestaña con el clic central, el foco sigue en el agente y Linux pega ahí el texto seleccionado.
  - El clic central en una pestaña o en el árbol no debe pegar nada. Dentro de la terminal sigue pegando, como es normal en Linux.
- [x] En Ajustes, quitar «Mis palabras»: las palabras añadidas se quitan desde el editor, con «Quitar del diccionario».
- [x] En Ajustes, «Lenguajes» en una rejilla de tarjetas, con los frameworks a la vista.
- [x] En Ajustes, «Buscar errores» antes que el tablero de issues, y el botón del tablero más bajo.
- [x] En «Acerca de», los enlaces con el icono de enlace externo en vez de los botones «Abrir».
- [x] Antes de Windows: en un `.md` con formato, ver las imágenes del proyecto, abrir los enlaces y mejorar su aspecto.
- [x] En Ajustes, «Lenguajes» mejor distribuido, con la acción a la derecha de cada tarjeta.

### 13. Windows

Este plan debe partir del plan actual que se encuentra en `agents-plan`, para no repetir las 4 primeras tareas, ya hechas.

- [x] Adaptar a Windows lo hecho en las fases 1 a 12 y probarlo. Las terminales y las rutas se comportan distinto.
- [x] Compilar y pasar los tests en Windows y Linux con cada push a `develop`, en GitHub Actions.
- [x] En Windows, abrir CMD además de PowerShell desde el menú de pestaña nueva.
- [x] Barra de título propia: siempre en Windows y, en Linux, a elegir en Ajustes (de partida, la del sistema).

### 14. macOS

Fase aparte. Sin cuenta de pago de Apple: todo en GitHub.

- [x] Compilar para Mac con Intel y para Apple Silicon en GitHub Actions (runners de macOS).
- [x] Firma ad hoc, gratis, en vez de la firma de Apple Developer.
- [x] Adaptar a macOS lo hecho en las fases 1 a 12.
- [x] Instalar con una orden de `curl` en Mac y en Linux: un script para cada uno.
- [x] Escribir la prueba de arranque en Mac para GitHub Actions.
- [x] Avisar en «Acerca de», en macOS, de que la versión de Mac es Unstable.
- [x] Añadir macOS al README y a la página web: cómo instalarla y abrirla con Gatekeeper, que avisa de una app sin firmar. A cargo de la persona.

### 15. Primera publicación

La primera release y el README esperan a que Nitu esté en Linux, Windows y macOS (si se puede).\
La página web se prepara antes, escrita como si ya se pudiera descargar, y se publica con ella.

- [x] En Linux, una sola forma de instalar Nitu: la orden de `curl`, hecha en la fase 14.
- [x] README, en inglés y en español.
- [x] Pasar todo a `main` al sacar la release.
- [x] Publicar en las releases de GitHub los instaladores de Linux, Windows y macOS.
- [x] Guardar fuera de GitHub una copia de la clave de firma y su contraseña: sin ellas, las copias instaladas no se pueden actualizar solas.
- [ ] Probar una actualización entre dos versiones publicadas: tras la 1.0.0, publicar una 1.0.1 pequeña antes de anunciar la app.

Cada versión posterior:

1. Subir la versión en `package.json`, apuntar sus cambios en `CHANGELOG.md` y guardar en `develop`.
2. Pasar a `main` con `git flow-publish`.
3. En GitHub Actions, lanzar «Publicar versión» sobre `main`.
4. Revisar el borrador y publicarlo, sin marcarlo como *pre-release*.

## Fuera

- Hacer commits, push o PR desde la interfaz.

## Ideas para más adelante:

- [ ] Integrar un navegador dentro de Nitu.
- [ ] Ver un agente como chat además de en la terminal:
  - Cambiar de vista sin perder la conversación, con permisos, modelo, `@` y `/`.
  - Se integra agente por agente, y es bastante más trabajo que la terminal.
- [x] Quitar los tirones al escribir en un `.md` con formato muy largo (unas 10.000 palabras, 0,19 s por tecla):
  - Hoy se reescribe el Markdown entero en cada tecla.
- [ ] Añadir más lenguajes de programación.
