<div align="center">

![Nitu: Native IDE for Terminal Users](.github/readme/banner.png)

</div>

<sub><b>English</b> · <a href="README.es.md">Español</a> · <a href="https://maikissh.github.io/nitu/">Website</a></sub>

<!-- PROVISIONAL: delete this block when the first release is published -->
> No version has been published yet. The installers and install commands in this document will work from the first release on.
<!-- END PROVISIONAL -->

## What is Nitu

**Nitu** (*Native IDE for Terminal Users*) is a lightweight, open source IDE for working with coding agents.

When agents write a good part of the code, the work is mostly asking them for changes, reviewing what they did and correcting it. Nitu brings what that takes into a single window: projects, terminals, files, changes, errors and issues.

<div align="center">

![Nitu's main window, with the editor, an agent, a terminal and the file tree](.github/readme/en/principal.png)

</div>

## Errors where the agent works

Project errors show up on their own, in a list and marked in the editor, the tree and the tabs, and they are checked again when files change. There is nothing to run by hand and nothing is written to your project.

These are the languages available today. The plan is to add more soon.

<div align="center">

![TypeScript, JavaScript, Angular, HTML, CSS, SCSS, Java and Spring Boot](.github/readme/languages.png)

</div>

<div align="center">

![List of project errors next to the editor](.github/readme/en/errores.png)

</div>

> Nitu comes with no language installed. Add only the ones you use from **Settings**.

## The workflow

<div align="center">

![Send to the agent: code, diff lines or an error arrive with their file and line, and you send the message](.github/readme/en/enviar-al-agente.png)

</div>

<div align="center">

![Reviewing changes: go through what the agent touched, line by line, before accepting it](.github/readme/en/cambios.png)

</div>

<div align="center">

![GitHub issues: create an issue, start it with an agent and finish it from your board](.github/readme/en/issues.png)

</div>

## Supported agents

Nitu detects the agents you have installed and opens them with your usual configuration. Each tab and project shows whether the agent is working, has a question, has finished or has failed, and Nitu can alert you with a sound and a notification.

<div align="center">

![The 15 supported agents](.github/readme/agents.png)

</div>

> Only Claude Code and OpenCode have been tested with the real program; the others, with a simulator.

## Installation

| System | Versions | How to install | Status |
| --- | --- | --- | --- |
| **Linux** | Any current 64-bit (x86_64) distribution, such as Arch or Ubuntu 22.04 or later | Terminal command | Stable |
| **Windows** | Windows 10 or 11, 64-bit | `.exe` installer | Stable |
| **macOS** | macOS 14 or later, Apple Silicon and Intel | Terminal command | Unstable |

### Linux

```sh
curl -fsSL https://github.com/maikissh/nitu/releases/latest/download/install-linux.sh | sh
```

### Windows

1. Download the `-setup.exe` file from the [latest release](https://github.com/maikissh/nitu/releases/latest).
2. Open it. As it is not signed with a paid certificate, Windows SmartScreen will show a warning: click **More info** and then **Run anyway**.
3. Follow the setup wizard.

It installs for your user only, without administrator permissions. Projects in network folders or inside WSL are not supported, and it has not been tested on Windows 10 yet.

### macOS

```sh
curl -fsSL https://github.com/maikissh/nitu/releases/latest/download/install-macos.sh | sh
```

### Requirements

Nitu does not install these tools; you need to have them on your computer.

| Tool | When it is needed |
| --- | --- |
| `git` | Always |
| The agents you want to use | Always. Claude Code, 2.1.335 or later |
| [Node.js](https://nodejs.org) 22.22.3, 24.15, or 26 and later | For TypeScript and Angular errors |
| Java 25 or later | For Java and Spring Boot errors |
| [GitHub CLI](https://cli.github.com) (`gh`), signed in | For issues |

Nitu tells you when there is a new version and lets you update from **Settings → About**.

## Privacy

- Nitu **does not send usage data**.
- It does not store the text of your terminals or conversations.
- It only connects to the internet to check for updates and when you ask for something that needs it, such as installing a language or using issues. Each agent talks to its own service.

## Built with

<div align="center">

![Tauri 2, Rust and Angular 22](.github/readme/stack.png)

</div>

The interface is built with Angular, using [CodeMirror](https://codemirror.net) as the editor and [xterm.js](https://xtermjs.org) as the terminal. The Rust side is limited to what needs the system: terminals, Git, files, clipboard, spell checking and language servers. Since it uses the system web view, Nitu does not bundle its own browser.

## Building from source

You need Node.js, Rust 1.94 or later and the Tauri dependencies for your system (guides, in Spanish, for [Linux](raw/so/linux.md) and [Windows](raw/so/windows.md)).

```sh
git clone https://github.com/maikissh/nitu.git
cd nitu
npm ci
npm run tauri dev
```

Development happens on the `develop` branch (`git switch develop`).

## Contributing

Bugs and suggestions are tracked in the [repository issues](https://github.com/maikissh/nitu/issues).

## About this project

Nitu is a personal project: I develop it on my own. I am a student interested in creating and developing apps and websites with AI, and Nitu has been made using AI, with [Karpathy's LLM wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) adapted to my own way.

It is my first project and **it may contain bugs**. It is inspired by [Orca](https://github.com/stablyai/orca), without trying to copy it. If something looks off, write to me in the [issues](https://github.com/maikissh/nitu/issues).

The skills and scripts, mine or adapted from others, are in the repository. Feel free to use them.

## License

Nitu is free software under the [GPL 3.0](LICENSE) license, with the additional terms in [NOTICE](NOTICE): modified versions must keep the author attribution and use a different name and logo.

The logos of agents, languages and technologies belong to their owners and are only used to identify them.

---

<p align="right">
  <sub>Created by <a href="https://github.com/maikissh"><b>Daniel</b> (@maikissh)</a></sub>
</p>
