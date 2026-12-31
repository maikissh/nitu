---
description: "Los servidores de lenguaje de lo abierto."
---

# Servidor de lenguaje

Miran los archivos abiertos, con lo que haya sin guardar. Además del de [Java](java.md#java-y-spring-boot), hay tres: el de TypeScript, el de [Angular](angular-y-web.md#angular)
(`@angular/language-server`, el [paquete instalado](lenguajes.md#lenguajes-instalados)) y el de [HTML y estilos](angular-y-web.md#html-css-y-scss).
Los dos últimos mandan ellos sus errores.

El de TypeScript depende de la versión del proyecto:

| TypeScript del archivo | Qué se ejecuta, con Node | Cómo llegan los errores |
| --- | --- | --- |
| 6 o anterior | `typescript-language-server` 6.1.0, el [paquete instalado](lenguajes.md#lenguajes-instalados), sobre el `tsserver` del proyecto | Los manda él, sin número de versión |
| 7 o posterior | `tsc --lsp --stdio`, del propio proyecto | Se le piden (`textDocument/diagnostic`) |

- Rust decide qué se ejecuta a partir del proyecto; la interfaz no le manda órdenes ni ejecutables. Solo separa los
  mensajes (`Content-Length`), sin interpretarlos.
- Los instalados se buscan solo en la carpeta de paquetes de la app, nunca en el `PATH` ni en el proyecto.
- A Node se le pide limpiar memoria más a menudo (`--max-semi-space-size=1`, por `NODE_OPTIONS`, delante de las
  opciones que ya traiga).
- Al de la 6 se le pide un solo `tsserver` (`useSyntaxServer: 'never'`): unos 165 MB menos.
- El de TypeScript no descarga tipos por su cuenta, sea cual sea (`disableAutomaticTypingAcquisition`; en TypeScript 7,
  `userPreferences.disableAutomaticTypeAcquisition`).

**Cuándo está en marcha**

- No arranca hasta que acaba la primera comprobación del proyecto, para no sumar su memoria a la de `tsc`.
- Solo en el proyecto activo y con permiso. Hay uno por cada instalación (de TypeScript o de Angular) de sus
  archivos abiertos, y uno de HTML y estilos.
- En el de TypeScript se abren los `.ts`, `.tsx`, `.js`, `.jsx`, `.mts`, `.cts`, `.mjs` y `.cjs` que el editor ya
  ha cargado, si su lenguaje está instalado. En el de Angular, los `.ts` y `.html`; en el de HTML y estilos, los
  `.html`, `.css` y `.scss`. Un `.md` no arranca ninguno.
- Se cierra al cerrar su último archivo, desinstalar, cambiar de proyecto, apagar la búsqueda,
  [borrar su worktree](../projects/worktrees.md#cerrar-antes-de-borrar), recargar la página o salir de la app: se le pide que acabe y, si no responde, se mata con sus hijos.
- Si se cierra solo o no arranca, se reintenta una vez. A la segunda se dice en la lista y en esos archivos quedan los
  errores de `tsc`, hasta cambiar de proyecto, apagar y encender la búsqueda o instalar o quitar un lenguaje.

**De qué se entera**

- Lo tecleado se le manda tras 300 ms sin escribir.
- Guardar, y que un archivo abierto cambie en el disco, se le avisa al momento.
- Los demás cambios del disco se les avisan por los archivos que git da por cambiados, con la misma
  [lectura de cada 2 s](../changes/lista.md#cuándo-se-relee). El de TypeScript no vigila el disco; el de Angular
  lo vigila además él solo.
- Al cambiar un componente se ponen al día los errores de su plantilla abierta.

**Qué manda**

- Cada error lleva su gravedad y su fuente, y un archivo puede tener varias fuentes a la vez, cada una con su
  servidor: `typescript`, `angular` y `web` (`server-kinds.ts`), y `java`. Los errores van en rojo y los avisos, en azul.
- En un archivo abierto, lo que diga cada servidor sustituye a lo de la comprobación del proyecto de su misma fuente, en la lista, el árbol,
  la pestaña y los números. Hasta su primera respuesta valen los de la comprobación.
- Los únicos avisos son los de CSS: de TypeScript y Angular solo cuentan los errores, sin avisos ni sugerencias.
- Al cerrar un archivo vuelven los de la comprobación. Si no le quedaba nada sin guardar, y se guardó o cambió en el disco
  sin que haya habido comprobación desde entonces, se mantienen los del servidor hasta que acabe la siguiente.
