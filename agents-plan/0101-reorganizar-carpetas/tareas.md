---
description: Carpetas por tema (máximo 6 ficheros), Rust ordenado, DataStore por piezas y ficheros grandes divididos, en cinco fases.
---

# Reorganizar el código para que escale

## Intención

Que Nitu se pueda ampliar y mantener con el tiempo: buscar en carpetas con nombre concreto en vez de en montones de
ficheros, y servicios específicos que usan piezas reutilizables en vez de servicios que hacen muchas cosas.

## Contexto

Pedido por la persona el 2027-01-01. No está en el [roadmap](../../raw/roadmap.md). Es solo reorganizar: Nitu hace
exactamente lo mismo al acabar.

## Decidido

- Una carpeta se divide si mezcla temas o pasa de 6 ficheros, sin contar tests. Se admiten excepciones cuando los
  ficheros son un solo tema (por ejemplo, `texts/es/` y `texts/en/`).
- Cada test se mueve con su fichero. Los ficheros se mueven con `git mv`.
- Incluye Rust y `DataStore`.
- El estado sigue siendo uno solo.
- Permiso dado para cambiar `schema/arch/` en lo que pide este plan.

## Fuera de alcance

Funciones nuevas, cambios de interfaz, dependencias nuevas y renombrar lo que no haga falta.

## Cuidado

- Gastar pocos tokens: la persona está cerca de su límite semanal. Mover con órdenes, sin leer los ficheros enteros
  salvo al dividirlos.
- Cada fase acaba compilando, con los tests y `check-styles` bien, y la persona la prueba antes de la siguiente.
- Windows y macOS solo se comprueban en GitHub, al subir.

## Fases

1. [La norma](tareas-001.md)
2. [Carpetas en Angular](tareas-002.md)
3. [Carpetas en Rust](tareas-003.md)
4. [DataStore por piezas](tareas-004.md)
5. [Ficheros grandes](tareas-005.md)
