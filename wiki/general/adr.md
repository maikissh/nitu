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
- **2027-01-01** · En Windows la ventana usa una barra de título propia. En Linux, la del sistema, salvo que en
  Ajustes se elija la de Nitu, y el cambio se aplica al volver a abrir.
  *Por qué:* la de Windows quedaba fea; en Linux una propia puede dar problemas en Wayland. Quitarla con la ventana ya
  abierta no funciona en Wayland: KDE sigue pintando la suya.
- **2026-12-28** · El código y la wiki se ordenan en carpetas por tema, con los mismos nombres.
  *Por qué:* con tantos ficheros sueltos costaba mantenerlo y había que leer demasiado. Reglas en
  [frontend.md](../../schema/arch/frontend.md#carpetas) y [wiki.md](../../schema/arch/wiki.md).
- **2026-12-29** · La licencia es GPL 3.0 (`GPL-3.0-only`), no MIT, con la autoría obligatoria y el nombre y el
  logo reservados (`NOTICE`).
  *Por qué:* la persona quiere que Nitu se pueda modificar, pero con créditos. Acepta que se distribuya.
- **2026-12-29** · En Linux solo se publica AppImage.
  *Por qué:* vale para casi cualquier distribución y se actualiza sin contraseña.
- **2027-01-01** · En Linux y macOS, Nitu se instala solo con una orden de `curl`. Se descartaron `.dmg`, AUR,
  Homebrew, `.deb`, `.rpm` y repositorios propios.
  *Por qué:* es una sola forma que explicar y mantener; en Mac evita el aviso de Apple, que un `.dmg` no evita sin pagar.
- **2027-01-01** · Los scripts de instalación se publican con cada release, no en la página web.
  *Por qué:* así corresponden siempre a la versión que instalan.
- **2027-01-01** · La versión de macOS se publica como Unstable, en la misma release que Linux y Windows.
  *Por qué:* nadie la ha probado en un Mac; quien la use cuenta los fallos.
- **2026-12-29** · El instalador de Windows no enseña pantalla de licencia.
  *Por qué:* lo ha decidido la persona.
- **2026-12-31** · En Windows, la Nitu de diario se instala con el instalador; si está abierta, solo se cambia su
  `nitu.exe`. Se descartó copiar el `.exe` y crear el acceso a mano, y cerrarla o pedir que se cierre.
  *Por qué:* Nitu se cambia desde Nitu, y el instalador en silencio la cerraría con sus terminales y agentes.
- **2026-12-31** · En Windows, Nitu se asegura solo en discos del equipo, no en carpetas de red ni de WSL.
  *Por qué:* lo ha decidido la persona; nadie las usa hoy y Java y los worktrees ahí piden otro trabajo.
- **2027-01-01** · GitHub compila y pasa los tests en Linux, Windows y macOS (Apple Silicon e Intel) con cada push a
  `develop`. Se descartó hacerlo solo al publicar o a mano.
  *Por qué:* un fallo en el otro sistema se ve enseguida, y en un repositorio público es gratis.
- **2026-12-29** · Las versiones se publican a mano desde `main` y salen en borrador.
  *Por qué:* la persona decide qué sale y cuándo.
- **2026-12-31** · No hay release ni README hasta tener Linux, Windows y macOS; la de Mac saldrá como «Unstable». La
  página web se prepara antes, escrita como si ya se pudiera descargar, y se publica con la release. Su parte de
  macOS se escribe en la fase 14.
  *Por qué:* así no queda todo para el final; de Mac todavía no hay información.
- **2026-12-29** · La clave privada que firma las versiones solo la tiene la persona.
  *Por qué:* quien la tenga puede publicar actualizaciones, y si se pierde nadie se puede actualizar.
- **2026-12-31** · El pegado del botón central se corta al soltarlo (`mouseup`), con [un solo
  arreglo](../shared/mouse.md) para toda la app. Se descartó escuchar `paste`.
  *Por qué:* ese evento llega a la propia terminal y no se distingue de un pegado pedido.
