---
description: "Ajustes: ventana con el tema, la lista de atajos y los datos de la app."
---

# Ajustes

Una ventana modal que se abre con el botón «Ajustes» de la cabecera del
[espacio de trabajo](../projects/index.md#espacio-de-trabajo). No tiene ruta propia. Código en
`src/app/features/settings/components/settings-dialog/`.

Los apartados van a la izquierda y su contenido a la derecha. Siempre se abre en «Apariencia».

| Apartado | Qué tiene |
| --- | --- |
| Apariencia | El tema: «Oscuro», «Claro» o «Sistema», con radios nativos |
| Atajos | La lista de [atajos](../../design-system.md#componentes-y-piezas-de-shared), con las teclas del sistema. Solo se ven |
| Acerca de | Nombre, lema, versión, licencia MIT y «Creado por Nitu» |

- Se cierra con «Cerrar» o `Esc`, y el foco vuelve al botón.
- Con la ventana abierta no actúan los atajos de las pestañas ni los de las búsquedas.

## Tema

- Se aplica y se guarda al elegirlo, también en el editor. Si no se puede guardar, se avisa y se queda el
  anterior.
- El inicial es «Oscuro». «Sistema» sigue a `prefers-color-scheme`.
- Con `gtk-application-prefer-dark-theme=true` en la configuración de GTK, WebKitGTK puede quedarse en oscuro
  con «Sistema». Sin comprobar en una sesión Wayland de KDE.
- El dato es `theme` de `data.json` ([datos](../../overview.md#datos)); la regla, en `data/settings/theme.ts`.

## Versión

Solo se escribe en `package.json`. `tauri.conf.json` la lee de ahí y la app la pide a Tauri. Si no se puede
leer, sale «No disponible».

## Decisiones

- **2026-12-24** · Ajustes solo enseña lo que funciona: ni apartados vacíos ni opciones sin efecto.
  *Por qué:* una opción que no hace nada confunde.

## Pendiente

- Hacer la ventana más grande.
