---
description: "Reconocer y escribir los atajos de la app."
---

# shortcuts

En `src/app/shared/shortcuts/`. Las teclas vigentes las da `SettingsStore.shortcuts`; las de fábrica y sus reglas, en los
[datos de atajos](../data/settings/shortcuts.md). Se cambian en [Ajustes](../features/settings/atajos.md).

| Función | Qué hace |
| --- | --- |
| `shortcutFor` | Qué atajo es una pulsación, y con qué número. |
| `formatShortcut`, `formatShortcutFor` | Las teclas como texto, «X + Y», con sus nombres en el [idioma](../general/idiomas.md#los-textos) activo. |
| `isKeptInTerminal`, `belongsToTerminal` | Si en una terminal se lo queda Nitu o va al programa. |
| `holdShortcuts` | Calla todos los atajos hasta que se suelta. |
| `captureKeydown` | Escucha las teclas en captura, antes que lo de dentro. |

Los nombres de los atajos están en los textos.
