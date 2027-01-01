---
description: "Decisiones vigentes y su porqué."
---

# Decisiones

- **2026-12-31** · En Windows, cada terminal y cada servidor va en un Job Object que se cierra con Nitu.
  *Por qué:* `taskkill` no alcanza a los procesos huérfanos ni actúa si Nitu muere de golpe.
- **2027-01-01** · A un `.cmd` los argumentos le llegan en variables, y lo que `cmd` no puede recibir entero se rechaza.
  *Por qué:* `portable-pty` solo entrecomilla si hay espacios, y un `&` en un argumento o en la carpeta de usuario
  ejecutaría otra cosa.
- **2026-12-28** · Rust no escribe frases: devuelve un código y sus datos, y Angular pone el texto.
  *Por qué:* todos los textos están en un sitio y un error en pantalla cambia de idioma al momento.
- **2026-12-29** · Angular usa el actualizador con comandos de Nitu, sin sus paquetes de npm ni el plugin de
  reinicio.
  *Por qué:* bastan unos comandos, y la única dependencia nueva queda en Rust.
- **2026-12-29** · Reiniciar para actualizar sale por la ventana, como «Cerrar», y no directamente desde Rust.
  *Por qué:* un reinicio directo se saltaría el guardado de Angular.
- **2026-12-29** · Al cerrarlo todo, las terminales no avisan de su salida y los avisos de los agentes se callan.
  *Por qué:* la ventana puede seguir viva y cerraría las pestañas, que se perderían.
- **2026-12-29** · Todo programa que lanza Nitu recibe el entorno original, desde `environment.rs`.
  *Por qué:* las variables del AppImage pueden romper las terminales, los agentes y sus herramientas.
- **2026-12-30** · El portapapeles se lee desde Rust con `arboard`. Se descartaron `navigator.clipboard` y el plugin
  oficial de Tauri.
  *Por qué:* en WebKitGTK, `read` y `readText` dan `NotAllowedError` con texto de fuera de la app, y el plugin no lee
  HTML.
