---
description: "Fase 4 del plan: estado de Claude y OpenCode en pestañas y proyectos, con sonido y notificación del sistema."
---

# Fase 4 · Estado y avisos

De un vistazo se sabe qué agente trabaja, cuál tiene una pregunta y cuál ha terminado, y Nitu avisa cuando no se está mirando. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **4.1 Los estados.** Traducir lo que manda cada agente a los tres de [Estado y avisos](tareas.md#estado-y-avisos), más «sin nada que decir», en funciones puras con test.
  - **Claude:** los hooks, con la traducción de `claude.ts` del prototipo, y OSC 7501 solo para saber que se ha concedido un permiso.
  - **OpenCode:** el registro general de OSC 7501. «Ha terminado» es pasar de trabajando a libre. Comprobar a mano una pregunta, un permiso y una interrupción.
  - Recién abierto o retomado no está «terminado», que era un fallo del prototipo. Interrumpir (`Esc` o `Ctrl + C`) y denegar un permiso no avisan: lo ha hecho la persona.
  - Al salir del agente o pasar la pestaña a shell, el estado desaparece.
  - Cerrar la ventana usa ya estos estados: pregunta si un agente trabaja o tiene una pregunta, no si ha terminado.
- [✅] **4.2 Los iconos.** En la pestaña y en la tarjeta del proyecto; con la tarjeta plegada, junto al nombre. El proyecto enseña el más urgente: pregunta, terminado, trabajando.
  - «Ha terminado» se quita al ver la pestaña con Nitu en primer plano.
  - Cada estado se distingue también sin color y se dice a los lectores de pantalla. El giro respeta reducir animaciones.
  - Una pestaña de agente lleva el icono del agente además del estado. Contraste comprobado en los dos temas.
- [✅] **4.3 Los avisos.** Sonido y notificación al pasar a «Tiene una pregunta» o «Ha terminado», solo si no se está viendo.
  - Se está viendo si Nitu tiene el foco y esa pestaña es la que se ve, del proyecto activo.
  - La notificación dice el agente, el proyecto y qué pasa, sin copiar el contenido de la conversación.
  - Un sonido corto y propio, incluido en la app. Comprobar que suena en Linux; si la vista web no puede, usar el de la notificación del sistema.
  - Varios avisos seguidos del mismo agente no se amontonan. Si las notificaciones están desactivadas en el sistema, no se insiste.
  - Lógica en una función pura con test: qué se avisa, con qué foco y con qué pestaña.
- [✅] **4.4 Ajustes de avisos.** Apartado «Avisos» con dos opciones, encendidas al empezar: «Sonido» y «Notificación del sistema». Al encender el sonido, suena una vez.
- [✅] **4.5 Comprobación.** Añadir `tauri-plugin-notification` a `stack.md`. Regla 6 y, según la 7 y la 8, con cada agente: trabajando, permiso concedido, permiso denegado, pregunta, interrupción y final; con la pestaña delante, detrás, en otro proyecto y con Nitu sin foco. La notificación y el sonido los confirma la persona en su sesión.
