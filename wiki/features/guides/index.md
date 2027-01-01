---
description: "Guías: instalar en Linux, Windows y macOS."
---

# Guías

Ruta `#/linux`: un comando de `curl` que instala Nitu en cualquier distribución, lo que hace falta (Git y un
agente) y los fallos gráficos que más afectan, con el ejecutable en `~/.local/share/nitu-app/nitu`.

Ruta `#/windows`: pasos del instalador `.exe`, lo que hace falta (Git y un agente) y los fallos que más afectan.

Ruta `#/macos`: un comando que instala Nitu, lo que hace falta y el aviso de que todavía es inestable.

El contenido sale de `README.es.md`; lo de Windows, también de `raw/so/windows.md` de `develop`. No se actualiza
solo.

## Decisiones

- **2026-12-27** · Las guías solo llevan lo imprescindible para instalar.
  *Por qué:* lo pidió la persona.
- **2027-01-01** · Windows se instala con el `.exe` y macOS con el comando del README.
  *Por qué:* la persona pidió adaptar las guías al README.
- **2027-01-01** · En Linux y macOS, Nitu se instala solo con `curl`. No se ofrece `paru` ni AUR.
  *Por qué:* lo decidió la persona.
