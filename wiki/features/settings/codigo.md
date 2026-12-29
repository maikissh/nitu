---
description: "Ficheros de código de ajustes."
---

# Código

En `src/app/features/settings/`. Datos: [ajustes](../../data/settings/index.md).

## components

| Fichero | Qué hace |
| --- | --- |
| `settings-dialog` | `nt-settings-dialog`: la ventana y sus apartados; `-fonts` las letras de terminal. |
| `agent-settings-list` | `nt-agent-settings-list`: el apartado «Agentes». |
| `language-settings-list` | `nt-language-settings-list`: el apartado «Lenguajes». |
| `alert-settings-list` | `nt-alert-settings-list`: el apartado «Notificaciones». |
| `project-settings-list` | `nt-project-settings-list`: el apartado «Proyectos». |
| `upcoming-setting` | `button[ntUpcomingSetting]`: una opción «Próximamente». |
| `welcome-intro` | `nt-welcome-intro`: la intro de la primera apertura, con la elección de idioma. |
| `agents-choice` | `nt-agents-choice`: elegir agentes, o el aviso de que no hay ninguno. |
| `languages-choice` | `nt-languages-choice`: elegir lenguajes. |
| `language-question` | `nt-language-question`: pregunta por los lenguajes de un proyecto. |

## logic

| Fichero | Qué hace |
| --- | --- |
| `settings-draft` | `SettingsDraft`: cambios pendientes de «Aplicar». |
| `language-installs` | `LanguageInstalls`: instalar, cancelar y quitar lenguajes. |
| `issue-board-draft` | El tablero de issues dentro del borrador de Ajustes. |
