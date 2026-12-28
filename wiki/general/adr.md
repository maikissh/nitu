---
description: "Decisiones que afectan a toda la app."
---

# Decisiones

- **2026-12-26** · La app de diario se instala fuera del repositorio, y la de pruebas es Nitu Beta, con sus datos.
  Nitu Beta es la configuración por defecto.
  *Por qué:* Nitu se cambia desde Nitu, y una compilación no puede pisar la que se está usando; olvidar una
  opción nunca toca los datos de diario.
- **2026-12-26** · Solo hay una instancia de cada app.
  *Por qué:* dos se pisan los datos y podrían abrir la misma conversación.
- **2026-12-26** · En Wayland, al traer la ventana al frente puede cambiar su posición, y se deja así.
  *Por qué:* la alternativa pide otra dependencia y no está probada.
- **2026-12-26** · Los datos de las dos apps no se separan con `cfg!(debug_assertions)` ni con `XDG_DATA_HOME`.
  *Por qué:* lo primero no separa los de la vista web; lo segundo lo heredan las terminales.
- **2026-12-24** · Los datos propios los escribe Rust, sin el plugin `store` de Tauri.
  *Por qué:* el plugin escribe directamente sobre el archivo, y un corte lo puede estropear.
- **2026-12-24** · La app solo carga recursos propios (CSP en `tauri.conf.json`): nada remoto ni `data:`.
  Se permiten los estilos en línea, así que Tauri no toca `style-src`, y en `angular.json` van desactivados
  `inlineCritical` y las fuentes remotas.
  *Por qué:* con los nonces de Tauri se anula `'unsafe-inline'` y CodeMirror se rompe; las dos opciones de
  Angular chocan con la CSP.
- **2026-12-24** · La ventana usa la barra de título del sistema.
  *Por qué:* una propia da problemas en Wayland.
- **2026-12-28** · El código y la wiki se ordenan en carpetas por tema, con los mismos nombres.
  *Por qué:* con tantos ficheros sueltos costaba mantenerlo y había que leer demasiado. Reglas en
  [frontend.md](../../schema/arch/frontend.md#carpetas) y [wiki.md](../../schema/arch/wiki.md).
