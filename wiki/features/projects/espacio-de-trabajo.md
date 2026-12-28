---
description: "Los tres bloques y las zonas."
---

# Los tres bloques y las zonas

## Espacio de trabajo

Tres bloques, sin barra de arriba, poco separados entre sí. Los dos laterales empiezan igual: un campo de búsqueda
con el botón de esconder y, debajo, su título. Cada lateral tiene dentro su botón para esconderlo; el de proyectos, junto a
«Buscar», y el de archivos, junto a su título (con «Cambios», «Errores», «Issues» y «Actualizar»; si no caben, los
iconos bajan debajo del título). Escondido, deja una franja con el botón para volver a
mostrarlo (la de proyectos, también con [Ajustes](../settings/index.md)).

| Izquierda | Centro | Derecha |
| --- | --- | --- |
| El panel de proyectos | De una a cuatro [zonas](#zonas): en cada una, su barra de pestañas y, debajo, el [editor](../editor/index.md), un [diff](../changes/diff.md#diff), una [terminal o un agente](../terminals/index.md) o, sin pestañas, los [botones de una zona vacía](pantallas.md#zona-vacía) | [Árbol de archivos](../files/index.md), [lista de cambios](../changes/index.md), [de errores](../errors/index.md) o [de issues](../issues/index.md) |

- Los laterales empiezan al 22 % y van del 12 % al 40 %, sin bajar de 176 px.
- Se ajustan arrastrando el borde o, con el foco en él, con las flechas e `Inicio` / `Fin`. El ancho se
  guarda al soltar; si no se puede, vuelve al anterior y se avisa.
- Al esconderlo, cada lateral se desliza hacia su lado, y vuelve igual.
- Qué laterales están escondidos se recuerda (`hiddenPanels`); el centro ocupa su sitio.
- Con los dos al 40 % en una ventana de 900 px, al centro le quedan unos 150 px.

## Zonas

El centro se divide para ver a la vez agentes, terminales y archivos. Código: `data/projects/workspace/zones.ts` y
`components/zone-grid/`. Cada proyecto tiene las suyas.

- De una a cuatro, divididas a la derecha o abajo. Cada pestaña está en una sola zona y cada zona tiene su
  pestaña activa.
- La zona activa es la última en la que se hizo clic o se escribió, y con varias se distingue por el borde.
  En ella actúan los [atajos de pestañas](../editor/pestanas.md#pestañas), el menú «+», el árbol y las búsquedas.
- Se divide arrastrando una pestaña cerca del borde derecho o inferior de una zona, o desde su menú.
- Los botones «Nueva terminal a la derecha» y «Nueva terminal debajo», junto al «+», dividen la zona y abren una
  shell en la nueva; en una zona sin pestañas la abren en ella. Con cuatro zonas están desactivados.
- Las pestañas se [arrastran](../editor/ordenar-y-fijar.md#arrastrar) para ordenarlas o llevarlas a otra zona.
- El menú de una pestaña (clic derecho, `Shift + F10` o la tecla de menú) tiene «Mover a la zona siguiente» (con dos o
  más zonas) y, si caben más, «Dividir a la derecha» y «Dividir abajo», que se llevan la pestaña. Si es la única de su
  zona, al dividir se queda y la zona nueva empieza con una shell. En las de terminal, además,
  [cambiar el nombre y fijar](../editor/ordenar-y-fijar.md).
- Una zona sin pestañas se cierra, salvo que sea la única, y la vecina ocupa su sitio.
- El borde entre dos zonas se arrastra o se mueve con las flechas. Cada división va del 20 % al 80 %.
- Mover o dividir no reinicia ninguna terminal.
