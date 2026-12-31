---
description: "Ajustes de notificaciones y de proyectos."
---

# Ajustes de notificaciones y de proyectos

## Notificaciones

Deciden cómo se [avisa](../terminals/agentes.md#estado-y-avisos). Código en `alert-settings-list/`.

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
- Se guardan en `alerts` de `data.json` ([datos](../terminals/abrir.md#datos)).

## Proyectos

Arriba, «Preguntar antes de quitar» (activado) decide si [quitar un proyecto](../projects/index.md) pide
confirmación. Junto a él, «Preguntar al abrir una carpeta sin Git» (activado) decide si sale la
[pregunta por el repositorio](../projects/pantallas.md#carpeta-sin-git). Los dos se guardan con «Aplicar» o
«Aceptar».

Una tarjeta por proyecto abierto, en el orden de la lista; los [worktrees](../projects/datos.md#worktrees) no salen,
porque usan los ajustes de su proyecto. En cada una:
su icono con su color, el nombre, la ruta, y para elegir: el nombre que se enseña, el color, el icono. Debajo, una fila para
«Buscar errores» y, después, otra para el tablero de issues. El nombre no cambia la carpeta; vacío, se usa el de la carpeta. Desde «Ajustes del proyecto» se abre con el foco en su nombre.

| Opción | Valores | Al empezar |
| --- | --- | --- |
| Color | «Sin color», «Rojo», «Naranja», «Ámbar», «Lima», «Verde», «Cian», «Azul», «Violeta», «Magenta», «Rosa» o «Gris» | «Sin color» |
| Icono | «Código», «Carpeta», «Terminal», «Llaves», «Rama de git», «Globo», «Servidor», «Base de datos», «Paquete», «Libro», «Cohete» o «Estrella» | «Código» |

- Hay doce de cada, para que las dos filas queden alineadas. El color y el icono son radios, con el nombre de cada valor al pasar el ratón y para lectores de pantalla. El elegido lleva borde, y
  «Sin color» es un círculo discontinuo.
- Dónde se ven y cómo se guardan, en [proyectos](../projects/panel.md#color-e-icono).
- «Tablero de issues» dice cuál es o «Sin tablero». «Elegir» o «Cambiar», botones bajos, abre su
  [ventana](../issues/tablero.md#tablero) y «Quitar» lo quita, sin borrar nada en GitHub. Los dos cambios esperan a
  «Aplicar» o «Aceptar»; crear o enlazar un tablero se hace en GitHub al momento, y la ventana lo avisa.
- «Buscar errores» es un interruptor: sin haber elegido, está apagado, o encendido si «Preguntar por proyecto» está
  apagado ([permiso](../errors/lenguajes.md#permiso)).
