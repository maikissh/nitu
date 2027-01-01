---
description: "Revisar la ortografía y sugerir palabras, con los diccionarios dentro del ejecutable."
---

# ortografia

En `src-tauri/`. Lo usa la [ortografía del editor](../features/editor/ortografia.md).

| Fichero | Qué hace |
| --- | --- |
| `src/spelling.rs` | `check_spelling`: de una lista de palabras, las mal escritas. `suggest_spelling`: hasta 5 sugerencias de una. |
| `src/language/spelling/clitics.rs` | La regla de los verbos con pronombres pegados. |
| `dictionaries/es/`, `dictionaries/en/` | `dictionary-es` y `dictionary-en` ([versiones y licencias](../../schema/arch/stack.md)), cada uno con su licencia. |
| `dictionaries/additions.dic` | Palabras técnicas añadidas por Nitu, para los dos idiomas. |
| `dictionaries/es/additions.dic` | Las añadidas solo en español: «pingüino», «renderizar», «subcarpeta»… |
| `dictionaries/es/irregular-verbs.txt` | Formas verbales que la regla admite tal cual («haz», «pon», «ve»…). |
| `fixtures/spelling/enclitics.txt` | Las 315 formas con pronombre que los tests exigen aceptar. |

- Lee los diccionarios de Hunspell con `spellbook`. Van dentro del ejecutable (`include_str!`).
- Cada idioma se carga la primera vez que se pide y se queda cargado; al arrancar, ninguno. Los comandos no bloquean
  la ventana.
- Si un diccionario no se puede cargar, devuelve `spellingUnavailable` con su motivo ([errores](errores.md)), y sigue
  así hasta reiniciar.
- Las palabras propias no llegan aquí: las descarta Angular.

## Verbos con pronombre

`dictionary-es` no trae muchos: marcaba «cópialo» o «revísalo». En español, una palabra vale también si al separarle
uno o dos pronombres queda un verbo del diccionario, y al volver a juntarlos sale escrita igual, tilde incluida
(«copialo» se marca).

- Solo en minúsculas, con la inicial en mayúscula o entera en mayúsculas.
- No se aplica a palabras de más de 40 letras.

## Sugerencias

- En español, primero la misma palabra con la tilde puesta o quitada, si vale.
- Después, las de `spellbook`, alternando los idiomas, sin repetir.
- Para una palabra de más de 40 letras no hay ninguna.

## Licencias

Las licencias de los dos diccionarios se copian en los instaladores, en `licenses/`
(`bundle.resources` de `tauri.conf.json`). Comprobado en el `.deb` y en la instalación de Windows;
en el AppImage, sin comprobar.
