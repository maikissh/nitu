# Nitu — Native IDE for Terminal Users

Nitu es un programa de escritorio para trabajar con agentes de código desde sus terminales.\
Es ligero, de código abierto y gratuito, con licencia GPL 3.0.

## Por qué existe

Cuando los agentes escriben buena parte del código, lo que más se hace es pedirles cosas, revisar lo que han hecho y corregir. Los programas habituales traen mucho más de lo que hace falta para eso, y a menudo no marcan los errores en el mismo sitio donde trabajan los agentes.

Nitu reúne solo lo necesario: los proyectos, las terminales, los archivos, los cambios, los errores y las issues. \
Está pensado para TypeScript, Angular y Java (Spring Boot).

## Para quién es

Para quien ya trabaja con agentes en la terminal y quiere verlo todo junto, sin un programa pesado. \
Nació para el uso diario de su autor y está abierto a quien lo quiera.

## La idea

**Nada innecesario, todo útil.** Si algo no se usa, no entra.

## Qué se puede hacer

- **Tener varios proyectos abiertos** y pasar de uno a otro.
- **Lanzar agentes de código**, como Claude, Codex u OpenCode, y terminales normales, varios a la vez.
- **Saber cómo va cada agente**: si está trabajando, si tiene una pregunta o si ha terminado, con un aviso.
- **Ver lo que han cambiado** y repasarlo línea a línea.
- **Editar a mano** cuando haga falta.
- **Ver los errores del código** y enviárselos al agente para que los corrija.
- **Buscar** archivos y textos en el proyecto.
- **Llevar las tareas de GitHub**: crearlas, empezarlas con un agente y darlas por terminadas.
- **Ajustarlo al gusto**: español o inglés, tema claro u oscuro y el tamaño de las cosas.

Al cerrarlo y volver a abrirlo, todo está donde se dejó.

## Pantalla


| Izquierda                                      | Centro                                               | Derecha                     |
| ---------------------------------------------- | ---------------------------------------------------- | --------------------------- |
| Proyectos, cada uno con su rama, y un buscador | Pestañas, terminales, archivos y diffs | Árbol de archivos y cambios |


Atajos:


| Acción                   | Linux          | Windows         |
| ------------------------ | -------------- | --------------- |
| Ir a la pestaña 1, 2, 3… | `Alt + número` | `Ctrl + número` |
| Abrir pestaña            | `Ctrl + T`     | `Ctrl + T`      |
| Cerrar pestaña           | `Ctrl + W`     | `Ctrl + W`      |

## Cómo se siente

- **Sobrio:** blanco y negro, con el verde solo en los detalles.
- **Con aire:** cada zona en su bloque, sin apreturas.
- **Rápido:** pensado para no estorbar.

## Marca

- Nombre: **Nitu**, siglas de **Native IDE for Terminal Users**.
- Sobria y técnica.
- **La app va en blanco y negro.** El verde solo para detalles pequeños (pestaña activa, avisos, botón principal), no para fondos.
- Paleta de verdes (se puede cambiar): `#01190D` `#09492C` `#166F4A` `#26976D` `#32BD8F` (central) `#54D4B0` `#77E4C9` `#9FF4E3` `#C8FEF5`.
- El rojo se reserva para errores y borrados.
- Logo: la N de bloques, en [logo.svg](svg/logo.svg).
- Paletas completas en [paletas.svg](svg/paletas.svg).
- Letra del título: Liberation Mono, solo para el título (incluirla en la app, porque Windows no la trae).
- Letra del código y las terminales: JetBrains Mono (en las terminales se puede cambiar).
- Letra de la interfaz: Figtree.
- Colores y letras definidos con tokens desde el principio, para poder cambiarlos en un solo sitio. Normas en [schema/arch/styles.md](../schema/arch/styles.md).
- Lema: "Native IDE for Terminal Users".
- Cada apartado es un bloque propio (rectángulo redondeado, separado de los demás), no paneles pegados.

## Lo que no quiere ser

No pretende hacerlo todo. No trae navegador propio ni sube los cambios por ti: eso lo decides tú.

## Dónde funciona

En Linux. La versión para Windows está en camino.

## Quién lo hace

Daniel ([@maikissh](https://github.com/maikissh)).
