---
description: Ventana para crear una issue con título, tipo y descripción, asignada a quien la crea y en Por hacer.
---

# Fase 2 · Crear issues

Deja hecho crear una issue desde Nitu y verla en «Por hacer».

- [✅] **Rust: crear la issue.** En el módulo de `gh` de la fase 1.
  - La crea en el repositorio de `origin`, con título, descripción, asignada a `@me` y con la etiqueta `enhancement` o `bug`.
    Si el repositorio no tiene la etiqueta, la crea antes; si ya existe, no la cambia.
  - La añade al tablero y la pone en la columna de «Por hacer».
  - El resultado distingue: hecha, no creada y creada pero sin llegar al tablero o a su columna, con su número y enlace. El
    reintento de esto último solo repite lo que falta.
  - Si vence el tiempo al crear, no se sabe si existe: se busca una issue abierta con el mismo título, descripción y etiqueta
    antes de crear otra.
  - Hecho si pasan los tests con un `gh` simulado: todo bien, sin etiqueta, fallo en cada paso, reintento y tiempo vencido.
    Con títulos y descripciones con comillas, tildes, saltos de línea y un guion al principio.
- [✅] **Ventana «Nueva issue».** Componente en `src/app/features/issues/components/`, siguiendo `quick-command-form`.
  - Se abre con un botón en la vista de Issues, que solo sale con el tablero listo.
  - Título (obligatorio), tipo (`feature` o `bug`, con `feature` marcado) y descripción (opcional). `Ctrl + Intro` crea.
  - Validación en una función pura con test: título vacío o de más de 256 caracteres.
  - Mientras crea, no se puede repetir. Si falla, la ventana sigue abierta con lo escrito y el motivo. Si se creó pero no
    llegó al tablero, lo dice, con «Reintentar» y «Ver en GitHub», y no deja crear otra igual.
  - Cerrar con algo escrito no lo pierde sin avisar.
  - Usa el proyecto y el tablero de cuando se abrió, aunque después cambien.
- [✅] **Verla en la lista.** Al crearla se cierra la ventana, se actualiza la lista, y la issue nueva queda elegida y a la
  vista. GitHub puede tardar en devolverla: mientras, se enseña la creada, sin duplicarla al llegar.
- [✅] **Comprobar que todo funciona.** Las mismas órdenes que en la fase 1. Y una prueba en Nitu Dev, con tope de memoria y
  avisando antes: con permiso de la persona, y en el repositorio y tablero de prueba acordados, crear una `feature` sin
  descripción y un `bug` con ella, y mirar en GitHub su etiqueta, asignado y columna. Los fallos, con el `gh` simulado. En
  claro y en oscuro.
