---
description: La pantalla «Acerca de» nueva, con logo, enlaces y datos técnicos para copiar.
---

# Fase 1 · Acerca de

Deja «Acerca de» con el diseño del [plan](tareas.md#la-pantalla). «Buscar actualizaciones» sigue desactivado, con «Próximamente», en su sitio nuevo.

- [✅] **Componente propio.** Sacar el `@case ('about')` de `settings-dialog.html` a un componente en `src/app/features/settings/components/`, como los demás apartados y con nombre según `schema/arch/naming.md`. Se lleva la lectura del nombre y la versión y el enlace del autor. Está hecho cuando `settings-dialog` solo lo coloca y los tests pasan.

- [✅] **Contenido.** Con el orden del dibujo del plan: logo, nombre de la app («Nitu» o «Nitu Beta»), lema, versión, botón, tarjeta de filas y «Creado por Daniel (@maikissh)».
  - «Código en GitHub» abre `https://github.com/maikissh/nitu` e «Informar de un problema», `https://github.com/maikissh/nitu/issues/new`, con `openWebLink`. Las direcciones, en un solo sitio de `src/app/data/settings/about/`.
  - El lema sigue en inglés con `lang="en"`. El logo es decorativo para el lector de pantalla. Todo se alcanza con `Tab`.
  - Si no se puede leer el nombre o la versión, sigue saliendo «No disponible».
  - Sin textos explicativos añadidos.
  - Está hecho cuando los tests comprueban cada fila y a dónde lleva cada enlace, en los dos idiomas.

- [✅] **Copiar los datos técnicos.** «Copiar» deja en el portapapeles «Nitu 0.1.0 · Linux · x86_64», con el nombre de la app que sea. Al copiar, el botón dice «Copiado» un momento, también para el lector de pantalla.
  - Buscar antes cómo copia ya la app y usar lo mismo. El sistema y la arquitectura los da Rust (`std::env::consts`), con un comando pequeño si no hay ya otro que los dé. El sistema se escribe «Linux», «Windows» o «macOS».
  - Está hecho cuando hay tests del texto copiado y de que no se dice «Copiado» si falla.

- [✅] **Estilos.** Un bloque nuevo en `src/styles/s04_components/settings/`, según `schema/arch/styles.md`: cabecera centrada con aire, logo con el resplandor de la bienvenida, nombre con la letra de los títulos y lema y versión en color secundario. Reutilizar `c-settings-group` y `c-setting-row` para la tarjeta; si el resplandor se puede compartir con `_welcome-intro.scss`, no se copia. Sobrio, sin rebordes verdes. Está hecho cuando `node scripts/check-styles.mjs` dice `OK`.

- [✅] **Quitar «Aplicar» en «Acerca de».** Solo «Aceptar», como en «Apariencia» y «Lenguajes». Los cambios pendientes de otros apartados se siguen guardando con «Aceptar». Con su test.

- [✅] **Comprobar la fase 1.** Pasa todo lo de «Comprobar» del [plan](tareas.md#tareas). En `npm run tauri dev`, mirar «Acerca de» en claro y oscuro, en español e inglés, con la ventana al mínimo (900 × 500) y con el zoom al máximo; abrir los enlaces y pegar los datos copiados. Decir lo que no se haya podido probar.
