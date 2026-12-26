---
description: "Terminales y agentes: decisiones tomadas; la feature aún no existe en el código."
---

# Terminales

Todavía no hay código. Se hacen en la fase 2, con los agentes solo por su CLI. Verlos como chat queda para más adelante.

## Decisiones

- **2026-12-24** · El estado de Claude se sabe por hooks HTTP pasados con `--settings`.
  *Por qué:* no tocan los ajustes del usuario ni dependen de la shell, y `idle_prompt` tarda unos 60 s.
- **2026-12-24** · Que se ha concedido un permiso se sabe por OSC 7501: ningún hook lo avisa.
  *Por qué:* sin esto el estado sigue en «Esperando» hasta que acaba la herramienta. En Windows no llegan los
  estados por OSC 7501 y está sin resolver.
- **2026-12-24** · Una sesión de Claude nunca se abre en dos procesos a la vez.
  *Por qué:* comparten historial y se pierden mensajes.
- **2026-12-24** · `Ctrl + C` copia si hay selección, y la quita, e interrumpe si no.
  *Por qué:* un solo comportamiento en Linux y en Windows.

## Pendiente

- Saber por qué en Windows Claude pregunta por OSC 7501 pero no manda estados.
