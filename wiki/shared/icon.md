---
description: "Los iconos."
---

# icon

En `src/app/shared/icon/`.

`<nt-icon name="…">`: `angular`, `antigravity`, `arrow-right`, `bell`, `book`, `bot`, `braces`, `check`, `chevron-down`, `chevron-right`, `circle-alert`, `circle-check`, `circle-dot`, `claude`, `code`, `codex`, `columns`, `copilot`, `copy`, `cursor`, `cut`, `database`, `dsh`, `duplicate`, `external-link`, `eye`, `file`, `file-braces`, `file-code`, `file-diff`, `file-plus`, `file-text`, `folder`, `folder-open`, `folder-plus`, `gemini`, `git-branch`, `globe`, `grok`, `house`, `info`, `keyboard`, `kimi`, `lang-angular`, `lang-css`, `lang-html`, `lang-java`, `lang-javascript`, `lang-scss`, `lang-spring-boot`, `lang-typescript`, `list`, `list-checks`, `list-ordered`, `loader`, `markdown`, `message-question`, `muse`, `opencode`, `package`, `palette`, `panel-left`, `panel-right`, `paste`, `pencil`, `pi`, `pin`, `pin-off`, `play`, `plus`, `qwen-code`, `quote`, `refresh`, `rocket`, `rows`, `rust`, `search`, `server`, `settings`, `star`, `tauri`, `terminal`, `trash`, `triangle-alert`, `x` o `zcode`. Es decorativo (`aria-hidden`). Su tamaño se cambia con `--icon-size`

`tauri`, `angular` y `rust` son sus logos, para la fila «Stack» de [«Acerca de»](../features/settings/ventana.md#acerca-de).

Los iconos son SVG de [Lucide](https://lucide.dev) copiados en `shared/icon/`, con su licencia al lado. Solo
los que se usan, sin el paquete. De los `lang-*`, los de TypeScript, JavaScript, HTML, CSS y Angular son sus logos;
`lang-scss`, `lang-java` y `lang-spring-boot` son de Lucide, porque sus logos están reservados o no admiten uso
comercial.

## Logos de los agentes

No son de Lucide: son marcas de sus dueños, con el origen y la licencia de cada uno en `shared/icon/LICENSE`.
El nombre de cada logo es el `AgentId` del agente; OpenCode 2 usa el de OpenCode.

| Cómo van | Cuáles |
| --- | --- |
| SVG en `icon.html`, con su color de marca | `claude` |
| SVG en `icon.html`, del color del texto | `codex`, `copilot`, `cursor`, `dsh`, `grok`, `opencode`, `pi`, `qwen-code`, `zcode` |
| Archivo en `public/agents/`, con sus colores | `antigravity` y `kimi` (SVG), `gemini` y `muse` (PNG) |

- DeepSeek (`dsh`) y Qwen son azules en origen y aquí van del color del texto. `kimi` es el logo de Kimi Code.
- `gemini` y `muse` son el PNG que lleva Orca, porque no se encontró un SVG oficial.
