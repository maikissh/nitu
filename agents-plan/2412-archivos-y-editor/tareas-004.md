---
description: "Fase 4 del plan: ventana flotante para buscar archivos por nombre y texto en el proyecto."
---

# Fase 4 · Búsquedas

Deja la app encontrando cualquier archivo o texto del proyecto sin soltar el teclado. Valen las [reglas para todas las tareas](tareas.md#reglas-para-todas-las-tareas).

- [✅] **4.1 Recorrer y buscar desde Rust.** Dos comandos sobre la biblioteca `ignore`: listar los archivos del proyecto y buscar un texto en ellos.
  - Los dos incluyen los archivos ocultos y se saltan `.git` y lo ignorado por git, también si la carpeta no es un repo pero tiene `.gitignore`. No siguen enlaces.
  - El texto se busca tal cual, sin distinguir mayúsculas y también con tildes y `ñ`. Se devuelven archivo, línea, posición y un fragmento recortado si la línea es muy larga.
  - Límites: 2.000 resultados, 15 s y archivos de hasta 5 MB; se saltan los binarios y lo que no es UTF-8. Se dice si se ha cortado.
  - Una búsqueda nueva cancela la anterior. Recorre en paralelo sin bloquear la ventana.
  - Hecho cuando hay tests de Rust para cada regla y cada límite, y la cancelación.
- [✅] **4.2 Ordenar por nombre.** Función pura en `data/search/` que puntúa los archivos según lo escrito.
  - Admite letras salteadas (`lgnts` encuentra `login.ts`). El nombre pesa más que la ruta, y una coincidencia seguida o al principio de una palabra, más que una salteada. Con empate, la ruta más corta.
  - Ver antes la solución de Orca citada en el Contexto del plan. Hasta 50 resultados.
  - Hecho cuando los tests cubren el orden, sin resultados, rutas de Windows y 50.000 archivos en menos de 50 ms.
- [✅] **4.3 Ventana de búsqueda.** En `features/search/`, una ventana flotante con los dos modos y un cambio visible entre ellos, sobre la pieza `shared/dialog/`.
  - `Ctrl + P` abre por nombre y `Ctrl + Shift + F` por texto. Si ya está abierta en el otro modo, cambia y conserva lo escrito. Sin proyecto no hacen nada.
  - Flechas para moverse, `Intro` para abrir y `Esc` para cerrar. Se resalta lo que coincide, no solo con color.
  - El texto se busca al dejar de escribir y desde 2 caracteres. Los resultados van agrupados por archivo. Hay mensajes para buscando, sin resultados, resultados cortados y error.
  - Elegir un resultado de texto abre el archivo con el cursor en esa línea, centrada. Si el archivo tiene cambios sin guardar y la línea ya no existe, va a la última.
  - La lista de 2.000 resultados se mueve con fluidez.
  - Hecho cuando se usa entera con el teclado, y la búsqueda es en todo el proyecto aunque haya una subcarpeta elegida.
- [✅] **4.4 Comprobar la fase.** Pasar las comprobaciones de la regla 5 y probar el ejecutable según la regla 6.
  - Buscar en este repositorio con `node_modules` instalado: no sale nada de ahí. Probar también tildes, un texto que supere el límite y escribir deprisa.
  - Anotar cuánto tardan las dos búsquedas y la memoria.
  - Hecho cuando todo pasa en los dos temas, sin errores en la consola.
