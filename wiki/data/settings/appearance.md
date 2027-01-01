---
description: "Tema, idioma, animaciones, zoom, barra de título, bandeja y tamaños de letra."
---

# appearance

En `src/app/data/settings/appearance/`.
| Fichero | Qué hace |
| --- | --- |
| `theme.ts` | El tema elegido. |
| `locale.ts` | El [idioma](../../general/idiomas.md) elegido, el de quien empieza y el de unos datos sin idioma. |
| `motion.ts` | Reducir animaciones. |
| `zoom.ts` | El zoom y su cambio con la rueda. |
| `webview-zoom.ts` | Aplica el zoom a la ventana. |
| `title-bar.ts` | La barra de título elegida y cuándo se pinta la de Nitu. |
| `window-frame.ts` | Pone o quita la barra del sistema (solo en Windows), dice si la ventana la tiene, minimiza, maximiza, cierra y reinicia. |
| `tray-icon.ts` | El icono de la bandeja elegido y la imagen de cada uno. |
| `system-tray.ts` | Pide a Rust que cambie el icono y los textos del menú, y escucha «Buscar actualizaciones». |
| `app-menu.ts` | Manda a Rust los textos del [menú de macOS](../../rust/app.md#el-menú-de-macos) y escucha «Acerca de» y «Ajustes…». |
| `font-sizes.ts` | Los tamaños de letra que se pueden elegir. |
