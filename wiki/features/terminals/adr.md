---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

- **2027-01-01** · Un `claude` escrito a mano recibe los ajustes de Nitu por una función o macro de la shell, puesta
  al abrir la terminal, y sin línea de estado. La pestaña no se convierte en pestaña de agente.
  *Por qué:* un programa en el `PATH` no basta, porque los archivos de la shell anteponen carpetas; así no se toca nada
  de la persona. Con línea de estado se taparía la de un proyecto al que se llegue con `cd`.
- **2027-01-01** · En macOS, las shells se abren como de inicio de sesión.
  *Por qué:* así lo hace la app Terminal, y Homebrew deja su configuración en `.zprofile`.
- **2027-01-01** · En macOS, `Cmd` copia y pega, y `Ctrl` llega entero a la terminal. `Alt` escribe símbolos, no hace
  de Meta.
  *Por qué:* es lo normal en Mac, y en un teclado español `@`, `#` y los corchetes se escriben con `Alt`.
- **2026-12-31** · En Windows, `Ctrl + T` abre PowerShell 7 si está instalado y, si no, la 5.1. No se elige en Ajustes.
  *Por qué:* la 7 va mejor con emojis y pegando varias líneas, y no todo el mundo la tiene.
- **2026-12-31** · En Windows, la carpeta de una shell la dice PowerShell en cada línea, con un añadido que Nitu le pasa
  al abrirla.
  *Por qué:* Windows no da la carpeta de otro proceso de forma sencilla, y así no se toca el perfil de la persona.
- **2027-01-01** · En Windows, sin ningún estado por OSC 7501, Claude y OpenCode se dan por listos cuando aceptan pegado
  y su pantalla está quieta.
  *Por qué:* es la reserva si se pierde la respuesta; esperar el estado dejaba sin funcionar «Enviar al agente», las
  issues y los worktrees.
- **2027-01-01** · En Windows, cada aviso se escribe para la consola con la que ese agente ejecuta sus hooks y, si no es
  segura, como orden codificada.
  *Por qué:* una orden de otra consola no se ejecuta y el fallo no se ve.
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
  buscar texto y el zoom. Depende del atajo, no de las teclas que tenga.
  *Por qué:* las shells y los agentes usan `Ctrl + P` y `Ctrl + S`.
- **2026-12-28** · Los agentes se lanzan con la configuración y los permisos de la persona. Nitu solo añade sus
  avisos, y en la carpeta del agente únicamente si no se pueden pasar al abrirlo. No toca nada más y los quita al
  ocultar el agente.
  *Por qué:* decide la persona qué puede hacer cada agente, y sin los avisos no se sabe si ha terminado ni se puede
  retomar.
- **2026-12-28** · Los avisos que un agente da ejecutando un programa los entrega el propio ejecutable de Nitu, en un
  modo sin ventana. Se descartó un script con `curl`.
  *Por qué:* no depende de `curl` ni hay que instalar nada, y vale en Linux y en Windows.
- **2026-12-28** · Lo escrito en la carpeta de un agente que solo avisa desde ella llama al mensajero, y solo si Nitu
  ha abierto ese agente (`NITU_HOOK_AGENT`; en Muse, las variables con prefijo `MUSE_`). Grok no usa HTTP.
  *Por qué:* el archivo se queda y lo leen también otros (el editor Cursor, Grok el de Cursor y la app de ZCode), y la
  dirección de los avisos cambia en cada lanzamiento.
- **2026-12-28** · Los hooks de ZCode se activan solo si así no despiertan avisos de la persona, y Nitu desactiva lo
  que activó.
  *Por qué:* activarlos ejecutaría órdenes que la persona tenía paradas.
- **2026-12-28** · El plugin de DeepSeek Harness se pasa con `--patch`, sin escribir en `~/.dsh`. Se descartó su
  `cordis.patch.yml`.
  *Por qué:* pedía un paquete puente que `dsh` no trae y podía romper los perfiles de la persona.
- **2026-12-28** · La confianza en los avisos de Codex la da la persona en Codex. Nitu no la escribe ni la salta
  (`--dangerously-bypass-hook-trust`).
  *Por qué:* es su medida de seguridad, el formato en que la guarda es interno y saltarla daría por buenos también
  los avisos de cualquier proyecto.
- **2026-12-26** · Al reabrir, un agente retoma su conversación al entrar en su pestaña, no al arrancar la app.
  Tampoco con un botón.
  *Por qué:* cada uno gasta su memoria, y abrir varios de golpe frena el arranque.
- **2026-12-26** · La conversación y el estado de OpenCode se saben por OSC 7501, sin plugin ni `--standalone`.
  *Por qué:* lo da el propio programa; un plugin habría que instalarlo en su configuración y mantenerlo.
- **2026-12-28** · El plugin de OpenCode 2 se pasa en `OPENCODE_CONFIG_CONTENT`. Se descartó `OPENCODE_CONFIG_DIR`.
  *Por qué:* este sustituye la configuración de la persona, y aquel solo añade.
- **2026-12-26** · No hay historial de lo cerrado ni buscador en el menú «+».
  *Por qué:* a una conversación se vuelve con el `/resume` del agente, y no hace falta.
- **2026-12-28** · En la app salen solo los agentes de la lista. Uno que aún no avisa ni retoma se abre igual, sin
  estado.
  *Por qué:* abrirlo ya es útil, y Ajustes enseña cuáles admite Nitu.
- **2026-12-24** · El estado de Claude se sabe por hooks HTTP pasados con `--settings`.
  *Por qué:* no tocan los ajustes del usuario ni dependen de la shell, y `idle_prompt` tarda unos 60 s.
- **2026-12-24** · Que se ha concedido un permiso se sabe por OSC 7501: ningún hook lo avisa.
  *Por qué:* sin esto el estado sigue en «Esperando» hasta que acaba la herramienta. En Windows llegan si la
  respuesta a su `?` se escribe tecla a tecla y de antemano ([cómo](conexion.md)).
- **2026-12-24** · Una conversación de un agente nunca se abre en dos procesos a la vez.
  *Por qué:* comparten historial y se pierden mensajes.
- **2026-12-24** · `Ctrl + C` copia si hay selección, y la quita, e interrumpe si no.
  *Por qué:* un solo comportamiento en Linux y en Windows.
