---
description: "El desplegable."
---

# select

En `src/app/shared/select/`. Es el único desplegable de la app: no se usa el `select` del sistema.

`<nt-select label="…" [options] [value] (valueChange)>`, con `disabled` y `wide`. Cada opción lleva `value`, `label`
y, si no se puede elegir, `disabled`. `label` es el nombre que lee el lector de pantalla. `valueChange` solo sale
cuando cambia.

- El foco se queda en el control (`combobox` con `aria-activedescendant`). `Enter`, espacio y las flechas abren la
  lista; con ella abierta, flechas, `Inicio`, `Fin`, `RePág` y `AvPág` mueven, `Enter` o espacio eligen y escribir
  salta a la opción.
- `Esc`, `Tab` y pulsar fuera cierran sin cambiar. `Esc` no llega al diálogo. También se cierra si la ventana cambia
  de tamaño o pierde el foco, o si el control se mueve al desplazar la página.
- Dentro de un `label`, pulsar su texto abre y cierra la lista.
- La lista es un `popover`: va por encima del diálogo y no la recorta. `select-placement.ts` la abre hacia abajo o,
  si no cabe y arriba hay más sitio, hacia arriba. `select-navigation.ts` mueve y busca entre las opciones.
