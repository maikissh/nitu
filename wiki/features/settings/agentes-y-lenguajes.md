---
description: "Ajustes de agentes y de lenguajes."
---

# Ajustes de agentes y de lenguajes

## Agentes

Arriba, una tarjeta por cada uno de los [15 agentes](../terminals/catalogo.md) instalados, con su logo:

- Su nombre y, debajo, el comando con el que se abre en una terminal: el programa y sus argumentos fijos
  (`dsh-tui . --backend=dsh`, `opencode2 --standalone`).
- A la derecha, el interruptor que lo activa: apagado, no sale en el menú «+».
- «Opciones avanzadas», plegado y cerrado al entrar. Dentro, «Argumentos extra»: se separan respetando las comillas,
  sin pasar por una shell, y se aplican la próxima vez que se abra el agente. Si el texto no vale, el apartado se
  abre y no se puede cerrar hasta corregirlo.

Debajo, bajo «No instalados», una fila por cada uno de los demás: logo, nombre, comando y «Abrir web», que abre la suya en el
navegador. Mientras se comprueba, salen todos arriba, con «Comprobando…». Un agente recién instalado pasa arriba al
volver al apartado.

Al final, un aviso: solo Claude y OpenCode están probados, con los enlaces a las issues de Nitu en GitHub y a
`@ilymaiki` en X, que abren el navegador.

En los argumentos extra cada agente rechaza, diciendo por qué, solo lo que Nitu le pone a él:

| Agente | Rechaza |
| --- | --- |
| Claude y OpenCode | `--settings`, `--session-id`, `--resume`, `--session` y lo que empiece por `-r` o `-s` |
| Codex | `resume`, tal cual |
| GitHub Copilot | `--resume`, `--session-id`, `--new-session-id` y lo que empiece por `-r` |
| Cursor | `--resume`, `--continue`, `resume` y `ls`, tal cual |
| Antigravity | `--conversation`, `--continue`, `--resume` y lo que empiece por `-c` o `-r` |
| Grok | `--resume`, `--continue`, `--session-id` y lo que empiece por `-r`, `-c` o `-s` |
| Kimi | `--session`, `--resume`, `--continue` y lo que empiece por `-S`, `-r` o `-c` |
| Gemini y Qwen Code | `--resume`, `--session-id` y lo que empiece por `-r` |
| Pi | `--session`, `--resume`, `--session-id` y lo que empiece por `-r` |
| OpenCode 2 | `--standalone`, `--session` y lo que empiece por `-s` |
| DeepSeek Harness | `--backend`, `--resume`, `--continue`, `--session-id` y lo que empiece por `-c` |
| ZCode | `--resume`, `--continue` y lo que empiece por `-r` o `-c` |
| Muse | `resume`, `--last` y `--session-id`, tal cual |

Al desactivar un agente se quita lo que Nitu haya [escrito en su carpeta](../terminals/carpetas.md#poner-y-quitar).

Se guardan en `agents` de `data.json` ([datos](../terminals/abrir.md#datos)).

## Lenguajes

Qué se instala para [ver errores](../errors/lenguajes.md#lenguajes-instalados). Ninguno viene instalado. Código en
`language-settings-list/`; la lista, en `data/settings/languages/languages.ts`; instalar y quitar, en
`logic/language-installs.ts`.

- Hoy se pueden instalar TypeScript y JavaScript, que comparten paquete, HTML, CSS, SCSS, Java y los frameworks
  Angular, que necesita TypeScript, y Spring Boot, que necesita Java y comparte su paquete. Solo sale lo que ya funciona.
- Van en una rejilla de tarjetas, de dos por fila (una si no caben): primero los lenguajes, sin título propio, y
  debajo los frameworks, bajo «Frameworks».
- Cada tarjeta es una fila: icono, nombre con su estado debajo («Comprobando…», «Sin instalar», «Instalando…» o
  «Instalado», en verde) y, a la derecha, sus botones: «Instalar», una papelera para desinstalar, «Cancelar» mientras instala y, además, «Actualizar» si Nitu trae otra versión. La
  instalada sigue funcionando hasta actualizarla, y no se descarga nada sin pedirlo.
- Si algo falla, el motivo sale en la tarjeta y el botón para repetirlo pasa a «Reintentar».
- Todo va al momento: aquí no sale «Aplicar», y lo pendiente de otros apartados se conserva. La instalación sigue
  aunque se cierre Ajustes.
- «Preguntar por proyecto» (encendido al empezar) decide el [permiso](../errors/lenguajes.md#permiso) de los proyectos
  sin elegir.
- «Preguntar por proyecto» va debajo de las tarjetas, y al final, en pequeño, se avisa: «Nitu ocupa más con cada lenguaje que instalas.».
- Si un framework necesita un lenguaje sin instalar, o se quita uno que otro necesita, se pregunta abajo en
  `language-question/` antes de hacer las dos cosas.
- Lo elegido es `languages` de `data.json`, y `askErrorCheck`, el interruptor ([datos](../../general/datos.md#datos)). Un
  lenguaje cuenta como instalado si está elegido y su paquete está en el disco.
