---
description: "Lo que hay que tener en cuenta al cambiar la app."
---

# Lo que hay que tener en cuenta

| Qué | Dónde | Fase |
| --- | --- | --- |
| Con un emoji compuesto (unido con ZWJ), bash cuenta 4 columnas y la terminal 2. Los simples van bien, también tras `ñ` o tildes | Linux | Sin fase |
| Las banderas (emojis) salen como dos letras: la fuente de Windows no las dibuja | Windows | Sin fase |
| Claude pega imágenes con `Alt + V`: Nitu lo manda al pulsar `Ctrl + V` sin texto. OpenCode, con `Ctrl + V` | Windows | Resuelto |
| Pegar a mano varias líneas en PowerShell las ejecuta una a una | Windows | Sin fase |
| Un `Esc` suelto se quedaba retenido en la consola y no interrumpía a Claude: Nitu lo manda como tecla de Windows | Windows | Resuelto |
| Los tests de Rust no leen la carpeta real: en Windows `homedir()` mira `USERPROFILE`, no `HOME` (`isolate_home`) | Windows | Sin fase |
| En el AppImage, un programa lanzado con `Command::new` hereda su [entorno](../rust/terminales.md#el-entorno-dentro-del-appimage): se usa `environment::command` | Linux | Sin fase |

Los dos fallos de WebKitGTK en el editor que venían de esta fase (la memoria y la columna del cursor) están
resueltos: ver [editor](../features/editor/webkitgtk.md#cursor-y-selección-en-webkitgtk).

Sin probar en Windows: seleccionar con el ratón capturado y los hooks propios del usuario. Interrumpir con `Esc` y
denegar un permiso, probados solo con Claude.
