---
description: "Qué es Nitu y qué hace hoy."
---

# Qué es Nitu y qué hace hoy

**Native IDE for Terminal Users:** IDE de escritorio, ligero y de código abierto (GPL 3.0), para trabajar con
agentes de código en terminales. Con Tauri y Angular. El stack está en [stack.md](../../schema/arch/stack.md).

## Lo que hace hoy

La app está en la raíz del repositorio (`src/` y `src-tauri/`). Cómo arrancarla y compilarla, en
[linux.md](../../raw/so/linux.md) y [windows.md](../../raw/so/windows.md). Sus estilos y piezas comunes, en el
[catálogo](../design-system/index.md).

- Pone un icono en la bandeja del sistema con «Abrir», «Buscar actualizaciones» y «Cerrar» en el [idioma](idiomas.md) activo, con una línea tras «Abrir» (`tray.rs`). El icono se [elige](../features/settings/apariencia.md#icono-de-la-bandeja). La ✕ de la ventana la
  esconde ahí, con las terminales y los agentes en marcha; para salir, «Cerrar». Sin icono, la ✕ cierra la app.
- Abre una ventana de 1280 × 800 (mínimo 900 × 500), con la [barra de título](../features/settings/apariencia.md#barra-de-título)
  de Nitu en Windows y la del sistema en Linux. La interfaz no
  rebota al seguir desplazando más allá del final (`s03_base/_reset.scss`).
- Sin proyectos se ve el inicio; con alguno, el espacio de trabajo. Se abren y se quitan carpetas y se cambia
  entre ellas, también con `Ctrl + número` ([proyectos](../features/projects/index.md)).
- Enseña los worktrees de Git de cada proyecto, y los [crea y los borra](../features/projects/worktrees.md).
- Muestra el árbol de archivos del proyecto, donde también se crean, mueven, renombran y eliminan
  ([archivos](../features/files/index.md)).
- Cambia el árbol por la [lista de archivos modificados](../features/changes/index.md) desde el último commit, con
  sus líneas, y enseña el [diff](../features/changes/diff.md#diff) de cada uno en una pestaña.
- Con permiso, busca los [errores](../features/errors/index.md) de TypeScript, JavaScript, Angular, HTML, CSS, SCSS y Java del
  proyecto, y avisa de lo mal escrito en CSS, si se han
  [instalado esos lenguajes](../features/errors/lenguajes.md#lenguajes-instalados): los lista, marca en rojo o en azul
  sus archivos, carpetas y pestañas, y los subraya en los archivos abiertos mientras se escribe.
- Con `gh`, enseña en el bloque derecho las [issues](../features/issues/index.md) de GitHub del proyecto que están en su
  tablero. Desde ahí se [crean](../features/issues/acciones.md#crear), se
  [empiezan](../features/issues/acciones.md#empezar-y-abrir-agente) con un agente que las recibe escritas y sin enviar (si se quiere, [en un worktree](../features/issues/acciones.md#empezar-en-un-worktree)), y se
  [terminan](../features/issues/acciones.md#terminar).
- Abre archivos en pestañas y los edita y guarda ([editor](../features/editor/index.md)). Se ponen al día solos
  cuando [cambian en el disco](../features/editor/guardado.md#cuando-cambia-en-el-disco), y avisan si hay algo sin
  guardar.
- Revisa la [ortografía](../features/editor/ortografia.md) de los `.md` con formato, en español y en inglés.
- Abre shells y [15 agentes de código](../features/terminals/catalogo.md) en pestañas junto a los archivos, y
  retoma sus [conversaciones](../features/terminals/conexion.md) ([terminales](../features/terminals/index.md)).
- Divide el centro hasta en cuatro [zonas](../features/projects/espacio-de-trabajo.md#zonas), cada una con sus pestañas, que se arrastran; las de
  terminal, además, se [renombran y se fijan](../features/editor/ordenar-y-fijar.md).
- Manda lo marcado en el editor o en el diff, o un error,
  [al agente](../features/terminals/enviar.md#enviar-al-agente), sin enviar el mensaje.
- Enseña si trabajan, preguntan o han terminado, y avisa con sonido y notificación
  ([estado y avisos](../features/terminals/agentes.md#estado-y-avisos)).
- Busca en el proyecto archivos por nombre y texto ([búsquedas](../features/search/index.md)).
- En [Ajustes](../features/settings/index.md) se elige el idioma y el tema, se reducen las animaciones, se ajustan el editor, las
  terminales, los agentes, los [lenguajes](../features/settings/agentes-y-lenguajes.md#lenguajes), las notificaciones y, de cada proyecto, su color, icono y tablero de issues, y se [cambian los atajos](../features/settings/atajos.md) y se ve la versión.
- Al reabrirla vuelven los proyectos, las pestañas (las terminales, sin su texto) y los textos sin guardar
  ([cómo](../features/editor/guardado.md#al-cerrar-y-reabrir)).
- El menú del clic derecho del sistema solo sale donde se copia o se pega (campos de texto, terminales y texto
  marcado): el resto lo ofrecía «Recargar», que corta las terminales y los agentes.
- Los atajos salen de una sola lista, `SHORTCUTS` (`data/values/shortcuts/`), con las teclas de fábrica de cada sistema.
- Temas oscuro, claro y el del sistema. El inicial es el oscuro.
- [Inglés (al empezar) y español](idiomas.md).
- Busca versiones nuevas, avisa y, desde un instalador, se
  [actualiza](../features/settings/actualizaciones.md). Todavía no hay ninguna
  [publicada](apps-y-plataformas.md#instaladores-y-publicación).
- Zoom de la interfaz ([Ajustes](../features/settings/apariencia.md#zoom)).
- El tamaño de la ventana y si estaba maximizada se guardan al cerrarla, en `window.json` junto a `data.json`
  (`window_size.rs`).
