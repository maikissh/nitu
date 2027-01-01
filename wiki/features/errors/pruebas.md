---
description: "Cómo se ha probado y sus medidas."
---

# Pruebas

## Medidas

En Linux, con un proyecto de 1.492 archivos TypeScript (unas 82.000 líneas, uno de 10.000) y TypeScript 6. La memoria
es la de todo el grupo de procesos de la app, sin el agente.

| Caso | Memoria |
| --- | --- |
| Búsqueda de errores apagada | ~330 MB |
| Al abrir el proyecto, la primera vez | pico de ~760 MB |
| Al abrirlo las siguientes | pico de ~660 MB |
| En reposo con un archivo abierto | 650–750 MB (`tsserver`, ~340) |
| Al volver a comprobar tras un cambio | pico de ~1.000 MB |
| Un cambio que rompe 14.470 referencias | pico de ~1.070 MB |

Un error aparece o desaparece unos 2,7 s después de que cambie el archivo en el disco. Teclear en el archivo de 10.000
líneas cuesta lo mismo con la búsqueda encendida que apagada (21–25 ms de mediana, en pantalla virtual).

**Angular**, en Linux:

| Caso | Tiempo y memoria |
| --- | --- |
| Comprobar la app de ejemplo | 1,1 s y 215 MB |
| Comprobar 300 componentes | 5,4 s y 488 MB (`tsc`: 1,0 s y 151 MB) |
| Los dos servidores con un archivo abierto | ~680 MB (Angular ~370, TypeScript ~305) |
| La app con un `.ts` y un `.html` abiertos | 848–1.008 MB |
| Al volver a comprobar | picos de 1.242 y 1.316 MB |
| Con 300 componentes | servidores 833 MB y compilador 488 MB; la app entera, estimada en más de 1,5 GB |

Tras un cambio en el disco, los errores de un archivo abierto se quitan en unos 2 s, y los de uno cerrado, en unos 6.

**HTML, CSS y SCSS**, en Linux:

| Caso | Tiempo y memoria |
| --- | --- |
| Revisar una web de 7 archivos | ~0,34 s y 121 MB |
| Revisar este repositorio (120 archivos, sin avisos falsos) | ~0,6 s y 150 MB |
| La app con Angular, `tsserver` y el de HTML y estilos a la vez | pico de 1.422 MB (491, 267 y 138 MB los tres) |

**Java**, en Linux, con proyectos de ejemplo pequeños:

| Caso | Tiempo y memoria |
| --- | --- |
| Maven | ~14 s la primera vez y ~2,5 s después |
| Gradle | ~27 s la primera vez y ~3 s después |
| Con Lombok | ~8 s |
| `jdtls` | ~900 MB |
| Cada demonio de Gradle | ~500 MB; al cerrarse en reposo se liberan 500–700 MB |
| La app entera con Gradle | pico de 2.239 MB |

## Pruebas

Que `tsc` no escribe nada en el proyecto se ha probado con TypeScript 6.0.3 y 7.1.2.

En Nitu Beta, en Linux:

- El permiso, un error metido y arreglado desde una terminal, TypeScript en una subcarpeta, un proyecto sin
  `npm install`, la lista con ratón y teclado y los dos temas.
- El servidor con TypeScript 6 y 7: subrayado, cuadro, corrección, un tipo cambiado desde fuera, `F8`, renombrar,
  cambiar de proyecto, apagar el permiso, el tema claro, matar el servidor, un archivo grande y salir sin dejar
  procesos.

[Angular](angular-y-web.md#angular), en Nitu Beta (Linux, Angular 22): los errores de ejemplo y corregirlos, la plantilla abierta al
cambiar el componente, `F8` y «Enviar al agente» desde un `.html`, los avisos de activar y de quitar TypeScript y
Angular a la vez, desinstalar en marcha, que cambiar de proyecto cierra los servidores y salir sin dejar procesos.
Sin probar: el mensaje «No hay Angular instalado en…», que el servidor de Angular se cierre solo, un monorepo,
TypeScript 7, enviar desde la lista un error de un `.html` ni `install:local`. En Windows, [abajo](#windows).

[HTML, CSS y SCSS](angular-y-web.md#html-css-y-scss), probado en Nitu Beta (Linux, Xvfb, con tope de 2.500 MB). Sin probar:
`install:local`, un lector de pantalla, `F8`, desinstalar HTML, CSS o SCSS, cancelar, enviar un aviso desde el clic
derecho, una plantilla Thymeleaf en la app y la salida normal de la app. En Windows, [abajo](#windows).

[Lenguajes](lenguajes.md#lenguajes-instalados), probado en Nitu Beta (Linux, Xvfb; pico de memoria de 870 MB): la ventana de
programas saltada y completa, instalar y ver errores sin reiniciar, cancelar, sin internet, «Dejar de preguntar», un
proyecto apagado a mano, actualizar, desinstalar y salir a media instalación sin dejar procesos.

Sin probar: la app instalada con `install:local`, descargar un archivo suelto de un
servidor real, instalar sin `npm`, `Esc` en la ventana de programas y TypeScript 7 con los lenguajes instalados.

[Enviar al agente](lista.md#enviar-al-agente), probado en Nitu Beta (Linux, TypeScript 6 y un `claude` de pega): desde la lista
con el ratón y con `Ctrl + L`, desde el cuadro con ratón y teclado, con cambios sin guardar, sin ningún agente y en los
dos temas. Sin probar con TypeScript 7 ni en la app compilada.

[Java](java.md#java-y-spring-boot), probado en Nitu Beta (Linux): la instalación real, errores sin ningún `.java` abierto y al
escribir, cambios desde fuera y en las dependencias, Lombok, cambiar de proyecto, los mensajes de Java antiguo y de
dos cierres, que TypeScript, Angular y CSS siguen igual y salir sin dejar procesos de Java. Sin probar en la app: sin
internet, sin Java, desinstalar Java, quitar el proyecto, enviar al agente un error de Java, recargar, un proyecto
grande ni uno sin git. En Windows, [abajo](#windows).

Sin probar: recargar la página, los paquetes deb, rpm y AppImage, un lector de pantalla y un agente real; en
la app, tampoco sin Node ni con un fallo de `tsc`.

## Windows

Probado el 2027-01-01 en Windows 11, en Nitu Beta: instalar los ocho lenguajes desde Ajustes, errores reales de
TypeScript, JavaScript, Angular, HTML, CSS, SCSS, Java con Maven, Lombok y Spring Boot, worktrees con sus errores, salir
sin procesos `node` ni `java` y desinstalar todo. Sin probar: Java con Gradle (no estaba en el equipo).
