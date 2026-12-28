---
description: "El guardado: leer y escribir en disco, datos iniciales y validación de lo leído."
---

# storage

En `src/app/data/storage/`.
| Fichero | Qué hace |
| --- | --- |
| `data-file.ts` | Lee, escribe, aparta y copia el JSON de datos. |
| `draft-files.ts` | Lee, escribe y borra los textos sin guardar. |
| `initial-data.ts` | Los datos de la primera vez y `DATA_VERSION`. |
| `stored-data.ts` | `parseStoredData`: valida lo leído antes de usarlo. |
| `app-closing.ts` | Ejecuta lo pendiente antes de cerrar, con un límite de tiempo. |
