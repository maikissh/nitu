---
description: Empezar una issue con un agente que ya la tiene escrita, volver a abrirlo, y terminarla cerrándola en GitHub.
---

# Fase 3 · Empezar y terminar

Deja completo el recorrido: de «Por hacer» al agente con la issue escrita, y de ahí a cerrada.

- [✅] **Rust: mover, asignar y cerrar.** En el módulo de `gh` de la fase 1.
  - Empezar: lee la issue, comprueba que sigue abierta, la pasa a la columna de «Haciendo» y la asigna a `@me` solo si no
    tiene a nadie. Si falla la asignación tras moverla, cuenta como empezada y se avisa.
  - Terminar: la pasa a la columna de «Hecho» y después la cierra. Si ya estaba en la columna o cerrada, sigue sin fallar. Si
    se mueve pero no se cierra, se dice y repetir solo hace lo que falta.
  - Hecho si pasan los tests con un `gh` simulado: sin asignar, asignada a otra persona, ya cerrada, ya en su columna y fallo
    en cada paso.
- [✅] **Abrir un agente con un texto escrito.** En `src/app/features/terminals/logic/`.
  - `openAgent` da a conocer la pestaña que ha creado y se puede enviar un texto a esa pestaña concreta, con la misma espera
    que «Enviar al agente», que sigue eligiendo su destino como antes. Nunca se pulsa Intro.
  - Si se cierra la pestaña, el agente termina o no llega a estar listo, no se pega en otro sitio: se avisa y se ofrece
    copiar el texto. Dos issues seguidas no se pisan.
  - Hecho con tests: destino concreto, pestaña cerrada antes de estar lista, tiempo vencido y dos seguidas.
- [✅] **Texto de la issue.** Función pura con test en `src/app/data/terminals/agent-message.ts`: `Issue #12: título`, el
  enlace y, tras una línea en blanco, la descripción. Sin descripción, solo lo primero. Limpia los caracteres de control como
  los demás mensajes, para que el texto de otra persona no pueda pulsar Intro ni salir del pegado.
- [✅] **Empezar y abrir agente.** En la issue desplegada.
  - «Empezar» en Por hacer y Otras; «Abrir agente» en Haciendo, que no cambia nada en GitHub. En Hecho, ninguno.
  - Con un agente habilitado e instalado, directo; con varios, un menú con `nt-context-menu`. Sin ninguno, se dice antes de
    tocar GitHub y se ofrece «Ajustes de agentes».
  - Primero GitHub y después el agente. Si GitHub falla, se avisa y no se abre nada. El agente se abre en el proyecto de la
    issue, aunque se haya cambiado de proyecto mientras.
  - Los botones no se pueden repetir mientras hay una acción en marcha. Después se actualiza la lista.
- [✅] **Terminar.** En Por hacer, Haciendo y Otras.
  - Ventana: «¿Terminar la issue #12?», su título y «Se cerrará en GitHub. Nitu no sube tus cambios». Botones «Terminar» y
    «Cancelar».
  - Al acabar pasa a Hecho y se actualiza la lista. No cierra la pestaña del agente. Si falla, se dice y se puede repetir.
- [✅] **Comprobar que todo funciona.** Las mismas órdenes que en la fase 1. Y una prueba en Nitu Dev, con tope de memoria y
  avisando antes. Con permiso de la persona, y en el repositorio y tablero de prueba acordados: empezar una con Claude y otra
  con OpenCode, comprobar que el texto queda escrito y sin enviar, también en una carpeta en la que el agente pregunta si se
  confía; volver a abrir el agente; terminar una desde Haciendo y otra desde Por hacer, y mirar en GitHub columna, asignado y
  cierre. Comprobar que `git status` y los commits no cambian. En claro y en oscuro.
