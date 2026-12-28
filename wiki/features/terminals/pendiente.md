---
description: "Lo decidido que aún no está hecho."
---

# Pendiente

- Saber por qué en Windows Claude pregunta por OSC 7501 pero no manda estados.
- Un agente que no se puede abrir deja una shell y pierde el `id` de su conversación.
- Tras `/resume` o `/clear` sin mandar nada después, al volver la conversación empieza vacía.
- El error de una terminal se queda fijo en su pestaña.
- Cursor no avisa de que espera un permiso y sigue «Trabajando».
- Antigravity puede decir «Ha terminado» con subagentes en marcha.
- Cursor no permite distinguir los subagentes: sus avisos podrían cambiar el estado o la conversación guardada.
- ZCode no avisa de fallos ni de interrupciones (`Esc` o `Ctrl + C` quitan la marca) ni permite distinguir los
  subagentes.
- ZCode va sin avisos si la persona ha desactivado sus hooks. Hay informes de que sus hooks no saltan y de que
  `--resume`, que no es oficial, falla.
- Muse no tiene un aviso oficial de interrupción y depende de que sus hooks conserven las variables `MUSE_*`. Hay un
  informe de que la 1.2 no lanza `Stop` con el proveedor de Meta.
- DeepSeek Harness solo avisa con el motor `dsh`, y necesita una versión con `agent/paused` (vista en `0.4.0-rc.1`).
