# Nitu — Roadmap

## Objetivo

Un IDE propio para usarlo a diario, que compañeros y gente cercana también puedan usar.  
Nativo (instalable) para **Windows y Linux**.

**Regla principal:** nada innecesario, todo útil.

## Lo que lo hace destacar

- Solo lo que se usa: archivos, terminales, cambios, errores e issues.
- Los errores se ven dentro del mismo sitio donde trabajan los agentes.
- Va rápido.
- Pensado para TypeScript, Angular y Java (Spring Boot).

## Pantalla


| Izquierda                                      | Centro                                               | Derecha                     |
| ---------------------------------------------- | ---------------------------------------------------- | --------------------------- |
| Proyectos, cada uno con su rama, y un buscador | Pestañas, como en Orca: terminales, archivos y diffs | Árbol de archivos y cambios |


Atajos:


| Acción                   | Linux          | Windows         |
| ------------------------ | -------------- | --------------- |
| Ir a la pestaña 1, 2, 3… | `Alt + número` | `Ctrl + número` |
| Abrir pestaña            | `Ctrl + T`     | `Ctrl + T`      |
| Cerrar pestaña           | `Ctrl + W`     | `Ctrl + W`      |


Estilo: cada apartado es un bloque propio (rectángulo redondeado, separado de los demás), no paneles pegados como en Orca.

## Marca

- Nombre: **Nitu**, siglas de **Native IDE for Terminal Users**.
- Sobria y técnica.
- **La app va en blanco y negro.** El verde solo para detalles pequeños (pestaña activa, avisos, botón principal), no para fondos.
- Paleta de verdes (se puede cambiar): `#01190D` `#09492C` `#166F4A` `#26976D` `#32BD8F` (central) `#54D4B0` `#77E4C9` `#9FF4E3` `#C8FEF5`.
- El rojo se reserva para errores y borrados.
- Logo: la N de bloques, en [marca/logo-n.svg](marca/logo-n.svg).
- Paletas completas en [marca/paletas.md](marca/paletas.md).
- Letra del título: Liberation Mono, solo para el título (incluirla en la app, porque Windows no la trae).
- Letra del código y las terminales: JetBrains Mono (en las terminales se puede cambiar).
- Letra de la interfaz: Figtree.
- Colores y letras definidos con tokens desde el principio, para poder cambiarlos en un solo sitio. Normas en [schema/arch/styles.md](../schema/arch/styles.md).
- Lema: "Native IDE for Terminal Users".

## Fases

Cada fase se hace y se prueba en Linux. Windows se adapta y se prueba en la fase 8, con la app ya completa.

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

### Inglés y español

- [x] Inglés por defecto y español, elegidos en la bienvenida y en Ajustes, con esas dos pantallas en los dos idiomas.
- [x] El resto de pantallas en los dos idiomas.
- [x] Errores de Rust, errores web y bandeja en los dos idiomas.

### Acerca de y actualizaciones

- [ ] «Buscar actualizaciones» y actualizar desde «Acerca de», con el aviso dentro de Nitu cuando hay versión nueva.

### 8. Windows

- [ ] Adaptar a Windows lo hecho en las fases 1 a 7 y probarlo.

### 9. macOS

Fase aparte. Sin cuenta de pago de Apple: todo en GitHub.

- [ ] Compilar para Mac con Intel y para Apple Silicon en GitHub Actions (runners de macOS).
- [ ] Firma ad hoc, gratis, en vez de la firma de Apple Developer.
- [ ] Instalador `.dmg`.
- [ ] Explicar en el README cómo abrir la app con Gatekeeper, que avisa de una app sin firmar.
- [ ] Probarla en un Mac de alguien: la persona no tiene Mac.

### 10. Distribución oficial

- [ ] Instaladores para Windows y Linux.
- [ ] Actualizaciones desde las releases de GitHub: aviso «Actualización nueva», actualizar con un clic y «Buscar actualizaciones» en Ajustes. Necesita que el repositorio sea público.
- [ ] README corto y licencia MIT.
- [ ] "Creado por Daniel (@maikissh)" en el README y en la pantalla "Acerca de".

## Fuera

- Hacer commits, push o PR desde la interfaz.
- Navegador integrado.

## A tener en cuenta

- Con Tauri, la interfaz usa la vista web del sistema: WebView2 en Windows y WebKitGTK en Linux. Probar las dos pronto.
- Las terminales y las rutas se comportan distinto en Windows.
- `jdtls` tarda en arrancar y gasta bastante memoria.

## Decidido

- Licencia: MIT.
- Sin firma de pago en Windows ni en Mac: el proyecto es open source y todo va en GitHub.

## Ideas para más adelante

- Más agentes además de Claude y OpenCode: ChatGPT, Copilot, GLM y los que vengan, también con los avisos y retomar la conversación. Que no parezca que Nitu solo sirve para dos.
- Si la carpeta no es un repo de git, ofrecer convertirla en uno.
- Ver solo los errores nuevos que ha metido un agente.
- Worktrees: el botón «+» del panel de proyectos abre su ventana, todavía vacía.
- Ver un agente como chat además de en la terminal, como en Orca: cambiar de vista sin perder la conversación, con permisos, modelo, `@` y `/`. Se integra agente por agente, y es bastante más trabajo que la terminal.
- Cambiar los atajos.
