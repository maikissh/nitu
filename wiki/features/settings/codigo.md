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
| `shortcut-settings-list` | `nt-shortcut-settings-list`: el apartado [«Atajos»](atajos.md); `-changes` las teclas pulsadas y lo pendiente. |
| `alert-settings-list` | `nt-alert-settings-list`: el apartado «Notificaciones». |
| `project-settings-list` | `nt-project-settings-list`: el apartado «Proyectos». |
| `about-settings` | `nt-about-settings`: el apartado [«Acerca de»](ventana.md#acerca-de). |
| `license-dialog` | `nt-license-dialog`: la ventana con la licencia. |
| `update-notice` | `nt-update-notice`: el [aviso de versión nueva](actualizaciones.md#buscar-sola-y-el-aviso). Lo pone `App`, que también empieza las búsquedas. |
| `title-bar` | `nt-title-bar`: la [barra de título](apariencia.md#barra-de-título) de Nitu. La pone `App`. |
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
| `update-state` | `UpdateState`: en qué momento está la [actualización](actualizaciones.md), buscar cada 24 horas, descargar y reiniciar. |
