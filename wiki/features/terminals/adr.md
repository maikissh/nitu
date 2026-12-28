---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

- **2026-12-27** · Un texto para un agente recién abierto espera a que se conteste su pregunta, y si no se puede pegar,
  el aviso se queda, con «Copiar el texto». «Enviar al agente», en cambio, no pega y avisa en el acto.
  *Por qué:* al arrancar puede preguntar algo, y el texto de una issue no se puede volver a marcar y enviar como unas
  líneas del editor.

- **2026-12-26** · La letra de las terminales se elige de una lista, solo con las de ancho fijo, que Rust lee con
  `fontdb`. Ni se escribe a mano ni se usa `fc-list`.
  *Por qué:* las demás descuadran la terminal, y `fc-list` no existe en Windows.
- **2026-12-26** · Los sonidos de los avisos los crea la app, con notas. Ni archivos propios ni incluidos.
  *Por qué:* los propios habría que leerlos desde Rust, y los incluidos piden una licencia compatible.
- **2026-12-26** · El uso de Claude sale de su línea de estado, no de la consulta de la cuenta que usa Orca.
  *Por qué:* esta pide leer la credencial de la persona y no está documentada.
- **2026-12-26** · Cerrar no pide confirmación; solo los textos sin guardar preguntan.
  *Por qué:* quien cierra quiere cerrar, y es difícil hacerlo sin querer.
- **2026-12-26** · Al agente se le envía la referencia y el texto, sin mandar el mensaje, y va al último usado,
  sin preguntar cuál ni botón flotante sobre lo marcado.
  *Por qué:* así ve también lo que está sin guardar y la persona añade qué quiere; preguntar es un paso más y
  el botón tapa código.
- **2026-12-26** · El texto de las terminales no se guarda en el disco.
  *Por qué:* puede llevar contraseñas.
- **2026-12-26** · Con el foco en una terminal, Nitu solo se queda los atajos de pestañas y de proyectos,
  `Ctrl + Shift + F` y el zoom.
  *Por qué:* las shells y los agentes usan `Ctrl + P` y `Ctrl + S`.
- **2026-12-26** · Los agentes se lanzan con la configuración y los permisos de la persona. Nitu no los salta ni
  cambia sus ajustes.
  *Por qué:* decide la persona qué puede hacer cada agente.
- **2026-12-26** · Al reabrir, un agente retoma su conversación al entrar en su pestaña, no al arrancar la app.
  Tampoco con un botón.
  *Por qué:* cada uno gasta su memoria, y abrir varios de golpe frena el arranque.
- **2026-12-26** · La conversación y el estado de OpenCode se saben por OSC 7501, sin plugin ni `--standalone`.
  *Por qué:* lo da el propio programa; un plugin habría que instalarlo en su configuración y mantenerlo.
- **2026-12-26** · No hay historial de lo cerrado ni buscador en el menú «+».
  *Por qué:* a una conversación se vuelve con el `/resume` del agente, y no hace falta.
- **2026-12-26** · Un agente sin soporte no sale en la app; no se abre igualmente en una terminal.
  *Por qué:* quedaría sin probar.
- **2026-12-24** · El estado de Claude se sabe por hooks HTTP pasados con `--settings`.
  *Por qué:* no tocan los ajustes del usuario ni dependen de la shell, y `idle_prompt` tarda unos 60 s.
- **2026-12-24** · Que se ha concedido un permiso se sabe por OSC 7501: ningún hook lo avisa.
  *Por qué:* sin esto el estado sigue en «Esperando» hasta que acaba la herramienta. En Windows no llegan los
  estados por OSC 7501 y está sin resolver.
- **2026-12-24** · Una conversación de un agente nunca se abre en dos procesos a la vez.
  *Por qué:* comparten historial y se pierden mensajes.
- **2026-12-24** · `Ctrl + C` copia si hay selección, y la quita, e interrumpe si no.
  *Por qué:* un solo comportamiento en Linux y en Windows.
