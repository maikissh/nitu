---
description: "Procesos de terminal, avisos del programa, enlaces y comandos rápidos."
---

# session

En `src/app/data/terminals/session/`.
| Fichero | Qué hace |
| --- | --- |
| `terminal-processes.ts` | Llamadas a Rust de las terminales. |
| `program-status.ts` | Lee el OSC 7501. |
| `web-links.ts` | Abrir enlaces en el navegador, con el comando [`open_link`](../../rust/archivos.md). |
| `quick-commands.ts` | Guardar, duplicar y borrar comandos rápidos. |
