---
description: "Lo que hay que tener en cuenta al cambiar la app."
---

# Lo que hay que tener en cuenta

| Qué | Dónde | Fase |
| --- | --- | --- |
| Con un emoji compuesto (unido con ZWJ), bash cuenta 4 columnas y la terminal 2. Los simples van bien, también tras `ñ` o tildes | Linux | Sin fase |
| Los emojis se ven superpuestos en PowerShell | Windows | Al adaptar Windows |
| Las imágenes se pegan en Claude con `Alt + V`, no con `Ctrl + V` | Windows | Al adaptar Windows |
| En el AppImage, un programa lanzado con `Command::new` hereda su [entorno](../rust/terminales.md#el-entorno-dentro-del-appimage): se usa `environment::command` | Linux | Sin fase |
| El historial del chat sale de los `.jsonl` de Claude, cuyo formato no está documentado | Los dos | Sin fase |

Los dos fallos de WebKitGTK en el editor que venían de esta fase (la memoria y la columna del cursor) están
resueltos: ver [editor](../features/editor/webkitgtk.md#cursor-y-selección-en-webkitgtk).

Sin probar en Windows: seleccionar con el ratón capturado, interrumpir con `Esc`, los hooks propios del
usuario y, en el chat, el permiso denegado.
