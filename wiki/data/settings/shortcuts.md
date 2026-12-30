---
description: "Los atajos cambiados y sus reglas."
---

# shortcuts

En `src/app/data/settings/shortcuts/`.

| Fichero | Qué hace |
| --- | --- |
| `shortcut-settings.ts` | Los atajos vigentes, validar unas teclas, guardar y restablecer, y limpiar lo leído. |

- En `shortcuts` de `data.json` solo se guarda lo que difiere de fábrica, por el id del atajo, con las teclas del
  sistema en que se usa.
- Varios cambios se validan juntos sobre el resultado: si uno no vale, no se guarda ninguno.
- Al leer se descarta lo que no vale (id desconocido o teclas no permitidas) sin perder el resto. Con teclas repetidas,
  gana el atajo que las tiene de fábrica y, si ninguno, el primero de la lista.

Las teclas que se admiten, en [Ajustes](../../features/settings/atajos.md).
