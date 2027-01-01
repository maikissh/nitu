<div align="center">

![Nitu: Native IDE for Terminal Users](.github/readme/banner.png)

</div>

<sub><a href="README.md">English</a> · <b>Español</b> · <a href="https://maikissh.github.io/nitu/">Página web</a></sub>

<!-- PROVISIONAL: borrar este bloque al publicar la primera release -->
> Todavía no hay ninguna versión publicada. Los instaladores y las órdenes de instalación de este documento funcionarán a partir de la primera release.
<!-- FIN PROVISIONAL -->

## Qué es Nitu

**Nitu** (*Native IDE for Terminal Users*) es un IDE ligero y de código abierto para trabajar con agentes de código.

Cuando los agentes escriben buena parte del código, el trabajo consiste sobre todo en pedirles cambios, revisar lo que han hecho y corregirlo. Nitu reúne en una sola ventana lo necesario para ello: proyectos, terminales, archivos, cambios, errores e issues.

<div align="center">

![Ventana principal de Nitu, con el editor, un agente, una terminal y el árbol de archivos](.github/readme/es/principal.png)

</div>

## Errores donde trabaja el agente

Los errores del proyecto aparecen solos, en una lista y marcados en el editor, el árbol y las pestañas, y se vuelven a comprobar cuando los archivos cambian. No hace falta lanzar nada a mano ni se escribe nada en tu proyecto.

Estos son los lenguajes disponibles hoy. La idea es añadir más próximamente.

<div align="center">

![TypeScript, JavaScript, Angular, HTML, CSS, SCSS, Java y Spring Boot](.github/readme/languages.png)

</div>

<div align="center">

![Lista de errores del proyecto junto al editor](.github/readme/es/errores.png)

</div>

> Nitu no trae ningún lenguaje instalado. Añade desde **Ajustes** solo los que uses.

## El flujo de trabajo

<div align="center">

![Enviar al agente: el código, las líneas de un diff o un error llegan con su archivo y su línea, y el mensaje lo envías tú](.github/readme/es/enviar-al-agente.png)

</div>

<div align="center">

![Revisión de cambios: repasa línea a línea lo que ha tocado el agente antes de darlo por bueno](.github/readme/es/cambios.png)

</div>

<div align="center">

![Issues de GitHub: crea una issue, empiézala con un agente y dala por terminada desde tu tablero](.github/readme/es/issues.png)

</div>

## Agentes compatibles

Nitu detecta los agentes que tienes instalados y los abre con tu configuración habitual. En cada pestaña y proyecto se ve si el agente está trabajando, tiene una pregunta, ha terminado o ha fallado, y puede avisarte con sonido y notificación.

<div align="center">

![Los 15 agentes compatibles](.github/readme/agents.png)

</div>

> Solo Claude Code y OpenCode se han probado con el programa real; los demás, con un simulador.

## Instalación

| Sistema | Versiones | Cómo se instala | Estado |
| --- | --- | --- | --- |
| **Linux** | Cualquier distribución actual de 64 bits (x86_64), como Arch o Ubuntu 22.04 o posterior | Orden en la terminal | Estable |
| **Windows** | Windows 10 u 11 de 64 bits | Instalador `.exe` | Estable |
| **macOS** | macOS 14 o posterior, Apple Silicon e Intel | Orden en la terminal | Inestable |

### Linux

```sh
curl -fsSL https://github.com/maikissh/nitu/releases/latest/download/install-linux.sh | sh
```

### Windows

1. Descarga el archivo `-setup.exe` desde la [última release](https://github.com/maikissh/nitu/releases/latest).
2. Ábrelo. Como no está firmado con un certificado de pago, Windows SmartScreen mostrará un aviso: pulsa **Más información** y después **Ejecutar de todas formas**.
3. Sigue el asistente de instalación.

Se instala solo para tu usuario, sin permisos de administrador. No admite proyectos en carpetas de red ni dentro de WSL, y todavía no se ha probado en Windows 10.

### macOS

```sh
curl -fsSL https://github.com/maikissh/nitu/releases/latest/download/install-macos.sh | sh
```

### Requisitos

Nitu no instala estas herramientas; debes tenerlas en tu equipo.

| Herramienta | Cuándo hace falta |
| --- | --- |
| `git` | Siempre |
| Los agentes que quieras usar | Siempre. Claude Code, 2.1.335 o posterior |
| [Node.js](https://nodejs.org) 22.22.3, 24.15 o 26 en adelante | Para los errores de TypeScript y Angular |
| Java 25 o posterior | Para los errores de Java y Spring Boot |
| [GitHub CLI](https://cli.github.com) (`gh`) con la sesión iniciada | Para las issues |

Nitu avisa cuando hay una versión nueva y permite actualizar desde **Ajustes → Acerca de**.

## Privacidad

- Nitu **no envía datos de uso**.
- No guarda el texto de las terminales ni de las conversaciones.
- Solo se conecta a internet para buscar actualizaciones y cuando pides algo que lo necesita, como instalar un lenguaje o usar las issues. Cada agente se comunica con su propio servicio.

## Tecnologías

<div align="center">

![Tauri 2, Rust y Angular 22](.github/readme/stack.png)

</div>

La interfaz está hecha con Angular y usa [CodeMirror](https://codemirror.net) como editor y [xterm.js](https://xtermjs.org) como terminal. La parte en Rust se limita a lo que necesita el sistema: terminales, Git, archivos, portapapeles, ortografía y servidores de lenguaje. Al usar la vista web del sistema, Nitu no incluye un navegador propio.

## Compilar desde el código

Necesitas Node.js, Rust 1.94 o posterior y las dependencias de Tauri de tu sistema (guías para [Linux](raw/so/linux.md) y [Windows](raw/so/windows.md)).

```sh
git clone https://github.com/maikissh/nitu.git
cd nitu
npm ci
npm run tauri dev
```

El desarrollo se hace en la rama `develop` (`git switch develop`).

## Contribuir

Los errores y las propuestas se recogen en las [issues del repositorio](https://github.com/maikissh/nitu/issues).

## Sobre este proyecto

Nitu es un proyecto personal: lo desarrollo yo solo. Soy un estudiante interesado en la creación y el desarrollo de aplicaciones y webs mediante IA, y Nitu se ha hecho usando IA, con la [wiki para LLM de Karpathy](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) adaptada a mi manera.

Es mi primer proyecto y **puede contener errores**. Se inspira en [Orca](https://github.com/stablyai/orca), sin pretender copiarlo. Si algo no cuadra, escríbeme en las [issues](https://github.com/maikissh/nitu/issues).

Las skills y los scripts, míos o adaptados de otros, están en el repositorio. Úsalos sin problema.

## Licencia

Nitu es software libre bajo la licencia [GPL 3.0](LICENSE), con los términos adicionales de [NOTICE](NOTICE): las versiones modificadas deben conservar la autoría y usar otro nombre y otro logo.

Los logotipos de los agentes, lenguajes y tecnologías pertenecen a sus propietarios y se usan solo para identificarlos.

---

<p align="right">
  <sub>Creado por <a href="https://github.com/maikissh"><b>Daniel</b> (@maikissh)</a></sub>
</p>
