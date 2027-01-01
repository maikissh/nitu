---
description: "Crear y borrar worktrees, y la copia de lo que diga .worktreeinclude."
---

# Crear y borrar worktrees

Cómo se ven, en las [tarjetas](panel.md#tarjetas). Lo que hace Git, en
[Rust](../../rust/git-y-github.md#crear-un-worktree). Ni al crear ni al borrar se descarga o se sube nada.

## Crear

La ventana «Nuevo worktree» (`components/worktree-form/`) la abren el «+» del panel, con el proyecto activo elegido
(sin activo, el primero), «Nuevo worktree» en el menú de cada proyecto y
[«Empezar en un worktree»](../issues/acciones.md#empezar-en-un-worktree) en una issue, con el proyecto fijo, el nombre
puesto.

| Campo | Qué es |
| --- | --- |
| Proyecto | Los proyectos de la lista, sin sus worktrees |
| Rama | «Rama nueva» (de fábrica) o «Rama existente» |
| Nombre | Solo con rama nueva: es el de la rama |
| Base | Solo con rama nueva: una local o una remota ya descargada. De fábrica, la actual de la carpeta original; si está sin rama, hay que elegirla |
| Rama existente | Las que no están abiertas en ningún worktree, y las remotas sin rama local de su nombre. Se crea en local siguiendo a la remota |

- No se elige agente: el worktree se abre como un proyecto, y en él se abre lo que se quiera.
- Los espacios del nombre pasan a guiones. La carpeta es `<raíz del repositorio original>.worktrees/<rama>`, con las
  barras también como guiones (en Windows, además, lo que no admite un nombre: `aux` queda `aux-`). La ventana enseña la rama y la carpeta antes de crear.
- «Crear» o `Ctrl + Enter`. `Esc` cierra. Mientras crea no se puede repetir ni cerrar.
- Si falla, la ventana sigue abierta con lo escrito y el motivo.
- Sin Git, fuera de un repositorio o sin ningún commit, lo dice y no deja crear.
- Al acabar, se cierra y el worktree pasa a ser el activo. Desde una issue, además, se abre el agente elegido. Desde
  un proyecto que es un worktree suelto, el nuevo se añade también como proyecto suelto.
- Si el worktree se crea pero algo falla después (copiar o guardar; desde una issue, también GitHub o el agente), la ventana lo dice y queda solo
  «Cerrar». El worktree se queda. Desde una issue, además, puede ofrecer
  [«Reintentar»](../issues/acciones.md#empezar-en-un-worktree), con el foco en él.

## `.worktreeinclude`

Al crear, se copian de la carpeta original los archivos que casan con los patrones de `.worktreeinclude`, en la raíz
del repositorio, y que además Git ignora. El formato es el de `.gitignore`. Sin ese archivo no se copia nada.

- No se pisa nada de lo que ya hay en el worktree, los enlaces simbólicos se copian como enlaces y no se escribe
  fuera de él.
- Lo que no se puede copiar (un repositorio anidado, por ejemplo) se dice, con su motivo.

## Borrar

«Borrar worktree» en el menú de la tarjeta o su papelera, al pasar el ratón o con el foco. La carpeta original no los
tiene; un worktree añadido como proyecto suelto, sí. La ventana está en `components/worktree-removal/`.

- Pregunta siempre, con el foco en «Cancelar». Dice la carpeta, que se borra con todo su contenido,
  y que la rama se queda.
- La carpeta y la rama van en letra de código, para distinguirlas del texto.
- Avisa si hay cambios sin commit o archivos nuevos, submódulos, textos sin guardar en Nitu, agentes o terminales que
  se cerrarán, o si no tiene rama (sus commits pueden perderse).
- Con cambios, submódulos o textos sin guardar, el botón es «Borrar y descartar».
- Al confirmar vuelve a mirar: si hay algo nuevo que perder, pregunta otra vez.
- Después [cierra lo que usa la carpeta](#cerrar-antes-de-borrar), borra con Git y quita la tarjeta, con sus pestañas y
  textos sin guardar. Si era la activa, pasa a la carpeta del proyecto.
- Los textos sin guardar no se descartan hasta que Git ha borrado la carpeta.
- Si algo falla, la ventana sigue abierta con el motivo.
- Uno bloqueado en Git no se borra: se enseña el motivo.
- Uno cuya carpeta ya no está ofrece «Quitar de la lista» («Quitar y descartar» con textos sin guardar), sin tocar Git.

## Cerrar antes de borrar

`FolderClosing` (`logic/folders/folder-closing.ts`) retiene la carpeta (`HeldFolders`) mientras se borra:

- Para los servidores de lenguaje, Java y la comprobación en curso de esa carpeta, y espera a que acaben.
- Cierra sus terminales y agentes, y los de otros proyectos con algún proceso dentro. No cierra pestañas.
- En la carpeta no arranca nada ni se releen archivos, cambios o errores.
- Si otro programa la tiene como carpeta actual, no se borra y se dice cuál. En Windows solo se dice que está en uso.
- En Windows, borrar nunca sigue una unión ([cómo](../../rust/git-y-github.md#borrar-un-worktree)).
- Al soltarla, haya ido bien o no, las terminales cerradas vuelven a arrancar cuando se ve su pestaña.
