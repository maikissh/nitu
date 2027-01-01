---
description: "Cómo se ha probado y lo que falta por probar."
---

# Pruebas

## Carpeta sin Git

Probado el 30/12/2026 en Linux, con el ejecutable de depuración:

- Crear el repositorio: la tarjeta sale con su rama sin salir de la ventana.
- Abrir sin Git y cancelar.
- «Dejar de preguntar», que se recuerda al reabrir, y volver a activar la pregunta en Ajustes.
- Una carpeta sin permiso de escritura.
- En claro y en oscuro, y en español y en inglés, aunque no todas las combinaciones en cada caso.

Sin probar: Windows y macOS. Sin `git` instalado solo está probado en los tests.

## Worktrees

Probado el 31/12/2026 en Linux con X11 (Xvfb) y repositorios de prueba:

- Aparecen solos; cada uno conserva pestañas y terminales al cambiar y al reabrir; la rama se actualiza.
- Borrado desde la terminal y «No se encuentra».
- Añadir un worktree, con y sin su original en la lista, y una subcarpeta; unión de un suelto.
- Comandos rápidos y color compartidos, aviso de OpenCode, `Ctrl + número` y la ✕.

Sin probar en la app: «Buscar errores» en un worktree (solo tests), el aviso de Claude, el aviso en
inglés, «Buscar», un lector de pantalla, un fallo pasajero de Git y Wayland. En Windows, [abajo](#windows).

## Crear y borrar worktrees

Probado el 31/12/2026 en Linux con X11 (Xvfb) y repositorios de prueba:

- Crear con rama nueva y con una existente, desde una subcarpeta, con `.worktreeinclude` y
  repitiendo un nombre.
- Borrar uno limpio, con cambios, con un agente en marcha, bloqueado, con submódulos, sin rama y uno que faltaba en
  el disco.
- La papelera con `Tab`.

Sin probar: un proyecto sin Git al borrar y Wayland.
En la app, un fallo al copiar solo con un `.env` sin permiso de lectura.

Visto:

- Con rutas muy largas a 1280 × 800, el error de «Nuevo worktree» queda en parte fuera de la vista.
- Con submódulos se borra con `--force`: un cambio hecho mientras se cierran las terminales se descartaría.
- El motivo de un archivo que no se copia sale en el idioma del sistema, no en el de Nitu.

## Issues en un worktree

Probado el 31/12/2026 en Linux con X11 (Xvfb), siempre con `gh` y agentes falsos:

- El camino bueno, el fallo al crear el worktree, el de GitHub con su reintento, el del agente, sin agentes, un archivo
  que no se copia y desde un proyecto suelto.
- Un repaso de [ver](#worktrees) y [crear y borrar](#crear-y-borrar-worktrees) worktrees y del botón central.
- En claro y en oscuro, y en español y en inglés, aunque no todas las combinaciones en cada caso.

Sin probar: una issue real en GitHub, agentes reales, Windows y Wayland. En este repaso no se volvió a unir un suelto
a su original con el selector de carpetas.

## Windows

Probado el 2027-01-01 en Windows 11: crear un worktree en Nitu Beta, trabajar en él con una terminal dentro y borrarlo;
con tests, rutas de más de 260 letras y que borrar no toque lo que hay detrás de una unión o un enlace.
