---
description: "Con qué consola ejecuta cada agente sus hooks en Windows y qué orden escribe Nitu para cada una."
---

# Hooks en Windows

Sale de la documentación o el código publicado de cada agente (mirado el 2027-01-01). Solo Claude y OpenCode se han
probado con el programa real; los demás, con el simulador.

| Agente | Consola en Windows | Lo que escribe Nitu |
| --- | --- | --- |
| Claude | Git Bash, o PowerShell si no está; con `args`, ninguna | `SessionStart` como programa y `args` |
| Codex | La de la persona (PowerShell) y, sin ella, `cmd /C` | Orden codificada |
| GitHub Copilot | PowerShell (su campo `powershell`) | PowerShell |
| Cursor | PowerShell | PowerShell |
| Gemini | PowerShell (`pwsh` o 5.1) | PowerShell |
| Antigravity | `cmd /C`; según un informe, escapa las comillas | Orden codificada, sin comillas |
| Grok | PowerShell, cambiable con `GROK_SHELL` | PowerShell sin `$`: lo toma por una variable suya y no ejecuta el hook |
| Qwen Code | `cmd` (Git Bash si se abre desde él), salvo `"shell": "powershell"` | En su carpeta pide PowerShell |
| Kimi | `cmd` | `cmd` |
| ZCode | `cmd`, salvo que el hook diga otra | `cmd` |
| Muse | No se ha encontrado | PowerShell, sin saber si vale |

- La orden codificada es `powershell -NoProfile -EncodedCommand …`: no lleva comillas, `%` ni `$`, así que ninguna
  consola la cambia. Arranca un PowerShell en cada aviso (unas décimas) y, con Antigravity, también fuera de Nitu.
- Las órdenes están en `windows/agents/hook_commands.rs`.
