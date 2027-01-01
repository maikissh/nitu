---
description: "`DataStore`: el estado, su carga y su guardado."
---

# data-store

En `src/app/data/`.
| Fichero | Qué hace |
| --- | --- |
| `data-store.ts` | `DataStore`: solo carga al arrancar (sin datos que leer, con el [idioma](../general/idiomas.md#cuál-toca-al-abrir) en inglés), textos huérfanos y escribir antes de cerrar o de reiniciar (`saveBeforeClosing`). |
| `store/store-state.ts` | `StoreState`: el estado, la cola y `commit` (guardar y después actualizar). Los demás lo inyectan. |
| `store/settings-store.ts` | Ajustes: tema, idioma, zoom, editor, terminales, agentes, lenguajes, avisos y atajos. |
| `store/projects-store.ts` | Proyectos, paneles y tablero de issues. |
| `store/tabs-store.ts` | Pestañas (nombre y fijadas), zonas y archivos nuevos o formateados. |
| `store/terminals-store.ts` | Terminales, agentes, comandos rápidos y uso. |
| `store/drafts-store.ts` | Textos sin guardar y mover rutas. |
