# Cómo se hace un cambio

Una **tarea** es una unidad de trabajo: una pantalla, una función o un arreglo. El orden de las fases lo marca
`raw/roadmap.md`: una cada vez. Aun así, el orden es siempre este:

```text
1. Entender ──▶ 2. Decidir ──▶ 3. Implementar ──▶ 4. Documentar
   wiki / raw      con el usuario   código + tests      wiki
```

## 1. Entender

- Lee lo que dice la wiki ([read.md](../read.md)).
- Si no lo cubre, busca en `raw/roadmap.md` y en el resto de `raw/`.
- Lista las dudas que no resuelva ninguna fuente y **pregúntalas antes de seguir**.

## 2. Decidir

- Si la tarea toca algo no decidido (estructura de carpetas, colores, navegación…), propón y
  espera aprobación. Lo decidido se apunta en «Decisiones» de la wiki.
- Una dependencia nueva se pregunta siempre.

## 3. Implementar

- En `develop` ([git.md](git.md)).
- Sigue las reglas de `schema/arch/`.
- Escribe los tests de la lógica. `npm run build` y `npx ng test --watch=false` tienen que pasar.

## 4. Documentar

Según [update.md](../update.md), «Tras un cambio de código»: páginas afectadas, `general/` si
cambia algo global, los `index.md` afectados y `wiki/log.md`.

La tarea está terminada cuando los tests pasan y la wiki describe lo que hace el código. El commit se
hace cuando el usuario lo pida.
