---
description: "Lo que se pregunta la primera vez que se abre."
---

# Primera apertura

A quien abre Nitu sin proyectos y sin haber elegido nada le sale, por orden: la intro, las dos ventanas de agentes y
programas, y la pregunta por el proyecto. Con un `data.json` dañado o que no se ha podido leer no sale nada de esto,
y su [aviso](../../general/datos.md#datos) se ve.

**Intro.** A toda la ventana (`welcome-intro/`): logo, «Welcome to Nitu» («Bienvenido a Nitu» en español) en grande, con «Nitu» cambiando cada
0,26 s entre doce letras de terminal, y debajo, a un lado, el lema. Entra por partes. Con las animaciones reducidas se
queda quieto. «Empezar», `Intro` o `Esc` pasan a lo siguiente.

Bajo «Empezar», «English» y «Español» (son radios, cada nombre con su `lang`), con el activo marcado. Al pulsar uno
cambia toda la pantalla y se guarda; los pasos siguientes salen en ese [idioma](../../general/idiomas.md). Si no se
puede guardar, lo avisa y la marca vuelve al anterior.

La intro y los tres pasos van sobre el mismo fondo, como el de la web, y se funden de uno a otro. Los pasos no
llevan caja. Arriba a la izquierda, «Atrás» vuelve al anterior con lo que estaba elegido; también cuando las ventanas
salen sin la intro, y entonces desde la de agentes se vuelve a ella. Los lenguajes marcados se instalan al terminar,
no al pasar de paso.

**Agentes.** Sin haber elegido, sale «¿Qué agentes usas?» (`agents-choice/`), con los agentes instalados, marcados.
Debajo, en pequeño, que se podrán cambiar. «Continuar» guarda la elección; cerrar con `Esc`, los instalados. Si no se
puede guardar, lo dice, y al cerrarla no vuelve hasta reabrir la app. No sale con un `data.json` que no se ha podido
leer o está dañado, ni si ya hay algún agente escondido.

Sin ningún agente instalado no hay tarjetas: dice «No tienes ningún agente instalado.», con el botón «Abrir Ajustes»,
que abre [Ajustes](agentes-y-lenguajes.md#agentes) en «Agentes»; al cerrarlos se sigue con lo siguiente. `Esc` pasa
sin más. No se guarda la elección, así que otro día vuelve a preguntar.

**Programas.** Después sale «¿Con qué programas?» (`languages-choice/`), con los lenguajes de
[«Lenguajes»](agentes-y-lenguajes.md#lenguajes) sin marcar. A quien ya usaba Nitu le sale solo esta, una vez.
Bajo el título dice para qué son: «Instalarlos te permite ver los errores del código en tiempo real.»
Las tarjetas van en tres columnas, o menos si no caben. De entrada se ven Java, JavaScript y TypeScript; «Ver todos», abajo a la izquierda, despliega el resto y pone los títulos «Lenguajes», que encabeza también los tres primeros, y «Frameworks», desplegándose, y «Ver menos» lo recoge igual.

- «Continuar» instala lo marcado en segundo plano; si algo falla, lo dice un aviso flotante que no bloquea.
- «Saltar» y `Esc` no instalan nada. Las dos formas guardan `languagesChosen`.
- Si no se puede guardar, lo dice, y al cerrarla no vuelve hasta reabrir la app. No sale con un `data.json` que no
  se ha podido leer o está dañado.

**Proyecto.** Al final, «¿Quieres añadir un proyecto?» (`features/projects/components/project-question/`): «Abrir
carpeta» abre el selector del sistema y «Ahora no» (o `Esc`) deja en [el inicio](../projects/pantallas.md#pantallas).
