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
- La lista de letras, el cambio de letra y tamaño y los avisos, sin probar en Windows.
