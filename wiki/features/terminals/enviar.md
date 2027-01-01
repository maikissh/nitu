---
description: "Enviar al agente y abrirlo con un texto escrito."
---

# Enviar al agente y abrirlo con un texto escrito

## Enviar al agente

`Ctrl + L`, o clic derecho y «Enviar al agente», en el [editor de código](../editor/codigo-del-editor.md#menú-del-clic-derecho),
en [Markdown con formato](../editor/markdown.md#menú-del-clic-derecho) y en el [diff](../changes/diff.md#diff). Un error se envía
[desde la lista o desde su cuadro](../errors/lista.md#enviar-al-agente).

- Desde el editor pega la ruta desde la carpeta del proyecto con sus líneas (`src/app/login.ts:12-20`, o `:12`) y debajo el
  texto en un bloque de código. Sin selección, la línea del cursor. Se quitan los caracteres de control salvo
  saltos y tabuladores (`data/terminals/agents/agent-message.ts`).
- Desde Markdown con formato pega lo mismo, con las líneas del archivo tal como se guardaría, contando la cabecera
  entre `---`. Van enteros los bloques que toca la selección (sin ella, el del cursor), como están escritos.
- Si no se puede saber con seguridad qué líneas son, pega la ruta sin ellas y el texto marcado. En una línea vacía,
  la ruta y un bloque vacío.
- Desde el diff pega `src/app/login.ts:12-20 (diff)` y debajo un bloque `diff` con cada línea precedida de `+`,
  `-` o un espacio. Los números son los del archivo de ahora. Si solo hay líneas quitadas, son los de antes:
  `src/app/login.ts (diff, líneas borradas 12-14)`, o `(diff, línea borrada 12)`. Lo plegado que quede dentro de lo
  marcado va como una línea `…`.
- Un error pega `src/app/login.ts:12`, debajo `Error TS2322: ` con el mensaje entero y sus líneas de detalle, y debajo
  la línea de código en un bloque. Un aviso dice «Aviso» en vez de «Error», y sin código queda `Aviso: ` o `Error: `. Si ocupa varias líneas, `:12-20` y van todas. Si no se puede leer el archivo o ya no
  llega a esas líneas, va sin bloque. También el mensaje va sin caracteres de control.
- Es un pegado normal (`xterm.paste`): nunca manda el mensaje.
- Va al último agente cuya terminal ha tenido el foco (`recentAgents`) y, si ninguno, a la última pestaña de
  agente. Su pestaña pasa a verse, con el foco.
- Si el agente no ha arrancado, arranca y se pega cuando está listo, con 30 s de límite.
- Listo es que acepta pegado (*bracketed paste*) y, además: en Claude y OpenCode, que ya ha mandado su estado por
  OSC 7501 y lleva 1 s sin escribir (o han pasado 5 s); en Windows, si no ha llegado ningún estado, basta con que acepte
  pegado y lleve 1 s sin escribir; en los demás que ha escrito algo y lleva
  1 s sin hacerlo.
- En un agente cuyos avisos no llegan (Codex mientras no se confíe en ellos, o ZCode con sus hooks desactivados), no
  se sabe si hay una pregunta abierta: el texto se pega en ella, sin `Intro`.
  Lo mismo pasa con un permiso de Cursor, que no lo avisa.
- No pega, y lo avisa, si no hay ningún agente, si tiene una pregunta o un permiso abiertos (podría
  responderlos), si se cierra o si no está listo a tiempo.

## Abrir un agente con un texto escrito

Lo usan [«Empezar» y «Abrir agente»](../issues/acciones.md#empezar-y-abrir-agente) de las issues: se abre una pestaña
nueva y el texto se pega en ella, con `AgentSending.sendToTab`. Va siempre a esa pestaña, no al último agente, y nunca
se pulsa `Intro`.

- Se pega cuando el agente está listo. Los 30 s de límite cuentan desde que se ve la pestaña: si es de otro proyecto,
  espera a que se entre en él.
- Con una pregunta o un permiso abiertos, espera sin pegar y pega al contestar. Si a los 30 s sigue abierta, se deja.
- Si la pestaña se cierra, el agente termina o no está listo a tiempo, no se pega en otro sitio. Un aviso dice por qué
  y lleva «Copiar el texto».
- Ese aviso no se quita solo: se va al copiar o al cerrarlo. Con varios, salen de uno en uno, y un aviso de «Enviar al
  agente» pasa delante mientras dura.
- Cada texto va a su pestaña, así que dos seguidos no se pisan. Lo que esté esperando no se guarda al salir de la app.

| Cuándo | Aviso |
| --- | --- |
| Pestaña cerrada o agente terminado | «Claude ya no está abierto y no se ha pegado el texto.» |
| La pregunta sigue abierta | «Claude tiene una pregunta o un permiso abierto y no se ha pegado el texto.» |
| No está listo | «Claude no está listo y no se ha pegado el texto.» |
| No se puede copiar | «No se ha podido copiar el texto.» |
