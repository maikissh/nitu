---
description: "Los 15 agentes: cómo se detectan y se abren, y qué hace cada uno."
---

# Los 15 agentes

La lista es `AGENTS` (`data/terminals/agents/agents.ts`), en este orden, que es el del menú «+» y el de Ajustes.
Cada uno tiene su [logo](../../shared/icon.md) y su web.

| Agente | Se busca | Se abre con | Estado, avisos y retomar |
| --- | --- | --- | --- |
| Claude | `claude` | `claude` | Sí |
| Codex | `codex` | `codex` | [Sí](conexion.md#codex) |
| OpenCode | `opencode` | `opencode` | Sí |
| GitHub Copilot | `copilot` | `copilot` | Sí |
| Cursor | `cursor-agent` | `cursor-agent` | [Sí](carpetas.md#cursor) |
| Gemini | `gemini` | `gemini` | Sí |
| Pi | `pi` | `pi` | Sí |
| Antigravity | `agy` | `agy` | [Sí](carpetas.md#antigravity) |
| Grok | `grok` | `grok` | [Sí](carpetas.md#grok) |
| Qwen Code | `qwen` | `qwen` | Sí |
| Kimi | `kimi` o `kimi-code` | el que se encuentre | [Sí](carpetas.md#kimi) |
| DeepSeek Harness | `dsh-tui` o `dst`, y además `dsh` | `dsh-tui . --backend=dsh` | [Sí](conexion.md#deepseek-harness) |
| ZCode | `zcode` | `zcode` | [Sí](carpetas.md#zcode) |
| Muse | `muse` | `muse` | [Sí](carpetas.md#muse) |
| OpenCode 2 | `opencode2` | `opencode2 --standalone` | Sí |

## Detectar y abrir

- El programa se busca en el `PATH` de la shell de la persona, con 3 s de límite; si falla, en el de la app (en
  Windows, siempre en el de la app). Se vuelve a mirar al abrir el menú, el apartado de Ajustes y la pregunta inicial.
- Con varios nombres vale el primero que esté. DeepSeek Harness solo cuenta como instalado si además está `dsh`
  (`dsh-tui` es de terceros y `dsh`, el oficial).
- Usan la configuración y los permisos normales de la persona, más los
  [argumentos extra](../settings/agentes-y-lenguajes.md#agentes). A Muse no se le pasa `--trust-workspace`: la
  confianza en la carpeta la da la persona.
- Si Nitu se ha abierto desde un Claude Code, las terminales no heredan las variables de esa sesión.
- Al salir del agente, la pestaña pasa a ser una shell en su carpeta, con lo que había en pantalla. Si no se
  puede abrir, además lo dice en rojo.

## Sin estado ni retomar

Hoy no hay ninguno. Un agente de la lista sin `launch` se abre y se usa, pero sin marca de estado, avisos ni título,
y su pestaña no guarda la conversación.

## Escritos en una shell

Con cualquiera de los 15 escrito a mano, la pestaña [toma su nombre y su logo](abrir.md#abrir). Valen los nombres de
«Se busca» y el del proceso: `zcode-cli` para ZCode y `dsh` para DeepSeek Harness, así que `dsh` a secas cuenta como
él. Con un intérprete delante, solo se reconoce `node`. En Windows valen también `.exe`, `.cmd`, `.bat` y `.ps1`, sin
distinguir mayúsculas, y un `node` que ejecuta el paquete de npm del agente (`packages`).
