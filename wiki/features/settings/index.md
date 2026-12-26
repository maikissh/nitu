---
description: "Ajustes: ventana con el tema, los agentes, los avisos, la lista de atajos y los datos de la app."
---

# Ajustes

Una ventana modal grande, casi como la de la app, que se abre con el engranaje del panel de proyectos del
[espacio de trabajo](../projects/index.md#espacio-de-trabajo). No tiene ruta propia. Código en
`src/app/features/settings/components/settings-dialog/`.

Los apartados van a la izquierda y su contenido a la derecha. Con el engranaje se abre en «Apariencia»; desde el
[menú «+»](../terminals/index.md#menú-), en «Agentes».

| Apartado | Qué tiene |
| --- | --- |
| Apariencia | El tema: «Oscuro», «Claro» o «Sistema», con radios nativos |
| Agentes | Claude y OpenCode: [sus ajustes](#agentes) |
| Avisos | «Sonido» y «Notificación del sistema»: [avisos](#avisos) |
| Atajos | La lista de [atajos](../../design-system.md#componentes-y-piezas-de-shared), con las teclas del sistema. Solo se ven |
| Acerca de | Nombre de la app, «Nitu» o «Nitu Dev» ([las dos apps](../../overview.md#las-dos-apps)), lema, versión, licencia MIT y «Creado por Nitu» |

- Se cierra con «Cerrar» o `Esc`, y el foco vuelve al botón.
- Con la ventana abierta no actúan los atajos de las pestañas ni los de las búsquedas.

## Agentes

Solo los que funcionan ([agentes](../terminals/index.md#agentes)). De cada uno:

- Si está instalado.
- «Mostrar en el menú «+»». Sin instalar tampoco sale.
- «Argumentos extra»: se separan respetando las comillas, sin pasar por una shell, y se aplican al siguiente
  lanzamiento. Se rechazan, diciendo por qué, los que pone Nitu: `--settings`, `--session-id`, `--resume`,
  `--session` y lo que empiece por `-r` o `-s`, en cualquier agente.

Se guardan en `agents` de `data.json` ([datos](../terminals/index.md#datos)).

## Primera apertura

Sin haber elegido, sale «¿Qué agentes usas?» (`agents-choice/`), con Claude y OpenCode, si están instalados y los
instalados ya marcados. «Continuar» guarda la elección; cerrar con `Esc`, los instalados. Si no se puede guardar,
lo dice, y al cerrarla no vuelve hasta reabrir la app. No sale con un `data.json` que no se ha podido leer, ni si
ya hay algún agente escondido.

## Avisos

Las dos opciones empiezan encendidas y deciden cómo se [avisa](../terminals/index.md#estado-y-avisos). Al encender
el sonido, suena una vez. Se guardan en `alerts` de `data.json`.

## Tema

- Se aplica y se guarda al elegirlo, también en el editor. Si no se puede guardar, se avisa y se queda el
  anterior.
- El inicial es «Oscuro». «Sistema» sigue a `prefers-color-scheme`.
- Con `gtk-application-prefer-dark-theme=true` en la configuración de GTK, WebKitGTK puede quedarse en oscuro
  con «Sistema». Sin comprobar en una sesión Wayland de KDE.
- El dato es `theme` de `data.json` ([datos](../../overview.md#datos)); la regla, en `data/settings/theme.ts`.

## Zoom

Toda la interfaz, del 25 % al 500 % por los escalones habituales de un navegador, con `Ctrl + +`, `Ctrl + -` y `Ctrl + 0`. Con «Cambiarlo
también con Ctrl y la rueda del ratón» (desactivado al empezar), también con la rueda. Se guarda como `zoom` y
`wheelZoom` en `data.json`. Al cambiarlo sale un momento el porcentaje abajo en el centro (`c-zoom-badge`), siempre
del mismo tamaño. Dentro de la vista previa de HTML estos atajos no actúan.

## Versión

Solo se escribe en `package.json`. `tauri.conf.json` la lee de ahí y la app la pide a Tauri. Si no se puede
leer, sale «No disponible».

## Decisiones

- **2026-12-24** · Ajustes solo enseña lo que funciona: ni apartados vacíos ni opciones sin efecto.
  *Por qué:* una opción que no hace nada confunde.

## Pendiente

- Los apartados nuevos, según lleguen sus partes de la app.
