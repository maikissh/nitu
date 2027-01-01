---
description: "Cómo busca, descarga e instala Nitu una versión nueva, y el aviso."
---

# Actualizaciones

Nitu busca versiones nuevas en las publicadas en GitHub. Lo hace [Rust](../../rust/actualizaciones.md), porque Angular
no se conecta a internet.

## El botón

En la tarjeta «Actualizaciones» de [«Acerca de»](ventana.md#acerca-de), con el botón a la derecha y una línea bajo el
nombre:

| Momento | Botón | Línea |
| --- | --- | --- |
| Sin buscar | «Buscar» | |
| Buscando | «Buscando…», desactivado | |
| Al día | «Buscar» | «Tienes la última versión» |
| Sin versiones publicadas o repositorio privado | «Buscar» | «No se ha encontrado ninguna versión publicada» |
| Hay una nueva | «Actualizar a 1.0.1», la descarga | |
| Hay una nueva y esta copia no se actualiza sola | «Ver la versión 1.0.1», abre `https://github.com/maikissh/nitu/releases/latest` | |
| Descargando | «Descargando… 40 %» (sin porcentaje si no se sabe el tamaño), desactivado | |
| Descargada | «Reiniciar ahora» | «Se instalará al cerrar Nitu» y, con terminales abiertas, «Reiniciar las cerrará» |
| Fallo al buscar | «Buscar» | El motivo |
| Fallo al descargar o instalar | «Buscar» | El motivo |

- Si GitHub responde con un error suyo sale lo mismo que sin versiones: el plugin no dice cuál ha sido.
- El sitio de la línea está reservado: la tarjeta no salta.
- El lector de pantalla anuncia la línea. El botón se desactiva con `aria-disabled`, así no pierde el foco, y
  mientras descarga se llama «Descargando…», sin el porcentaje.
- «Terminales abiertas» son las pestañas de terminal y de agente de todos los proyectos, también las restauradas que
  aún no han arrancado.
- El momento se conserva al cerrar y abrir Ajustes, y la descarga sigue (`logic/update-state.ts`).

## Desde la bandeja

«Buscar actualizaciones», en el menú de la [bandeja](../../rust/app.md#la-bandeja), trae la ventana al frente, abre
«Acerca de» y busca. Con Ajustes ya abierto, salta a «Acerca de» sin abrir otra ventana. Durante la
[primera apertura](primera-apertura.md) o sus preguntas solo trae la ventana.

## Qué copias se actualizan solas

| Copia | Se actualiza sola |
| --- | --- |
| AppImage (Linux) | Sí |
| Instalador `.exe` (Windows) | Sí |
| `Nitu.app` (macOS) | Sí, salvo abierta desde un disco (`/Volumes`), desde la copia aislada de macOS (`AppTranslocation`) o sin permiso para escribir en ella o en su carpeta. Sin probar en un Mac |
| Las demás: Nitu Beta, la de `install:local`, MSI, `.deb`, `.rpm`… | No: avisan y abren GitHub |

El AppImage que instala el [script de Linux](../../general/apps-y-plataformas.md#los-scripts-de-linux-y-macos) se
actualiza solo.

## Buscar sola y el aviso

- Busca al abrirse y cada 24 horas mientras sigue abierta. No descarga nada, y sus fallos no se enseñan.
- Con una versión nueva sale un aviso abajo a la derecha, «Hay una versión nueva: 1.0.1», con «Ver» y una X
  (`update-notice/`).
- «Ver» abre Ajustes en «Acerca de», también sin proyectos.
- Cerrado o visto, esa versión no se vuelve a anunciar hasta reabrir Nitu. Una posterior, sí.
- No sale durante la [primera apertura](primera-apertura.md) ni con las preguntas de agentes y lenguajes.

## Instalar

- «Reiniciar ahora» guarda lo pendiente, instala, cierra las terminales y los agentes y vuelve a abrir Nitu.
- Sin reiniciar, lo descargado se instala al cerrar Nitu del todo (no al esconderla en la bandeja) y no se vuelve a
  abrir. Si falla, Nitu se cierra igual.
- Lo descargado está en memoria: si no llega a instalarse, hay que descargarlo otra vez.
- Si instalar falla al reiniciar, Nitu sigue abierta con sus terminales. En
  [Windows](../../rust/actualizaciones.md#en-windows) no siempre es posible.
