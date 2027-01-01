---
description: Cambiar la cadena de herencia de DataStore por servicios independientes sobre un estado único.
---

# Fase 4 · DataStore por piezas

Hoy: `DataStore` → drafts → terminals → tabs → projects → settings → `StoreBase`, cada una hereda de la siguiente.

- [ ] Convertir `StoreBase` en un servicio de estado: los datos, la cola y `commit`. Es el único que guarda.
- [ ] Convertir cada parte en un servicio propio que lo inyecta, sin heredar.
- [ ] Cada componente inyecta solo las partes que usa. `DataStore` se queda con la carga inicial.
- [ ] Actualizar `schema/arch/frontend.md` (estado y quién importa a quién) y la wiki.
- [ ] Probar en la app que los proyectos, pestañas, borradores y ajustes siguen ahí al reiniciar.
