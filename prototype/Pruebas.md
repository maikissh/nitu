# Hoja de pruebas del prototipo

Para instalar y compilar: [Linux](../docs/Linux.md) y [Windows](../docs/Windows.md). Pasa las pruebas **con el ejecutable**, no con `tauri dev`.

Antes de empezar:

- Crea una carpeta vacía para las pruebas (`mkdir nitu-pruebas`, en tu carpeta personal) y escribe su ruta completa en «Carpeta de trabajo».
- Arranca la app desde una terminal. La carpeta vacía en la barra significa tu carpeta personal.
- Apunta en la tabla `OK`, `Falla` (y qué pasa) o `No probado`.

## Equipo

| Dato | Linux | Windows |
| --- | --- | --- |
| Sistema y versión | CachyOS (base Arch), núcleo 7.3.9 | Windows 11 Pro, 10.0.26300 |
| Escritorio (Wayland o X11) y gráfica | KDE Plasma 6.8.4 en Wayland, Intel + RTX 3050. «Virtual» = pantalla virtual X11 (Xvfb), sin GPU | — |
| `claude --version` | 2.1.357 | 2.1.358 |
| Commit (`git rev-parse --short HEAD`) | `fb19499` más los cambios sin commit (`prototype/` aún no está en git) | `3c97009`; primera tanda con `tauri dev`, después con el ejecutable |
| Variables gráficas usadas | Ninguna. En virtual, `GDK_BACKEND=x11` | — |

## Resultados

| Nº | Prueba | Linux | Windows |
| --- | --- | --- | --- |
| 1 | Shell y carpeta de trabajo | OK (virtual, fish, carpeta personal temporal) | OK (PowerShell); la ruta inexistente y la vacía, sin confirmar |
| 2 | Pantalla completa y cambio de tamaño | OK (virtual, `vim` y `less` a varios tamaños; sin gestor de ventanas, maximizar no se ha probado) | OK: la ventana se reescala bien |
| 3 | Tildes, `ñ` y emojis | Pegar emojis OK (Wayland, persona) en terminal, editor y Claude; una primera copia no se pegó en la terminal, sin causa conocida. **Falla** (virtual): un emoji tecleado repite texto en la terminal y en Claude | **Falla**: en PowerShell los emojis se ven superpuestos. Tildes y `ñ`, bien; Claude, bien. La persona lo deja para la app final |
| 4 | Copiar y pegar | OK (Wayland, persona), dentro y fuera de la app | OK |
| 5 | Pegar varias líneas | OK (virtual, en fish y en Claude) | OK |
| 6 | Seleccionar con el ratón capturado | OK (virtual, en `vim`) | No probado |
| 7 | No quedan procesos al cerrar | OK (virtual, al pulsar «Shell» y al cerrar la ventana) | OK (ejecutable): al cerrar no queda `ping`; pulsando «Shell», sin confirmar |
| 8 | Interruptor de WebGL | Pendiente de la persona (GPU). En virtual, OK: apagado y activo, el texto se ve bien | OK: sin WebGL las letras se ven algo más largas, sin molestar |
| 9 | Abrir el archivo grande | OK (virtual: se abre coloreado y por debajo de 1 s). Cifras, abajo | OK |
| 10 | Recorrer el archivo | OK (Wayland, persona): se ve fluido | OK |
| 11 | Escribir mientras salen 100.000 líneas | OK (Wayland, persona): se ve fluido | OK |
| 12 | Escribir tras bajar con la rueda (memoria) | OK (Wayland, persona): no se congela. En virtual, tras «Recorrer archivo» el cursor cambia de sitio | OK |
| 13 | Claude: turno normal | OK (virtual), también «Cerrado» con `/exit` | OK |
| 14 | Claude: permiso | OK (virtual): al conceder, «Terminado»; al denegar, «Terminado» (evento `Interrupt`). Salen líneas `OSC 7501` | **Falla en parte** (ejecutable): pide permiso y, al conceder, acaba en «Terminado». Solo llega `OSC 7501;?`, ningún `state=`: según el código, sigue «Esperando» hasta que acaba la herramienta. Denegar, sin probar |
| 15 | Claude: pregunta con opciones | OK (virtual) | OK en parte: al cerrar la pregunta, Claude la da por interrumpida; el estado de la barra y elegir una opción, sin confirmar |
| 16 | Claude: interrupción con `Esc` | OK (virtual), con `Esc` y con `Ctrl + C` | No probado |
| 17 | Claude: tus hooks siguen funcionando | OK (virtual, con el hook de la carpeta de pruebas; los hooks personales no se han mirado aparte) | No probado |
| 18 | Claude: pegar una imagen | OK (Wayland, persona): la imagen se pega y Claude la interpreta | OK con `Alt + V` (no con `Ctrl + V`): sale «Pasting...» antes de pegarse |
| 19 | CLI → chat → CLI | OK (virtual): recuerda las dos palabras, mismo id, un solo proceso en cada paso | OK: recuerda la palabra; al pasar a chat, mismo id y la CLI se cierra (código 129). La vuelta a la CLI, sin registro |
| 20 | Chat: permiso denegado | OK (virtual); el aviso no reaparece al volver a entrar | Sin confirmar |
| 21 | Cambio a chat desactivado cuando toca | OK (virtual). Tras `/resume` no se ha probado; tras `/clear`, sí | Sin confirmar |
| 22 | Cerrar la app con Claude o el chat abiertos | OK (virtual, cerrando la ventana): sin procesos ni carpetas temporales | OK con Claude (ejecutable): sin procesos de la sesión ni carpetas temporales; con el chat, sin confirmar |

### Fallos en Linux

Vistos el 23/12/2026 con el ejecutable, en la pantalla virtual. No se han corregido.

- **Emoji en la terminal (prueba 3).** Al teclear de una vez `hola ñandú 🚀`, llega `hola ñandú  ñú 🚀`. Pasa en la shell y en Claude; `abc🚀`, el editor, el chat y pegar el emoji con `Ctrl + V` van bien. Las teclas eran simuladas (`xdotool`): **falta saber si pasa con tu teclado y con el selector de emojis** (`Meta + .`).
- **Cursor del editor tras «Recorrer archivo» (prueba 12).** Deja el cursor en una línea, pulsa «Recorrer archivo» y escribe: el texto entra en otra columna (al principio o al final de la misma línea). Bajando con la rueda no pasa.

## Cifras

Las medidas aparecen en la barra, la más reciente arriba, con `[WebGL activo]` o `[WebGL apagado]`. Hazlas con la casilla marcada y desmarcada, con la ventana del mismo tamaño.

| Medida | Se da por bueno | Linux con WebGL | Linux sin WebGL | Windows con WebGL | Windows sin WebGL |
| --- | --- | --- | --- | --- | --- |
| Abrir | Menos de 1 s | 33–49 ms | 32–33 ms | | |
| Recorrer: FPS de media / peor fotograma | Sin tirones | 57–58 FPS / 56–62 ms | 54–57 FPS / 52–103 ms | | |
| 100.000 líneas: tiempo / FPS | Sin retraso al escribir | 0,25–0,32 s / 46–60 FPS (peor 26–41 ms) | 0,27–0,46 s / 37–57 FPS (peor 31–60 ms) | | |

**Origen de las cifras de Linux:** ventana real en Wayland con GPU, el 23/12/2026, con una automedición temporal ya retirada y **antes** del arreglo de memoria del editor (solo actúa al escribir). No se han repetido con el ejecutable actual: las de la pantalla virtual no valen. Escribiendo durante una salida sostenida: mediana 26 ms y peor 52 ms con WebGL; 38 y 51 ms sin él.

Si al marcar «WebGL» pone `(fallo: …)`, apúntalo: las cifras «con WebGL» no valen.

## Terminal

### 1. Shell y carpeta de trabajo

1. Pulsa «Shell» y ejecuta `pwd`.
2. Pon en la carpeta una ruta que no exista y pulsa «Shell».
3. Borra la ruta y pulsa «Shell».

**Esperado:** 1) se abre tu shell (`$SHELL` en Linux, PowerShell en Windows) en la carpeta de pruebas. 2) sale en rojo «La carpeta de trabajo no existe o no es una ruta completa». 3) se abre en tu carpeta personal. Pulsar «Shell» otra vez sustituye la sesión anterior.

### 2. Pantalla completa y cambio de tamaño

1. Abre un programa de pantalla completa. Linux: `vim` o `less /etc/services`. Windows: `& "C:\Program Files\Git\usr\bin\vim.exe"`.
2. Agranda, encoge y maximiza la ventana.
3. Sal (`:q` en vim, `q` en less).

**Esperado:** el programa se redibuja a la medida del hueco, sin restos, y al salir vuelve la shell.

### 3. Tildes, `ñ` y emojis

1. Ejecuta `echo 'áéíóú ÁÉÍÓÚ ñ Ñ ü ¿¡ € 🚀👍'`, **escribiendo a mano** las tildes (tecla muerta) y la `ñ`.
2. Mete un emoji con el selector del sistema (Windows: `Win + .`; KDE: `Meta + .`), justo después de una `ñ`.
3. Repite la escritura en el editor, en Claude y en el chat.

**Esperado:** se ve igual que se ha escrito, sin caracteres repetidos, perdidos ni `�`, y el cursor queda en su sitio. Vigila el paso 2: en una prueba automática en Linux, un emoji tras una `ñ` añadió una `ñ` de más.

### 4. Copiar y pegar

| Paso | Esperado |
| --- | --- |
| Selecciona texto y pulsa `Ctrl + C`; pégalo en otra aplicación | Se copia y **la selección se quita** |
| Con `ping 127.0.0.1` (Windows: `ping -t 127.0.0.1`) en marcha, selecciona y pulsa `Ctrl + C` dos veces | La primera copia; la segunda interrumpe |
| `Ctrl + C` sin selección | Interrumpe |
| Copia en otra aplicación y pulsa `Ctrl + V` | Pega |
| Selecciona y pulsa `Ctrl + Shift + C`; después `Ctrl + Shift + V` | Copia y pega (en Windows, sin abrir el inspector) |

Di también si te resulta cómodo que la selección desaparezca al copiar (decisión pendiente de tu visto bueno).

### 5. Pegar varias líneas

Copia estas tres líneas en otra aplicación y pégalas en la shell:

```sh
echo uno
echo dos
echo tres
```

**Esperado:** si la shell admite pegado protegido (fish, bash o zsh actuales), quedan escritas sin ejecutarse hasta pulsar `Enter`. En PowerShell puede que se ejecuten una a una: apunta lo que haga. Pruébalo también dentro de Claude: debe quedar como un solo mensaje.

### 6. Seleccionar con el ratón capturado

1. Abre `vim` y ejecuta `:set mouse=a`, o abre Claude u otro programa que capture el ratón.
2. Selecciona texto con `Shift` + arrastrar y pulsa `Ctrl + C`.

**Esperado:** se selecciona y se copia. En Linux solo está probado en pantalla virtual.

### 7. No quedan procesos al cerrar

Linux:

1. En la shell, ejecuta `sleep 600 &` y después `sleep 601`.
2. Cierra la app. En otra terminal: `ps -eo pid,cmd | grep -E '[s]leep 60[01]'`.

Windows:

1. En la shell, ejecuta `ping -t 127.0.0.1`.
2. Cierra la app. En otro PowerShell: `Get-Process ping -ErrorAction SilentlyContinue`.

**Esperado:** no sale nada. Repítelo pulsando «Shell» en lugar de cerrar la app.

## Editor y rendimiento

### 8. Interruptor de WebGL

1. Desmarca y marca «WebGL» con texto en la terminal.

**Esperado:** pone `(apagado)` y `(activo)`; el texto se sigue viendo bien.

### 9. Abrir el archivo grande

1. Pulsa «Archivo grande».

**Esperado:** aparecen 50.000 líneas de TypeScript coloreadas y en la barra «Abrir: … ms», por debajo de 1.000. No se guarda nada en disco.

### 10. Recorrer el archivo

1. Pulsa «Recorrer archivo» y mira el editor durante 10 s sin tocar nada.

**Esperado:** baja hasta el final sin tirones. Apunta FPS y peor fotograma, y tu impresión. Prueba también con la rueda.

### 11. Escribir mientras salen 100.000 líneas

1. Abre el archivo grande.
2. Pulsa «100.000 líneas» y **escribe enseguida en el editor** hasta que acabe.

**Esperado:** la terminal acaba en `=== FIN ===`, escribes sin retraso visible y la barra da el tiempo y los FPS. El botón cierra lo que hubiera en la terminal (shell, Claude o chat).

### 12. Escribir tras bajar con la rueda (memoria)

En WebKitGTK había un fallo que subía la memoria a varios GB. Está corregido, pero **solo probado en una pantalla virtual X11**. Guarda antes tu trabajo.

1. Vigila la memoria. Linux, en otra terminal: `watch -n 1 'ps -C WebKitWebProcess -o pid,rss,cmd'` (`rss` en KB). Windows: Administrador de tareas, el grupo de «Nitu · Prototipo».
2. Abre el archivo grande, haz clic en la primera línea y baja mucho con la rueda.
3. Sin hacer clic, escribe una letra.
4. Vuelve a bajar y escribe `ñ`.
5. Vuelve a bajar y escribe `á` con la tecla muerta.
6. Repite los pasos 3 a 5 tras «Recorrer archivo».

**Esperado:** el editor vuelve al cursor, sale el carácter correcto una sola vez y la memoria no sigue subiendo. Si se dispara: Linux `pkill nitu-prototype`; Windows, finaliza la tarea.

## Claude

Usa la carpeta de pruebas vacía. El estado sale en «Claude: …» y los eventos en la barra, debajo de las medidas. **Recién abierto pone «Terminado»**, también en el diálogo de confianza de la carpeta.

### 13. Turno normal

1. Pulsa «Claude», acepta la carpeta y pide: `Cuenta del 1 al 20`.

**Esperado:** «Trabajando» y, al acabar, «Terminado». En los eventos, `UserPromptSubmit` y `Stop`. Al escribir `/exit`, «Cerrado».

### 14. Permiso

1. Sin modos que aprueben solos (ni «auto» ni «accept edits»), pide: `Crea la carpeta prueba-permiso con mkdir`.
2. Cuando pregunte, concede.
3. Repite con otro nombre y deniega.

**Esperado:** «Esperando» mientras pregunta; al conceder, «Trabajando» y después «Terminado». Al denegar, apunta el estado en el que se queda. El paso de «Esperando» a «Trabajando» usa la secuencia OSC 7501, no un hook: mira si salen líneas `OSC 7501;…` en los eventos.

### 15. Pregunta con opciones

1. Pide: `Usa la herramienta AskUserQuestion para preguntarme qué color prefiero, con tres opciones`.
2. Elige una.

**Esperado:** «Esperando» mientras pregunta (eventos `PreToolUse · AskUserQuestion` o `PermissionRequest · AskUserQuestion`), después «Trabajando» y «Terminado».

### 16. Interrupción con `Esc`

1. Pide: `Escribe un cuento muy largo` y pulsa `Esc` a mitad.

**Esperado:** «Terminado» enseguida (evento `Interrupt`). Haz lo mismo con `Ctrl + C` y apunta el estado.

### 17. Tus hooks siguen funcionando

La app añade sus hooks a los tuyos, sin tocar tus ajustes.

1. En la carpeta de pruebas, crea `.claude/settings.json` (carpeta `.claude` incluida) con:

```json
{ "hooks": { "Stop": [ { "hooks": [ { "type": "command", "command": "echo ok >> hook-propio.txt" } ] } ] } }
```

2. Pulsa «Claude», acepta la carpeta y haz una pregunta corta.

**Esperado:** se crea `hook-propio.txt` **y** el estado pasa a «Terminado». Si ya tienes hooks propios, comprueba que siguen saltando. Borra el archivo al acabar.

### 18. Pegar una imagen

1. Copia un recorte de pantalla al portapapeles (Windows: `Win + Shift + S`).
2. En Claude, pulsa `Ctrl + V`. Si no aparece `[Image #1]`, prueba `Alt + V`.
3. Envía: `¿Qué se ve en la imagen?`

**Esperado:** Claude describe la imagen. Apunta con qué tecla. En Linux solo está probado en pantalla virtual (en Linux puede necesitar `wl-clipboard` o `xclip`).

## Chat

El historial que ve el chat sale de los ficheros `.jsonl` de Claude, cuyo formato no está documentado: una versión nueva de Claude podría romperlo.

Comprobar qué procesos tienen la sesión:

Linux:

```sh
ps -eo pid,cmd | grep -E '[c]laude .*(--resume|--session-id)'
```

Windows (PowerShell):

```powershell
Get-CimInstance Win32_Process -Filter "Name='claude.exe' OR Name='node.exe'" | Where-Object CommandLine -Match '--resume|--session-id' | Select-Object ProcessId, Name, CommandLine
```

Tus otras sesiones de Claude también salen: fíjate en el id de la sesión de la prueba.

### 19. CLI → chat → CLI

1. Pulsa «Claude» y di: `Recuerda esta palabra: girasol42`. Apunta el id de «Abierto (sesión …)».
2. Con «Terminado», pulsa «Pasar a chat».
3. Comprueba los procesos.
4. Pregunta `¿Qué palabra te he dicho?` (envía con `Enter` o «Enviar»). Luego di: `Recuerda también: cometa7`.
5. Pulsa «Volver a la CLI», comprueba los procesos y pregunta por las dos palabras.

**Esperado:** el chat muestra los mensajes anteriores y recuerda `girasol42`; la CLI recuerda las dos; el id no cambia y **nunca hay más de un proceso** con la sesión.

### 20. Permiso denegado en el chat

1. En el chat, pide: `Crea la carpeta prueba-chat con mkdir`.

**Esperado:** no se crea y sale un aviso «Permiso denegado: …». Ese aviso no reaparece si sales del chat y vuelves a entrar. **Ojo:** si tus reglas o tu modo de Claude ya aprueban esa orden, el chat la ejecuta sin preguntar.

### 21. Cambio a chat desactivado

| Situación | Esperado |
| --- | --- |
| Claude recién abierto, sin mensajes | «Pasar a chat» desactivado |
| Claude trabajando o esperando | Desactivado |
| Después de `/clear` o `/resume`, antes del siguiente mensaje | Desactivado |
| Chat contestando | «Volver a la CLI» y «Enviar» desactivados; lo escrito se conserva |

### 22. Cerrar la app con Claude o el chat abiertos

1. Con Claude abierto en la terminal, cierra la app y comprueba los procesos.
2. Repite con el chat abierto.
3. Busca carpetas temporales. Linux: `ls -d /tmp/nitu-prototype-*`. Windows: `Get-ChildItem $env:TEMP -Filter 'nitu-prototype-*'`.

**Esperado:** no quedan procesos de la sesión ni carpetas `nitu-prototype-*`. Si la app se mata a la fuerza, la carpeta queda: se puede borrar.

## Impresión

Lo que decide es tu impresión; las cifras la apoyan.

| Pregunta de la fase 0 | Linux | Windows |
| --- | --- | --- |
| ¿Van fluidos la terminal y el editor? | Sí, como en Orca | Sí |
| ¿Se copia, se pega y se escribe bien? | Sí; un emoji no se pegó una vez en la terminal | Sí; los emojis se ven superpuestos y las imágenes se pegan con `Alt + V` |
| ¿Se sabe cuándo Claude ha terminado o está esperando? | Claude va bien | Sí se nota cuándo trabaja y cuándo termina; la espera de un permiso, sin confirmar |
| ¿Se pasa de CLI a chat sin perder la conversación? | Cambia a chat, pero el chat no gusta: se quiere el de Claude Code | Sí, recuerda la conversación |

## Sin probar en ningún sitio

- Windows: las cifras, y las pruebas marcadas arriba como no probadas o sin confirmar.
- Wayland real con teclado físico y teclas muertas.
- En Wayland real: copiar y pegar, pegar una imagen y seleccionar con `Shift` + arrastrar.
