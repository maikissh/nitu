# Nitu — Native IDE for Terminal Users

> Estado: **solo idea y planificación**. Todavía no hay código.
> Apuntado el 23/12/2026.

## Qué es

Un IDE propio, ligero y open source para trabajar con agentes de código. Inspirado en Orca, pero solo con lo que uso. Para mí y para quien lo quiera.

**Regla principal:** nada innecesario, todo útil. Lo que no uso, no entra.

## Por qué

- De Orca uso poco: los agentes y ver el código generado.
- Echo en falta que me marque los errores.
- Quiero que vaya rápido.
- Me hace ilusión tener uno mío, aprender y hacer un proyecto más serio.

## Qué tiene que hacer

- Abrir proyectos y trabajar con worktrees de git.
- Lanzar Claude, Codex y OpenCode en terminales, varios a la vez.
- Ver el código y los cambios que han generado.
- Editar a mano cuando haga falta.
- Marcar errores en TypeScript, JavaScript, Angular y Java (Spring Boot).

## Decisiones

| Tema | Decisión |
|---|---|
| Base | Tauri |
| Quién programa | Los agentes (Claude programa y yo reviso todo) |

## Propuesta técnica (por confirmar al empezar)

| Pieza | Propuesta |
|---|---|
| Interfaz | Angular |
| Editor y diffs | CodeMirror 6 |
| Terminales | xterm.js |
| Parte en Rust | Lo mínimo: terminales, git, archivos y servidores de lenguaje |
| Errores | LSP: `typescript-language-server`, Angular Language Server y `jdtls` |

## Fases

Cada fase se revisa y se prueba antes de pasar a la siguiente.

- [ ] **1.** Abrir un proyecto y lanzar Claude, Codex u OpenCode en una terminal.
- [ ] **2.** Varios agentes a la vez, cada uno en su worktree.
- [ ] **3.** Navegar por el código, editarlo y ver los cambios.
- [ ] **4.** Errores en TypeScript y JavaScript.
- [ ] **5.** Errores en Angular.
- [ ] **6.** Errores en Java y Spring Boot.

Con la fase 2 ya debería servir para seguir desarrollando Nitu con Nitu.

## A tener en cuenta

- Tauri en Linux usa WebKitGTK: probar pronto que las terminales y el editor van fluidos.
- `jdtls` tarda en arrancar y gasta bastante memoria.
- Los worktrees traen detalles: dependencias, `.env`, puertos y conflictos.

## Por decidir

- Licencia (por ejemplo, MIT).
- Plataformas además de Linux.

## Más adelante

_Aquí van las ideas que surjan y no entren en las fases._
