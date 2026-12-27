# Novedades de Nitu

Lo que Nitu aporta, como referencia para el README, los vídeos y las publicaciones.

- Comparado con Orca el 26/12/2026, leyendo su documentación oficial (`docs/site` de [stablyai/orca](https://github.com/stablyai/orca)) y parte de su código. No se ha probado Orca para esto.
- Orca cambia rápido: antes de publicar un «Orca no lo hace», volver a comprobarlo.
- Al terminar algo de «Lo que viene», se pasa arriba.

## La idea en una frase

Orca lo hace casi todo: bots, móvil, servidores remotos, navegador, Linear, Jira. Nitu hace menos a propósito: **archivos, terminales y agentes, sin nada que sobre**.

## Lo que hace distinto, ya hecho

| Qué | En Nitu | En Orca |
| --- | --- | --- |
| **Base ligera** | Tauri: usa la vista web del sistema | Electron, que lleva su propio navegador |
| **No se conecta a internet** | Solo consulta GitHub si usas las issues, y a través de `gh` con tu sesión. Por lo demás, solo salen a internet los programas que abres tú | Envía datos de uso seudónimos, que se pueden desactivar |
| **Uso de Claude sin tocar tu cuenta** | El porcentaje sale de lo que Claude Code ya da a su línea de estado. No lee credenciales ni consulta nada | Para la mayoría de agentes lo pide por internet con la sesión que ya tiene el agente |
| **Lo que sale en las terminales no se guarda** | El texto nunca va al disco, porque puede llevar contraseñas | Guarda el texto y lo recupera al reabrir |
| **HTML aislado del todo** | La vista previa ejecuta la página sin salida a internet | También la aísla, pero puede cargar fuentes de proveedores autorizados y abrir enlaces |
| **Un sonido para «Ha terminado» y otro para «Tiene una pregunta»** | O el mismo para los dos, entre cinco creados por la app | Deja elegir entre nueve sonidos o un archivo propio, pero en su código hay uno solo para todos los avisos |
| **Errores donde trabaja el agente** | Los de TypeScript y JavaScript, marcados en el editor y reunidos en una lista del proyecto, y enviados al agente con un clic. Es la razón por la que nació Nitu | En el índice de su documentación no aparece nada parecido |
| **Bloques separados** | Cada zona es un rectángulo redondeado con su espacio | Paneles pegados |
| **Blanco y negro** | El verde solo aparece en detalles | Temas y color de acento a elegir |

## Detalles que gustan

Hechos y buenos para enseñar en un vídeo. No está comprobado si Orca los hace igual, así que se cuentan sin decir que son exclusivos.

- **De la issue al agente en un par de clics**: «Empezar» la pasa a «Haciendo» en tu tablero de GitHub y abre Claude u OpenCode con la issue ya escrita, sin enviarla. Se crean y se terminan desde Nitu, que no hace commits ni push. Orca también trabaja con GitHub, así que no se cuenta como exclusivo.
- **Enviar al agente con `Ctrl + L`**: manda lo marcado en el editor con su archivo y sus líneas, también si no está guardado. Nunca envía el mensaje por ti, y no pega nada si el agente tiene una pregunta abierta, para no responderla sin querer.
- **Markdown que respeta tu archivo**: al editar con formato solo se reescribe lo que tocas, así que el diff no se llena de ruido.
- **Lo que no guardaste vuelve**, aunque la app se cierre de golpe (como mucho se pierde el último segundo).
- **El estado del agente se ve por la forma**, no solo por el color.
- **Sonidos de los avisos**: se prueban con un botón y se puede callar un caso con «Ninguno».
- **Primera apertura**: pregunta qué agentes usas y el menú «+» solo enseña esos.
- **Los agentes retoman su conversación al entrar en su pestaña**, no todos de golpe al arrancar.
- **Mover en el árbol sin perder nada**: arrastrando o con cortar y pegar, y con «Deshacer». Las pestañas abiertas pasan a la ruta nueva al momento, también con cambios sin guardar. Orca también mueve archivos en su árbol, así que la novedad no es mover; no está comprobado qué hace con las pestañas.
- **Imágenes**: un clic amplía justo donde pulsas.
- **Eliminar manda a la papelera**, sin preguntar y pudiendo recuperarlo (en Linux).
- **Ajustes ordenados**: una fila por opción, el tema se elige viendo su miniatura y lo que llegará sale marcado como «Próximamente».
- **Claro y oscuro con transición**: el tema nuevo se abre en círculo desde el botón al aplicar. Muy visual para un vídeo.
- **Reducir animaciones desde la app**, también el parpadeo del cursor de las terminales.
- **El editor a tu gusto**: ajuste de línea y tabulación, con efecto también en lo que ya está abierto.
- **Nitu se hace con Nitu**: hay una app de diario y otra de pruebas, con datos separados, para cambiarla mientras se usa.

## Lo que viene

Según el roadmap:

- **Errores de Angular** y de **Java con Spring Boot**, marcados y enviados al agente como los de TypeScript y JavaScript.
- Ver solo los errores nuevos que ha metido un agente.

## Lo que tienen los dos

Está bien contarlo como parte de Nitu, pero **no como novedad**:

- Agentes en terminales, su estado en la pestaña, y avisos con sonido y notificación.
- Volumen de los avisos y notificación del sistema por separado según el caso.
- Dividir la pantalla arrastrando pestañas.
- Editar Markdown con formato, y ver imágenes, PDF y HTML.
- Comandos rápidos, de todos los proyectos o de uno.
- Cambiar el tamaño de letra del código.
- Color e icono para cada proyecto. En Nitu, con iconos de programación y el color solo en el icono.
- Elegir la letra y el tamaño de las terminales.
- Comprobar si el archivo cambió en el disco antes de guardar.
- Lista de cambios y diff, con envío de sus líneas al agente (Orca además deja notas).
- Colores de git en el árbol, icono en la bandeja, zoom y uso de Claude.
- Recuperar las pestañas y divisiones al reabrir.
- Interfaz en español, gratis y con licencia MIT.

## Lo que no hay que decir

- **«Más rápido» o «gasta menos que Orca»**, sin cifras. `node scripts/measure-apps.mjs` mide las dos apps abiertas: con ese resultado, el equipo y la fecha, sí se puede.
- **«Funciona en Windows»**: lo hecho hasta ahora todavía no está adaptado ni probado.
- **«Funciona con cualquier agente»**: hoy, Claude y OpenCode.
- **«Privado» a secas**: Nitu no envía nada, pero los agentes que abres sí hablan con sus servicios.
- **Que los agentes siguen al salir de la app**: al esconderla en la bandeja, sí; al cerrarla del todo, se paran. En Orca siguen.
