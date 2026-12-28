---
description: "Ajustes de agentes y de lenguajes."
---

# Ajustes de agentes y de lenguajes

## Agentes

Una tarjeta por cada uno de los que funcionan ([agentes](../terminals/agentes.md#agentes)), con su logo:

- Si está instalado.
- «Mostrar en el menú «+»». Sin instalar tampoco sale.
- «Argumentos extra»: se separan respetando las comillas, sin pasar por una shell, y se aplican la próxima vez que
  se abra el agente. Se rechazan, diciendo por qué, los que pone Nitu: `--settings`, `--session-id`, `--resume`,
  `--session` y lo que empiece por `-r` o `-s`, en cualquier agente.

Se guardan en `agents` de `data.json` ([datos](../terminals/abrir.md#datos)).

## Lenguajes

Qué se instala para [ver errores](../errors/lenguajes.md#lenguajes-instalados). Ninguno viene instalado. Código en
`language-settings-list/`; la lista, en `data/settings/languages/languages.ts`; instalar y quitar, en
`logic/language-installs.ts`.

- Hoy se pueden instalar TypeScript y JavaScript, que comparten paquete, HTML, CSS, SCSS, Java y los frameworks
  Angular, que necesita TypeScript, y Spring Boot, que necesita Java y comparte su paquete. Solo sale lo que ya funciona, bajo los títulos «Lenguajes» y «Frameworks».
- Cada fila: icono, nombre, estado («Comprobando…», «Sin instalar», «Instalando…» o «Instalado») y sus botones:
  «Instalar», «Desinstalar», «Cancelar» mientras instala y, además, «Actualizar» si Nitu trae otra versión. La
  instalada sigue funcionando hasta actualizarla, y no se descarga nada sin pedirlo.
- Si algo falla, el motivo sale en la fila y el botón para repetirlo pasa a «Reintentar».
- Todo va al momento: aquí no sale «Aplicar», y lo pendiente de otros apartados se conserva. La instalación sigue
  aunque se cierre Ajustes.
- «Preguntar por proyecto» (encendido al empezar) decide el [permiso](../errors/lenguajes.md#permiso) de los proyectos
  sin elegir.
- Arriba se avisa: «Nitu ocupa más con cada lenguaje que instalas.».
- Si un framework necesita un lenguaje sin instalar, o se quita uno que otro necesita, se pregunta abajo en
  `language-question/` antes de hacer las dos cosas.
- Lo elegido es `languages` de `data.json`, y `askErrorCheck`, el interruptor ([datos](../../general/datos.md#datos)). Un
  lenguaje cuenta como instalado si está elegido y su paquete está en el disco.
