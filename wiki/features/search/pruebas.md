---
description: "Cómo se ha probado y sus medidas."
---

# Medidas y pruebas

En pantalla virtual (Xvfb), con los proyectos en un disco en RAM:

| Archivos | Listar | Ordenar por nombre | Buscar texto |
| --- | --- | --- | --- |
| 239 | 15–24 ms | | 4–12 ms |
| 50.000 | 49–55 ms | 3–19 ms | 7–36 ms |

- Pico de memoria: 229–282 MB.
- El test que ordena 50.000 rutas en menos de 50 ms puede fallar con la máquina muy cargada.
- Sin probar en Wayland real ni con un lector de pantalla. En Windows, buscar por nombre y por texto, probado el
  2027-01-01 en Nitu Beta. El corte de 15 s no se ha probado en la
  app.
