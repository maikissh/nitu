---
description: "El tablero de cada proyecto y la lista."
---

# El tablero de cada proyecto y la lista

## Tablero

Uno por proyecto. Se elige en la ventana «Tablero de issues», que se abre desde la lista («Elegir tablero») o desde
[Ajustes](../settings/notificaciones-y-proyectos.md#proyectos).

**Qué se ofrece**

- Los tableros abiertos del dueño del repositorio, sea persona u organización, con los enlazados a él primero. Cada
  uno dice «Enlazado» o «Sin enlazar».
- Al elegir uno sin enlazar, se enlaza con el repositorio («Enlazar y elegir»).
- No se pueden elegir los que la cuenta no puede editar, los que no tienen el campo `Status` ni los que tienen menos de
  tres columnas; se dice el motivo.
- «Crear uno nuevo» (marcado si no hay ninguno) pide solo el nombre, con el del repositorio ya escrito. Se crea
  privado, del dueño del repositorio, con las columnas que GitHub pone de serie, y se enlaza.

**Si algo falla a medias al crear**

- Sin enlazar: se dice y el botón pasa a «Reintentar el enlace», sin crear otro.
- Si GitHub lo crea público y no deja hacerlo privado, se dice que sigue público y que se cambie allí.

**Columnas**

Nitu usa tres: «Por hacer», «Haciendo» y «Hecho». Si el tablero tiene `Todo`, `In Progress` y `Done` (sin distinguir
mayúsculas) no pregunta. Si no, hay tres listas para decir cuál es cada una, sin repetir. Se guardan sus
identificadores, así que renombrarlas en GitHub no rompe nada.

Crear y enlazar ocurre en GitHub al confirmarlo en la ventana. Desde la lista, el tablero elegido se guarda al momento;
desde Ajustes, con «Aplicar» o «Aceptar». Nitu no borra ni desenlaza tableros.

## La lista

**Abrirla**

- En el título del panel, el botón «Issues» alterna entre el árbol y las issues. No lleva número.
- `Ctrl + Shift + Y` («Mostrar las issues») solo las muestra. Enseña el bloque derecho si está escondido, pone el
  foco en la lista y vacía el buscador de archivos. No actúa con un diálogo abierto ni con el foco en una terminal.

**Qué enseña**

- Arriba, `dueño/nombre` del repositorio y el tablero.
- Solo las issues de ese repositorio que están en el tablero, sean de quien sean. Sin PR, borradores ni elementos
  archivados.
- En grupos, con su número:

| Grupo | Qué tiene |
| --- | --- |
| «Por hacer» y «Haciendo» | Las abiertas de esa columna. Salen aunque estén vacíos |
| «Otras» | Las abiertas de otra columna o sin columna, cada una con su nombre o «Sin columna». Solo si tiene |
| «Hecho» | Las cerradas, estén en la columna que estén, y las abiertas de la columna «Hecho» |

- Dentro de cada grupo, el orden del tablero. «Hecho» sale plegado y enseña como mucho 20: las abiertas primero y
  luego las cerradas más recientes. Su número es el de las que enseña.
- De cada issue: número y título. Pulsarla, o `Intro`, despliega la descripción como texto tal cual (o «Sin
  descripción»), a quién está asignada («Sin asignar») y sus botones:

| Grupo | Botones |
| --- | --- |
| «Por hacer» y «Otras» | [«Empezar»](acciones.md#empezar-y-abrir-agente), [«Empezar en un worktree»](acciones.md#empezar-en-un-worktree), [«Terminar»](acciones.md#terminar) y «Ver en GitHub», que abre el navegador |
| «Haciendo» | [«Abrir agente»](acciones.md#empezar-y-abrir-agente), «Terminar» y «Ver en GitHub» |
| «Hecho» | «Ver en GitHub» |

- «Empezar», «Empezar en un worktree» y «Terminar» solo salen con el tablero listo, como «Nueva issue» ([crear](acciones.md#crear)).
- `↑` `↓` `Inicio` `Fin` mueven la selección. `←` pliega o sube al grupo; `→` despliega o entra en el grupo.
- Al actualizarse conserva la posición, la fila elegida, lo desplegado y lo plegado. Nada de eso se guarda al cerrar.
