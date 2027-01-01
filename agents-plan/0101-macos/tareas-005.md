---
description: Aviso Unstable en «Acerca de», roadmap al día.
---

# Fase 5 · Unstable y cierre

Deja avisado en Nitu que la versión de Mac es Unstable, y los documentos iguales a lo que se ha hecho.

- [✅] Mostrar «Unstable» en «Acerca de», solo en macOS.
  - Junto a la versión, con una línea corta que diga que en Mac no se ha probado a mano y un enlace para contar fallos:
    `https://github.com/maikissh/nitu/issues`. Con los estilos y el icono de enlace externo que ya usa esa pantalla.
  - En español e inglés, en `src/app/texts/`. «Unstable» no se traduce.
  - Hecho cuando sale con un `userAgent` de Mac y no en Linux ni Windows, con tests.
- [✅] Actualizar `raw/roadmap.md`, con el permiso ya dado por la persona y solo en esto:
  - Fase 14: quitar el `.dmg` y «Probarla en un Mac de alguien»; añadir la adaptación a macOS, los scripts de `curl` para Mac
    y Linux, la prueba de arranque en GitHub y el aviso Unstable. El README y la web de macOS quedan a cargo de la persona.
    Marcar solo lo hecho.
  - Fase 15: quitar `paru`/AUR y «Actualizar `nitu-bin` en AUR», y dejar el `curl` de Linux como hecho en la fase 14.
  - Hecho cuando no queda ninguna mención a `paru` ni a AUR como forma de instalar Nitu.
- [✅] Comprobar que todo funciona.
  - Las mismas órdenes que en la fase 1 pasan en Linux, la revisión de `schema/arch/recipes.md` no encuentra nada y Nitu Beta
    se abre, con «Acerca de» sin cambios en Linux.
  - Si hay resultados de GitHub en Mac, están en verde y se ha mirado la captura. Si no, decir a la persona qué falta.
  - Hacer la lista de lo que nadie ha probado en un Mac, para `wiki/general/pruebas.md`.
