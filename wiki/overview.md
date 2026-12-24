---
description: "Qué es Nitu y lo aprendido en la fase 0 (fluidez, memoria, estado de Claude y pendientes)."
---

# Nitu

**Native IDE for Terminal Users:** IDE de escritorio, ligero y de código abierto (MIT), para trabajar con
agentes de código en terminales. Con Tauri y Angular. El stack está en [stack.md](../schema/arch/stack.md).

Hoy no hay app en el repositorio: la fase 0 fue un prototipo que ya se ha borrado.

## Plataformas

Se desarrolla y se prueba primero en Linux. Windows se adapta después de la fase 4.

## Fase 0 · Prueba rápida

Cerrada el 24/12/2026. Probada en CachyOS (KDE, Wayland, Intel y RTX 3050) y en Windows 11.

| Pregunta | Linux | Windows |
| --- | --- | --- |
| ¿Van fluidos la terminal y el editor? | Sí | Sí |
| ¿Se copia, se pega y se escribe bien? | Sí, con fallos menores | Sí, con fallos menores |
| ¿Se sabe cuándo Claude termina o espera? | Sí | Trabajando y terminado, sí. La espera de un permiso, mal |
| ¿Se pasa de CLI a chat sin perder la conversación? | Sí | Sí |

### Cifras en Linux

Con un TypeScript de 50.000 líneas y 100.000 líneas de salida en la terminal, con y sin WebGL:

- Abrir el archivo: 32–49 ms.
- Recorrerlo: 54–58 FPS de media, con tirones sueltos de hasta 103 ms.
- 100.000 líneas: 0,25–0,46 s.
- Memoria de la app: unos 470 MB recién abierta y 510 MB con el archivo grande, casi todo de la vista web.
  Medida en pantalla virtual, sin GPU. Cada sesión de Claude gasta aparte.

En Windows no se tomaron cifras.

## Lo que hay que tener en cuenta

| Qué | Dónde | Fase |
| --- | --- | --- |
| WebKitGTK sube la memoria a varios GB si CodeMirror recibe texto con el cursor fuera de la vista. Se arregla trayendo el cursor a la vista antes de escribir | Linux | 1 |
| Tras recorrer el archivo por código, el cursor cambiaba de columna (visto solo en pantalla virtual) | Linux | 1 |
| Un emoji tecleado repite texto en la terminal (visto solo en pantalla virtual) | Linux | 2 |
| Los emojis se ven superpuestos en PowerShell | Windows | Al adaptar Windows |
| Las imágenes se pegan en Claude con `Alt + V`, no con `Ctrl + V` | Windows | Al adaptar Windows |
| El historial del chat sale de los `.jsonl` de Claude, cuyo formato no está documentado | Los dos | 6 |

El arreglo del primer fallo está en el historial de git: `prototype/src/app/editor.ts`, commit `2c678c8`.

Sin probar en Windows: seleccionar con el ratón capturado, interrumpir con `Esc`, los hooks propios del
usuario y, en el chat, el permiso denegado.
