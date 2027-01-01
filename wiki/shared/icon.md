---
description: "Los iconos."
---

# icon

En `src/app/shared/icon/`.

`<nt-icon name="…">`: `angular`, `antigravity`, `arrow-right`, `bell`, `book`, `bot`, `braces`, `check`, `chevron-down`, `chevron-right`, `circle-alert`, `circle-check`, `circle-dot`, `claude`, `code`, `codex`, `columns`, `copilot`, `copy`, `cursor`, `cut`, `database`, `dsh`, `duplicate`, `external-link`, `eye`, `file`, `file-braces`, `file-code`, `file-diff`, `file-plus`, `file-text`, `folder`, `folder-open`, `folder-plus`, `gemini`, `git-branch`, `globe`, `grok`, `house`, `info`, `kimi`, `lang-angular`, `lang-css`, `lang-html`, `lang-java`, `lang-javascript`, `lang-scss`, `lang-spring-boot`, `lang-typescript`, `list`, `list-ordered`, `loader`, `markdown`, `message-question`, `muse`, `opencode`, `package`, `panel-left`, `panel-right`, `paste`, `pencil`, `pi`, `pin`, `pin-off`, `play`, `plus`, `quote`, `qwen-code`, `refresh`, `rocket`, `rows`, `rust`, `search`, `section-about`, `section-agents`, `section-alerts`, `section-appearance`, `section-editor`, `section-languages`, `section-projects`, `section-shortcuts`, `section-terminals`, `server`, `settings`, `square-check`, `square-terminal`, `star`, `tauri`, `terminal`, `trash`, `triangle-alert`, `window-maximize`, `window-minimize`, `window-restore`, `x`, `zcode`. Es decorativo (`aria-hidden`). Su tamaño se cambia con `--icon-size`.

Los archivos están en `public/icons/`, por [carpetas según su uso](../../schema/arch/frontend.md#iconos), y `icon-files.ts` dice cuál es
el de cada nombre; `icon-name.ts`, los nombres. Los de un color se pintan como máscara con el color del texto; los
que traen los suyos van como imagen.

`tauri`, `angular` y `rust` son sus logos, para la fila «Stack» de [«Acerca de»](../features/settings/ventana.md#acerca-de).

La mayoría son SVG de [Lucide](https://lucide.dev), con su licencia en `public/icons/LICENSE`. Solo
los que se usan, sin el paquete. De los `lang-*`, los de TypeScript, JavaScript, HTML, CSS y Angular son sus logos;
`lang-scss`, `lang-java` y `lang-spring-boot` son de Lucide, porque sus logos están reservados o no admiten uso
comercial.

## Logos de los agentes

No son de Lucide: son marcas de sus dueños, con el origen y la licencia de cada uno en `public/icons/LICENSE`.
El nombre de cada logo es el `AgentId` del agente; OpenCode 2 usa el de OpenCode.

| Cómo van | Cuáles |
| --- | --- |
| SVG en `public/icons/agents/`, con su color de marca | `claude` |
| SVG en `public/icons/agents/`, del color del texto | `codex`, `copilot`, `cursor`, `dsh`, `grok`, `opencode`, `pi`, `qwen-code`, `zcode` |
| Archivo en `public/icons/agents/`, con sus colores | `antigravity` y `kimi` (SVG), `gemini` y `muse` (PNG) |

- DeepSeek (`dsh`) y Qwen son azules en origen y aquí van del color del texto. `kimi` es el logo de Kimi Code.
- `gemini` y `muse` son el PNG que lleva Orca, porque no se encontró un SVG oficial.
