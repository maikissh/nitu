---
description: "La lista de errores, sus mensajes y el envío al agente."
---

# La lista de errores, sus mensajes y el envío al agente

## La lista

**Abrirla**

- En el título del panel, un botón junto al de [cambios](../changes/index.md) alterna entre el árbol y los errores. El
  título pasa a «Errores».
- El botón lleva el número de errores, sin los avisos, hasta «99+». Sin errores o sin permiso no sale: con solo
  avisos la lista los enseña igual.
- `Ctrl + Shift + M` («Mostrar los errores») solo la muestra. Enseña el bloque derecho si está escondido, pone el foco
  en la lista y vacía el buscador de archivos. No actúa con un diálogo abierto ni con el foco en una terminal.

**Qué enseña**

- Agrupada por archivo, ordenada por ruta, y dentro por línea y columna.
- De cada archivo: icono, nombre en rojo, carpeta en gris y número de errores, y aparte el de avisos en azul. Con
  solo avisos, el nombre va en azul. Primero los errores y después los avisos. Se pliega con un clic.
- De cada error o aviso: su icono (círculo rojo o triángulo azul, que también oyen los lectores de pantalla), la
  primera línea de su mensaje, recortada, y su línea. Al pasar el ratón sale el mensaje entero, con su código si
  lo tiene (`TS2322` o `NG8002`).
- Pulsar un error, o `Intro`, abre el archivo en su línea y su columna.
- El clic derecho sobre un error, `Ctrl + L` y las demás formas de [enviarlo](#enviar-al-agente).
- `↑` `↓` `Inicio` `Fin` mueven la selección. `←` pliega el archivo o sube desde un error a él; `→` despliega o entra;
  `Intro` sobre un archivo pliega o despliega.
- Al actualizarse conserva la posición, la fila elegida y lo plegado. Lo plegado no se guarda al cerrar la app.

## Enviar al agente

Se manda un error o un aviso cada vez, en el [idioma](../../general/idiomas.md) activo, y se pega sin mandar el mensaje. El
[formato y a qué agente va](../terminals/enviar.md#enviar-al-agente), en terminales.

| Desde | Cómo |
| --- | --- |
| La lista | Clic derecho sobre un error (también `Shift + F10` o la tecla de menú) y «Enviar al agente», o `Ctrl + L` con él elegido. La fila de un archivo no tiene envío |
| El editor | El botón «Enviar al agente» del [cuadro del error](../editor/codigo-del-editor.md#errores-subrayados) |

El código que acompaña al error sale de lo que hay en el editor, guardado o no. Si el archivo aún no se ha cargado, de
su texto sin guardar y, si no tiene, del disco.

## Mensajes

| Cuándo | Texto |
| --- | --- |
| Comprobando, sin errores que enseñar | «Comprobando…» |
| Sin errores | «No hay errores de TypeScript»; solo con JavaScript instalado, «No hay errores de JavaScript»; con Angular, HTML, CSS o SCSS instalado, o en un proyecto de Java, «No hay errores» |
| Nada instalado que revise este proyecto, y nada que ofrecer | «No hay nada que revisar» |
| El proyecto usa un lenguaje sin instalar | La tarjeta «Te falta por instalar», con cada lenguaje y su icono, y «Instalar», que instala ahí mismo todo lo que falta («Instalando…») y al acabar retira la tarjeta |
| Sin `tsconfig.json` ni `jsconfig.json`, y sin HTML, CSS ni SCSS instalado | «Este proyecto no tiene configuración de TypeScript» |
| Ninguna configuración tiene TypeScript | «No hay TypeScript instalado en este proyecto: ejecuta «npm install»» |
| Solo le falta a algunas | «No hay TypeScript instalado en «carpeta»: ejecuta «npm install».», y se comprueba el resto |
| Falta Angular en alguna carpeta que lo declara | «No hay Angular instalado en «carpeta»: ejecuta «npm install».» |
| Sin Node | «No se encuentra Node» |
| La revisión de HTML y estilos falla | «La revisión de estilos y HTML ha fallado: » y la primera línea de lo que dice |
| No se puede ejecutar | «No se han podido revisar los estilos y el HTML: » y el motivo |
| `tsc` falla sin dar errores | «TypeScript ha fallado: » y la primera línea de lo que dice |
| `tsc` no se puede ejecutar | «No se ha podido ejecutar TypeScript: » y el motivo |
| El compilador de Angular falla | «Angular ha fallado: » y la primera línea de lo que dice (con un TypeScript que no le encaja, «The Angular Compiler requires TypeScript…») |
| El compilador de Angular no se puede ejecutar | «No se ha podido ejecutar Angular: » y el motivo |
| Cargando el proyecto de Java | «Preparando el proyecto de Java…» |
| Sin Java | «Falta Java 25 o posterior para ver los errores de Java: instálalo con el gestor de paquetes de tu sistema y vuelve a abrir Nitu.» |
| Java anterior a 25 | «Tienes Java 17 y hace falta Java 25 o posterior: instálalo con…» |
| `jdtls` se cierra solo por segunda vez | «El servidor de Java se ha cerrado dos veces: pulsa «Actualizar» para volver a intentarlo.» |
| El proyecto de Java no carga | «No se ha podido cargar el proyecto de Java: » y «no hay conexión a internet para descargar sus dependencias.», «mira el error en su archivo de construcción.» o «comprueba que se construye desde una terminal.» |
| No se puede preparar el espejo o los datos de `jdtls` | «No se ha podido preparar: » y el motivo |
| Un servidor se cierra solo por segunda vez (igual con «Angular» y con «HTML y estilos») | «El servidor de TypeScript se ha cerrado dos veces: los errores salen solo al comprobar el proyecto.» |
| Un servidor no se puede arrancar, por segunda vez | «El servidor de TypeScript no funciona. » y el motivo |
