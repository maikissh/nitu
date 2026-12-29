# Lo que Nitu aporta

Lo que no se suele encontrar en un IDE, ya hecho. Base para el README, los vídeos y las publicaciones.

## Los errores, donde trabaja el agente

El agente escribe, y los errores de lo que ha tocado aparecen solos, sin salir del IDE ni lanzar nada a mano.

- **TypeScript, JavaScript, Angular (también las plantillas), HTML, CSS, SCSS, Java y Spring Boot (con Lombok).**
- **De todo el proyecto**, no solo de los archivos abiertos: en una lista, y marcados en el árbol y en las pestañas.
- **Se vuelven a comprobar al cambiar los archivos en el disco**, los cambie quien los cambie.
- **Con el compilador de tu proyecto** en TypeScript y Angular, para que coincidan con lo que dirá la compilación.
- **Sin escribir nada en el proyecto.** Para Java se trabaja sobre un espejo, así que no aparecen carpetas de construcción.
- **Solo lo que se usa:** Nitu no trae ningún lenguaje de serie; cada uno se instala desde Ajustes.

## Enviar al agente

Con un clic o `Ctrl + L`, lo que se está mirando llega al agente con su contexto.

| Qué se envía | Qué le llega |
| --- | --- |
| Código del editor | El archivo, las líneas y el texto, también sin guardar |
| Líneas de un diff | El archivo, las líneas y qué se ha añadido o quitado |
| Un error | El archivo, la línea, el mensaje completo y el código que falla |
| Una issue de GitHub | Un agente nuevo con la issue ya escrita |

- **Nunca pulsa `Intro`:** el mensaje lo mandas tú.
- **No pega si el agente avisa de que tiene una pregunta o un permiso abiertos**, para no responderlos sin querer.
- Si el agente todavía está arrancando, espera a que esté listo.

## 15 agentes de código

Claude, Codex, OpenCode, OpenCode 2, GitHub Copilot, Cursor, Gemini, Pi, Antigravity, Grok, Qwen Code, Kimi, DeepSeek Harness, ZCode y Muse.

- **Se detectan los instalados** y se abren con tu configuración de siempre.
- **Estado a la vista:** trabajando, tiene una pregunta, ha terminado o ha fallado, en la pestaña y en el proyecto. Se distingue por la forma, no solo por el color.
- **Avisos** con sonido y notificación cuando terminan o preguntan y no estás mirando.
- **Cada pestaña retoma su conversación** al volver a abrir Nitu.
- **Escritos a mano en una terminal**, la pestaña toma su nombre y su logo.

No todos avisan de todo: por ejemplo, Cursor no avisa de que espera un permiso.

## Cuidado con lo tuyo

- **El texto de las terminales y de las conversaciones no se guarda**, porque puede llevar contraseñas.
- **Nitu no envía datos de uso.** Sale a internet cuando pides algo, como instalar un lenguaje o usar las issues; los agentes hablan con sus propios servicios.
- **La vista previa de HTML no tiene acceso a internet** ni a la app.
- **Lo que hay que escribir en la carpeta de un agente** para recibir sus avisos conserva lo tuyo y se quita al ocultar ese agente.

## Detalles para quien trabaja con agentes

- **Markdown con formato que respeta el archivo:** solo se reescribe lo que tocas, así el diff no se llena de ruido.
- **Las listas de tareas de un plan** se ven como casillas, con las hechas y las fallidas.
- **Ligero de base:** usa la vista web del sistema en vez de traer un navegador propio.
- **Nitu se hace con Nitu:** hay una app de diario y otra de pruebas, abiertas a la vez y con datos separados.

## Antes de publicarlo

- **Los 15 agentes están programados, no todos probados de verdad.** Con el agente real solo se han probado partes de Claude y OpenCode; el resto, casi todo con un simulador. Probar cada uno antes de enseñarlo.
- **Windows** todavía no está adaptado ni probado.
- **«Más rápido» o «gasta menos»**, solo con cifras medidas.
