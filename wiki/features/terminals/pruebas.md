---
description: "Cómo se ha probado y sus medidas."
---

# Medidas y pruebas

- Memoria del cgroup, en pantalla virtual (Xvfb): 263–331 MB recién abierta, 322–383 MB con tres terminales y
  449–535 MB con Claude. Con OpenCode, en una medida anterior, 905 MB (pico de 963 MB).
- Con Claude real se han probado retomar y enviar. Con OpenCode 2.6.7 real, abrir y enviar; sus estados, avisos
  y retomar, sin probar.
- Al recargar la página no quedan procesos.
- Probado con `vim`, no con `htop`. Sin confirmar que WebGL funcione en Xvfb.
- Sin comprobar: los avisos con un agente real, la notificación real en KDE, el sonido de reserva del sistema,
  `ExitPlanMode`, `Elicitation`, `/clear`, varios subagentes a
  la vez y las marcas con un lector de pantalla.
- Sin probar: quitar un proyecto con agentes, `/resume`, el servidor de hooks sin clave, con clave mala o con un
  cuerpo demasiado grande, el menú con lector de pantalla y abrir Nitu Beta desde el menú de aplicaciones.
- Codex, GitHub Copilot, Gemini, Pi, Qwen Code y OpenCode 2 solo se han probado con el simulador
  (`src-tauri/tests/agents/simulator.mjs`, con `tests/codex_simulated.rs` y `tests/agents_simulated.rs`, que
  necesitan Node): sus avisos llegan y solo se escribe en la carpeta de Gemini y Qwen Code cuando los ajustes de
  sistema ya se usan.
- De esos seis, sin probar: el agente real, el recorrido en la app (tampoco el interactivo del simulador), retomar
  de verdad. De Codex, además, la confianza y el mensajero desde un AppImage.
- Cursor, Grok, Antigravity y Kimi solo se han probado con el simulador (`tests/agents_simulated.rs`): sus avisos
  llegan, Grok recibe cada uno una vez y al quitar lo de Nitu queda lo de la persona. Sin probar: el agente real, el
  recorrido en la app y retomar de verdad. De Cursor, tampoco qué avisos lanza su CLI.
- DeepSeek Harness, ZCode y Muse solo se han probado con el simulador (`tests/agents_simulated.rs`): sus avisos
  llegan, no se crea `~/.dsh` y al quitar lo de Nitu queda lo de la persona. Sin probar: el agente real, el
  recorrido en la app y retomar de verdad.
- Con el simulador, los trece que no son Claude ni OpenCode a la vez reciben cada uno sus avisos.
- De los trece agentes simulados, la detección, la
  apertura y los logos no se han probado en la app.

## Windows

Probado el 2027-01-01 en Windows 11.

- Con tests de Rust y de Angular: cierre con hijos, carpeta de la shell, teclas, agentes escritos a mano y órdenes de
  los avisos.
- En Nitu Beta: varias shells, una con un servidor en segundo plano, dividir, cerrar pestañas, recargar, salir y matar
  Nitu, sin procesos sueltos y reabriendo cada shell en su carpeta.
- Claude Code 2.1.358 real, de principio a fin: permiso concedido y denegado, interrumpir, `/clear`, `/resume` y
  retomar. OpenCode 2.7.0 real: abrir, trabajar y retomar junto a Claude. Sin probar con OpenCode: permisos,
  interrumpir, `/clear`, `/resume` y el título (se agotó su cupo gratuito).
- Los estados por OSC 7501 y las teclas de pegar imágenes, comprobados con los agentes reales sobre ConPTY, fuera de la
  app.
- Los otros trece, también en Windows, solo con el simulador.
- Sin probar: pegar una imagen desde la app, la bandeja, sonidos y notificaciones, emojis y teclado real
  ([pruebas de la persona](../../general/pruebas.md#windows)).
