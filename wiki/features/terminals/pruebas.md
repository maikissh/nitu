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
- En Windows no se sabe en qué carpeta está una shell, así que no se guarda.
- Sin comprobar: los avisos con un agente real, la notificación real en KDE, el sonido de reserva del sistema,
  `ExitPlanMode`, `Elicitation`, `/clear`, varios subagentes a
  la vez y las marcas con un lector de pantalla.
- Sin probar: quitar un proyecto con agentes, `/resume`, el servidor de hooks sin clave, con clave mala o con un
  cuerpo demasiado grande, el menú con lector de pantalla y abrir Nitu Beta desde el menú de aplicaciones.
- Nada de los agentes está probado en Windows.
- Codex, GitHub Copilot, Gemini, Pi, Qwen Code y OpenCode 2 solo se han probado con el simulador
  (`src-tauri/tests/agents/simulator.mjs`, con `tests/codex_simulated.rs` y `tests/agents_simulated.rs`, que
  necesitan Node): sus avisos llegan y solo se escribe en la carpeta de Gemini y Qwen Code cuando los ajustes de
  sistema ya se usan.
- De esos seis, sin probar: el agente real, el recorrido en la app (tampoco el interactivo del simulador), retomar
  de verdad y Windows. De Codex, además, la confianza y el mensajero desde un AppImage.
- Cursor, Grok, Antigravity y Kimi solo se han probado con el simulador (`tests/agents_simulated.rs`): sus avisos
  llegan, Grok recibe cada uno una vez y al quitar lo de Nitu queda lo de la persona. Sin probar: el agente real, el
  recorrido en la app, retomar de verdad y Windows. De Cursor, tampoco qué avisos lanza su CLI.
- DeepSeek Harness, ZCode y Muse solo se han probado con el simulador (`tests/agents_simulated.rs`): sus avisos
  llegan, no se crea `~/.dsh` y al quitar lo de Nitu queda lo de la persona. Sin probar: el agente real, el
  recorrido en la app, retomar de verdad y Windows.
- Con el simulador, los trece que no son Claude ni OpenCode a la vez reciben cada uno sus avisos.
- De los trece agentes simulados, la detección, la
  apertura y los logos no se han probado en la app.
- La lista de letras, el cambio de letra y tamaño y los avisos, sin probar en Windows.
