---
description: "Crear, empezar con un agente y terminar."
---

# Crear, empezar con un agente y terminar

## Crear

El botón «Nueva issue», encima de la lista, abre una ventana. Solo sale con el tablero listo: elegido, leído y con sus
columnas, y sin [avisos](que-es.md#avisos).

| Campo | Reglas |
| --- | --- |
| Título | Obligatorio, de 1 a 256 caracteres sin contar los espacios de los extremos |
| Tipo | `feature` (marcado al abrir) o `bug` |
| Descripción | Opcional |

- «Crear» o `Ctrl + Intro`. Mientras crea no se puede repetir ni cerrar.
- La issue se crea en el repositorio de `origin`, asignada a quien la crea, y se pone en el tablero, en «Por hacer».
- La ventana usa el proyecto y el tablero que había al abrirla, aunque después cambien.
- Cerrar con título o descripción escritos pregunta dentro de la ventana: «Si cierras, se pierde lo que has escrito.»,
  con «Seguir escribiendo» y «Descartar».

**Etiquetas**

`feature` se guarda en GitHub como `enhancement`, y `bug` como `bug`. Si el repositorio no tiene la etiqueta, Nitu la
crea antes que la issue; si la tiene, no la cambia.

**Al crearla**

La ventana se cierra, la lista se actualiza y la issue queda elegida y a la vista, con «Por hacer» desplegado. Si GitHub
tarda en devolverla, mientras se enseña al final del grupo, sin duplicarla al llegar. Si entre tanto ha cambiado el
proyecto o el tablero, no se elige.

**Si algo falla**

| Qué pasa | Qué hace la ventana |
| --- | --- |
| No se crea | Sigue abierta, con lo escrito y el motivo |
| No se sabe si se ha creado (tiempo vencido, sin conexión o GitHub caído) | Se busca en el momento y, si aparece, cuenta como creada. Si no, lo dice y, al volver a crear, se busca antes de crear otra |
| Creada, pero no ha llegado al tablero o a su columna | Lo dice, con su número y el motivo, deja los campos sin editar y ofrece «Reintentar», que solo repite lo que falta, y «Ver en GitHub». No se puede crear otra desde esa ventana |

- Se da por la misma una issue abierta, creada por la cuenta, con la misma etiqueta, el mismo título y la misma
  descripción. Se mira entre las 50 más recientes.
- La duda se recuerda solo mientras la ventana sigue abierta.
- En «creada, pero no ha llegado», «Cerrar» no avisa y se pierde el «Reintentar»: la issue queda en GitHub como esté. Si
  llegó al tablero sin columna, sale en «Otras»; si no llegó, no sale en la lista.

## Empezar y abrir agente

«Empezar» mueve la issue en GitHub y abre un agente con ella escrita. «Abrir agente», en «Haciendo», solo abre el
agente: no cambia nada en GitHub.

**Qué agente**

- Los habilitados e instalados, los mismos del [menú «+»](../terminals/abrir.md#menú-). Con uno, directo; con varios,
  un menú para elegir.
- Sin ninguno, lo dice antes de tocar GitHub y ofrece «Ajustes de agentes».

**En GitHub, al empezar**

1. Se lee la issue. Si está cerrada o ya no existe, se dice y no se hace nada más.
2. Pasa a «Haciendo»; si no estaba en el tablero, se añade.
3. Si no tiene a nadie asignado, se asigna a la persona. Si ya tiene a alguien, no se cambia.

- Primero GitHub y después el agente. Si no se puede leer o mover, se avisa y no se abre ningún agente.
- Si se mueve pero no se puede asignar, cuenta como empezada: se abre el agente y se avisa.
- El agente se abre en una pestaña nueva del proyecto de la issue. Si entre tanto se ha cambiado de proyecto, no se
  salta a él.

**El texto que recibe**

```text
Issue #12: título
enlace de la issue en GitHub

descripción
```

- Sin descripción, solo las dos primeras líneas. Sin comentarios.
- Se le quitan los caracteres de control salvo saltos y tabuladores, así que el texto de otra persona no puede pulsar
  `Intro` ni salirse del pegado.
- Queda escrito, sin enviar. Cuándo se pega y qué pasa si no se puede, en
  [terminales](../terminals/enviar.md#abrir-un-agente-con-un-texto-escrito).

**Mientras tanto**

- Solo hay una acción a la vez: los botones de las demás no hacen nada, y el de la issue dice «Un momento…».
- Después de «Empezar», aunque falle, la lista se actualiza.
- Los avisos salen encima de la lista, en la de su proyecto, con «Cerrar». Si la lista ya enseña el mismo motivo, no se
  repite. Se quitan también al pedir otra acción.

## Empezar en un worktree

Sale donde «Empezar», que no cambia. Abre la ventana [«Nuevo worktree»](../projects/worktrees.md#crear) con el proyecto
de la issue, fijo, y de nombre el número y el título: en minúsculas, sin tildes, con guiones y hasta 40 caracteres sin
cortar palabras (`42-exportar-csv`; si la primera no cabe, se corta). Se puede cambiar.

- El agente se elige antes de abrir la ventana, [como en «Empezar»](#empezar-y-abrir-agente): con uno solo, sin
  preguntar; con varios, en un menú. Sin ninguno, se avisa y la ventana no se abre.
- Orden: se crea el worktree, se mueve la issue [como al empezar](#empezar-y-abrir-agente), con el tablero del
  proyecto original, y se abre el agente en el worktree con la issue escrita.
- Si el worktree no se crea o Nitu no puede guardarlo, no se toca GitHub.
- Los archivos que no se hayan podido copiar se dicen, sin frenar lo demás.

| Si falla después | La ventana lo dice y «Reintentar» |
| --- | --- |
| Leer o mover la issue | Repite GitHub y abre el agente, sin crear otro worktree |
| Solo abrir el agente | Solo abre el agente |

Que no se pueda asignar no es un fallo: la ventana lo dice y queda solo «Cerrar». Al cerrar con algo pendiente, el
worktree se queda.

## Terminar

Pregunta antes, en una ventana: «¿Terminar la issue #12?», su título y «Se cerrará en GitHub. Nitu no sube tus
cambios.», con «Terminar» y «Cancelar».

- La issue pasa a «Hecho» (si no estaba en el tablero, se añade) y después se cierra. Lo que ya esté hecho no se
  repite ni falla.
- Mientras trabaja («Terminando…») la ventana sigue abierta y no se puede cancelar.
- Si falla, sigue abierta con el motivo y se puede repetir. Si se movió pero no se cerró, repetir solo la cierra.
- Al acabar se cierra y la lista se actualiza. La pestaña del agente no se cierra.
