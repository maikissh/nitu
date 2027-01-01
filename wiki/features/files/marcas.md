---
description: "Cambios sin commit, errores y lo que git ignora en el árbol."
---

# Cambios sin commit, errores y lo que git ignora en el árbol

## Cambios sin commit

- Lo modificado sale en ámbar con una **M** y lo nuevo en verde con una **U**, y los lectores de pantalla lo oyen.
  Solo se colorean el nombre y la letra. Las carpetas, a cualquier nivel, siguen la regla de Orca: M si dentro hay
  algo modificado, U si solo hay cosas nuevas; lo borrado no cuenta. Todo lo de una carpeta nueva lleva la U.
- Los datos son los mismos que usa la [lista de cambios](../changes/lista.md#cuándo-se-relee), que dice cuándo se
  releen. Hace falta `git` instalado; sin él, o fuera de un repositorio, el árbol no marca nada.
- Las carpetas desplegadas se releen cada 2 s y al volver a la ventana, solo con el árbol a la vista.

## Errores en el árbol

Con los [errores](../errors/index.md) del proyecto:

- Un archivo con errores sale en rojo con su número de errores. También si git lo ignora.
- Sus carpetas salen en rojo, sin número, también plegadas.
- Con solo [avisos](../errors/angular-y-web.md#html-css-y-scss), el archivo y sus carpetas salen en azul, sin número.
- El rojo gana al azul, y los dos al ámbar y al verde. La **M** o la **U** se quedan.
- Los lectores de pantalla oyen «con errores» o «con avisos».

## Lo que git ignora

Sale todo menos `.git`. Lo ignorado va en gris, con una **I**, y los lectores de pantalla oyen «ignorado por git».

- Se calcula con la biblioteca `ignore`: los `.gitignore` desde la raíz del repo hasta la carpeta,
  `info/exclude` y el ignorado global de git.
- Dentro de una carpeta ignorada, todo está ignorado.
- Lo ignorado no lleva la marca de nuevo ni la de modificado, aunque esté dentro de una carpeta nueva.
- Fuera de un repositorio no se marca nada.
- No lee el índice de git: un archivo versionado que coincida con una regla sale en gris.
- No lee el `core.excludesFile` de la configuración del repo.
