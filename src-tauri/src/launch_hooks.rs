use std::collections::HashMap;
use std::io;
use std::path::{Path, PathBuf};

use serde_json::{Map, Value, json};
use tauri::ipc::Channel;

use crate::agent_folder;
use crate::agent_hooks::{HookEvent, Hooks};
use crate::codex_hooks;
use crate::hook_messenger;

const PI_EXTENSION: &str = include_str!("agent_files/pi.js");
const OPENCODE2_PLUGIN: &str = include_str!("agent_files/opencode2.js");
const DSH_PLUGIN: &str = include_str!("agent_files/dsh.js");
const OPENCODE_CONFIG: &str = "OPENCODE_CONFIG_CONTENT";
const ANTIGRAVITY_PROGRESS: &str = "AGY_CLI_OSC94";
const FOLDER_AGENTS: [&str; 6] = ["cursor", "grok", "antigravity", "kimi", "zcode", "muse"];
const MUSE_PREFIX: &str = "MUSE_";
pub const ENABLED_BY_NITU: &str = "nitu-enabled";

const GEMINI_EVENTS: [&str; 6] = [
    "BeforeAgent",
    "BeforeTool",
    "AfterTool",
    "Notification",
    "AfterAgent",
    "SessionEnd",
];
const QWEN_EVENTS: [&str; 8] = [
    "UserPromptSubmit",
    "PreToolUse",
    "PostToolUse",
    "PostToolUseFailure",
    "PermissionRequest",
    "Stop",
    "StopFailure",
    "SessionEnd",
];
const CURSOR_EVENTS: [&str; 4] = ["beforeSubmitPrompt", "postToolUse", "postToolUseFailure", "stop"];
const GROK_EVENTS: [&str; 9] = [
    "UserPromptSubmit",
    "PreToolUse",
    "PostToolUse",
    "PostToolUseFailure",
    "Notification",
    "Stop",
    "StopFailure",
    "StopCancelled",
    "SessionEnd",
];
const KIMI_EVENTS: [&str; 10] = [
    "UserPromptSubmit",
    "PreToolUse",
    "PostToolUse",
    "PostToolUseFailure",
    "PermissionRequest",
    "PermissionResult",
    "Stop",
    "StopFailure",
    "Interrupt",
    "SessionEnd",
];
const ZCODE_EVENTS: [&str; 6] = [
    "UserPromptSubmit",
    "PreToolUse",
    "PermissionRequest",
    "PostToolUse",
    "PostToolUseFailure",
    "Stop",
];
const MUSE_EVENTS: [&str; 10] = [
    "UserPromptSubmit",
    "PreToolUse",
    "PermissionRequest",
    "PostToolUse",
    "PostToolUseFailure",
    "PostToolBatch",
    "Notification",
    "Stop",
    "StopFailure",
    "SessionEnd",
];
const COPILOT_EVENTS: [&str; 7] = [
    "UserPromptSubmit",
    "PreToolUse",
    "PostToolUse",
    "PostToolUseFailure",
    "Notification",
    "Stop",
    "ErrorOccurred",
];

pub struct Places {
    pub data: PathBuf,
    pub home: PathBuf,
    pub program: PathBuf,
    pub variables: HashMap<String, String>,
}

pub struct Opening {
    pub args: Vec<String>,
    pub env: Vec<(String, String)>,
}

struct SystemSettings {
    variable: &'static str,
    linux: &'static str,
    mac: &'static str,
    windows: &'static str,
}

const GEMINI_SYSTEM: SystemSettings = SystemSettings {
    variable: "GEMINI_CLI_SYSTEM_SETTINGS_PATH",
    linux: "/etc/gemini-cli/settings.json",
    mac: "/Library/Application Support/GeminiCli/settings.json",
    windows: r"C:\ProgramData\gemini-cli\settings.json",
};
const QWEN_SYSTEM: SystemSettings = SystemSettings {
    variable: "QWEN_CODE_SYSTEM_SETTINGS_PATH",
    linux: "/etc/qwen-code/settings.json",
    mac: "/Library/Application Support/QwenCode/settings.json",
    windows: r"C:\ProgramData\qwen-code\settings.json",
};

impl SystemSettings {
    fn file(&self) -> &'static Path {
        Path::new(if cfg!(windows) {
            self.windows
        } else if cfg!(target_os = "macos") {
            self.mac
        } else {
            self.linux
        })
    }

    fn is_taken(&self, variables: &HashMap<String, String>, file: &Path) -> bool {
        variables.contains_key(self.variable) || file.exists()
    }
}

pub fn variables(agent: &str) -> Vec<&'static str> {
    let system = match agent {
        "gemini" => Some(GEMINI_SYSTEM.variable),
        "qwen-code" => Some(QWEN_SYSTEM.variable),
        "opencode2" => Some(OPENCODE_CONFIG),
        _ => None,
    };
    system.into_iter().chain(agent_folder::variable(agent)).collect()
}

pub fn prepare(
    hooks: &Hooks,
    agent: &str,
    script: bool,
    places: &Places,
    events: Channel<HookEvent>,
    opening: &mut Opening,
) -> io::Result<Option<u32>> {
    let known = ["codex", "gemini", "qwen-code", "copilot", "pi", "opencode2", "dsh"];
    if !known.iter().chain(&FOLDER_AGENTS).any(|name| *name == agent)
        || (agent == "codex" && script)
    {
        return Ok(None);
    }
    let (variables, launch) = hooks.listen(&places.data, &places.program, events)?;
    if agent == "muse" {
        let copies = variables.iter().map(|(name, value)| (format!("{MUSE_PREFIX}{name}"), value.clone()));
        opening.env.extend(copies);
    }
    opening.env.extend(variables);
    opening.env.push((hook_messenger::AGENT.into(), agent.into()));
    let added = match agent {
        "codex" => {
            opening.args.splice(0..0, codex_hooks::args());
            Ok(())
        }
        "gemini" => layered(hooks, agent, &GEMINI_SYSTEM, places, launch, opening, || {
            Ok(gemini_settings())
        }),
        "qwen-code" => layered(hooks, agent, &QWEN_SYSTEM, places, launch, opening, || {
            qwen_settings(hooks, launch)
        }),
        "copilot" => copilot(hooks, launch, opening),
        "pi" => pi(hooks, launch, opening),
        "dsh" => dsh(hooks, launch, opening),
        _ if FOLDER_AGENTS.contains(&agent) => {
            in_its_folder(agent, places, opening);
            Ok(())
        }
        _ => opencode2(hooks, places, launch, opening),
    };
    if let Err(error) = added {
        hooks.forget(launch);
        return Err(error);
    }
    Ok(Some(launch))
}

fn layered(
    hooks: &Hooks,
    agent: &str,
    system: &SystemSettings,
    places: &Places,
    launch: u32,
    opening: &mut Opening,
    settings: impl FnOnce() -> io::Result<Value>,
) -> io::Result<()> {
    let known = &places.variables;
    pass_variables(agent, known, opening);
    let folder = if system.is_taken(known, system.file()) {
        agent_folder::install(agent, &places.home, known, &places.program)
    } else {
        let file = hooks.file(launch, "settings.json", &settings()?.to_string())?;
        opening.env.push((system.variable.into(), file.display().to_string()));
        agent_folder::uninstall(agent, &places.home, known)
    };
    if let Err(error) = folder {
        eprintln!("No se han podido cambiar los avisos de «{agent}»: {error}");
    }
    Ok(())
}

fn pass_variables(agent: &str, known: &HashMap<String, String>, opening: &mut Opening) {
    let passed = variables(agent)
        .into_iter()
        .filter_map(|name| Some((name.to_owned(), known.get(name)?.clone())));
    opening.env.extend(passed);
}

fn in_its_folder(agent: &str, places: &Places, opening: &mut Opening) {
    pass_variables(agent, &places.variables, opening);
    if agent == "antigravity" {
        opening.env.push((ANTIGRAVITY_PROGRESS.into(), "on".into()));
    }
    let added = agent_folder::install(agent, &places.home, &places.variables, &places.program);
    if let Err(error) = added {
        eprintln!("No se han podido poner los avisos de «{agent}»: {error}");
    }
}

#[derive(Clone, Copy)]
enum Shell {
    Sh,
    Pwsh,
    Cmd,
}

fn native_shell(windows: Shell) -> Shell {
    if cfg!(windows) { windows } else { Shell::Sh }
}

fn own_agent_command(shell: Shell, agent: &str, reply: Option<&str>) -> String {
    let program = hook_messenger::PROGRAM;
    let owner = hook_messenger::AGENT;
    let argument = hook_messenger::ARGUMENT;
    match shell {
        Shell::Sh => {
            let send = format!(
                r#"[ -z "${{{program}:-}}" ] || [ "${{{owner}:-}}" != {agent} ] || "${{{program}}}" {argument} || true"#
            );
            reply.map_or(send.clone(), |reply| format!("{send}; echo '{reply}'"))
        }
        Shell::Pwsh => {
            let send = format!(
                "if ($env:{program} -and $env:{owner} -eq '{agent}') {{ & $env:{program} {argument} | Out-Null }}"
            );
            let answer = reply.map(|reply| format!("Write-Output '{reply}'; ")).unwrap_or_default();
            format!("{send}; {answer}exit 0")
        }
        Shell::Cmd => {
            let send = format!(
                r#"(if defined {program} if "%{owner}%"=="{agent}" "%{program}%" {argument} >nul)"#
            );
            let answer = reply.map_or("ver >nul".into(), |reply| format!("echo {reply}"));
            format!("{send} & {answer}")
        }
    }
}

pub fn cursor_settings() -> Value {
    let shell = native_shell(Shell::Pwsh);
    let events: Map<String, Value> = CURSOR_EVENTS
        .iter()
        .map(|event| {
            let reply = if *event == "beforeSubmitPrompt" { r#"{"continue":true}"# } else { "{}" };
            let command = own_agent_command(shell, "cursor", Some(reply));
            ((*event).into(), json!([{ "command": command, "timeout": 5 }]))
        })
        .collect();
    json!({ "version": 1, "hooks": events })
}

pub fn grok_settings() -> Value {
    let command = own_agent_command(native_shell(Shell::Pwsh), "grok", None);
    let hook = json!({ "type": "command", "command": command, "timeout": 5 });
    let mut settings = hooks_of(&GROK_EVENTS, &hook);
    settings["hooks"]["Notification"][0]["matcher"] = "permission_prompt".into();
    settings
}

pub fn antigravity_settings() -> Value {
    let shell = native_shell(Shell::Cmd);
    let hook = |reply: &str| {
        let command = own_agent_command(shell, "antigravity", Some(reply));
        json!({ "type": "command", "command": command, "timeout": 5 })
    };
    json!({ "nitu": {
        "PreInvocation": [hook("{}")],
        "PreToolUse": [{ "matcher": "ask_question", "hooks": [hook("{}")] }],
        "PostToolUse": [{ "matcher": "*", "hooks": [hook("{}")] }],
        "Stop": [hook(r#"{"decision":"stop"}"#)],
    } })
}

pub fn kimi_settings() -> String {
    let command = own_agent_command(native_shell(Shell::Pwsh), "kimi", None);
    let command = Value::from(command);
    KIMI_EVENTS
        .iter()
        .map(|event| format!("[[hooks]]\nevent = \"{event}\"\ncommand = {command}\ntimeout = 5\n"))
        .collect::<Vec<_>>()
        .join("\n")
}

fn in_sh(command: &str) -> String {
    format!("/bin/sh -c '{command}'")
}

pub fn zcode_settings(turned_on: bool) -> Value {
    let shell = native_shell(Shell::Cmd);
    let mut command = own_agent_command(shell, "zcode", None);
    if turned_on {
        let argument = hook_messenger::ARGUMENT;
        command = command.replace(argument, &format!("{argument} {ENABLED_BY_NITU}"));
    }
    if matches!(shell, Shell::Sh) {
        command = in_sh(&command);
    }
    let hook = json!({ "type": "command", "command": command, "timeout": 5 });
    let mut settings = hooks_of(&ZCODE_EVENTS, &hook);
    let events = settings["hooks"].take();
    settings["hooks"] = json!({ "enabled": true, "events": events });
    settings
}

pub fn muse_command(windows: bool) -> String {
    let program = hook_messenger::PROGRAM;
    let address = hook_messenger::ADDRESS;
    let auth = hook_messenger::AUTH;
    let argument = hook_messenger::ARGUMENT;
    let prefix = MUSE_PREFIX;
    if windows {
        format!(
            "if ($env:{prefix}{program}) {{ $env:{address} = $env:{prefix}{address}; $env:{auth} = $env:{prefix}{auth}; & $env:{prefix}{program} {argument} | Out-Null }}; exit 0"
        )
    } else {
        in_sh(&format!(
            r#"[ -z "${{{prefix}{program}:-}}" ] || {address}="${{{prefix}{address}:-}}" {auth}="${{{prefix}{auth}:-}}" "${{{prefix}{program}}}" {argument} || true"#
        ))
    }
}

pub fn muse_settings() -> Value {
    let command = muse_command(cfg!(windows));
    let hook = json!({ "type": "command", "command": command, "timeout": 5 });
    let mut settings = hooks_of(&MUSE_EVENTS, &hook);
    settings["schema_version"] = 1.into();
    settings
}

pub fn messenger_command(windows: bool) -> String {
    let program = hook_messenger::PROGRAM;
    let argument = hook_messenger::ARGUMENT;
    if windows {
        format!("if ($env:{program}) {{ & $env:{program} {argument} | Out-Null }}; exit 0")
    } else {
        format!(r#"[ -z "${program}" ] || "${program}" {argument} || true"#)
    }
}

fn hooks_of(events: &[&str], hook: &Value) -> Value {
    let events: Map<String, Value> = events
        .iter()
        .map(|event| ((*event).into(), json!([{ "hooks": [hook] }])))
        .collect();
    json!({ "hooks": events })
}

pub fn gemini_settings() -> Value {
    let command = messenger_command(cfg!(windows));
    let hook = json!({ "name": "nitu", "type": "command", "command": command, "timeout": 5000 });
    hooks_of(&GEMINI_EVENTS, &hook)
}

pub fn qwen_folder_settings() -> Value {
    let command = messenger_command(cfg!(windows));
    let mut hook = json!({ "name": "nitu", "type": "command", "command": command, "timeout": 5 });
    if cfg!(windows) {
        hook["shell"] = "powershell".into();
    }
    hooks_of(&QWEN_EVENTS, &hook)
}

fn qwen_settings(hooks: &Hooks, launch: u32) -> io::Result<Value> {
    let (url, authorization) = hooks.endpoint(launch)?;
    let hook = json!({
        "name": "nitu",
        "type": "http",
        "url": url,
        "headers": { "Authorization": authorization },
        "timeout": 5,
    });
    Ok(hooks_of(&QWEN_EVENTS, &hook))
}

fn copilot(hooks: &Hooks, launch: u32, opening: &mut Opening) -> io::Result<()> {
    let manifest = json!({ "name": "nitu", "version": "1.0.0", "hooks": "hooks.json" });
    let hook = json!({
        "type": "command",
        "bash": messenger_command(false),
        "powershell": messenger_command(true),
        "timeoutSec": 5,
    });
    let events: Map<String, Value> =
        COPILOT_EVENTS.iter().map(|event| ((*event).into(), json!([hook]))).collect();
    hooks.file(launch, "plugin/plugin.json", &manifest.to_string())?;
    let file = hooks.file(launch, "plugin/hooks.json", &json!({ "version": 1, "hooks": events }).to_string())?;
    let folder = file.parent().unwrap_or(&file).display();
    opening.args.insert(0, format!("--plugin-dir={folder}"));
    Ok(())
}

fn pi(hooks: &Hooks, launch: u32, opening: &mut Opening) -> io::Result<()> {
    let file = hooks.file(launch, "nitu.js", PI_EXTENSION)?;
    opening.args.splice(0..0, ["--extension".into(), file.display().to_string()]);
    Ok(())
}

fn dsh(hooks: &Hooks, launch: u32, opening: &mut Opening) -> io::Result<()> {
    hooks.file(launch, "nitu.mjs", DSH_PLUGIN)?;
    let patch = json!([{ "insert": [{ "id": "nitu-notices", "name": "./nitu.mjs" }] }]);
    let file = hooks.file(launch, "cordis.patch.yml", &patch.to_string())?;
    opening.args.splice(0..0, ["--patch".into(), file.display().to_string()]);
    Ok(())
}

fn opencode2(hooks: &Hooks, places: &Places, launch: u32, opening: &mut Opening) -> io::Result<()> {
    let manifest = json!({
        "name": "nitu",
        "type": "module",
        "main": "./index.js",
        "exports": { ".": "./index.js", "./server": "./index.js" },
    });
    hooks.file(launch, "plugin/package.json", &manifest.to_string())?;
    let file = hooks.file(launch, "plugin/index.js", OPENCODE2_PLUGIN)?;
    let folder = file.parent().unwrap_or(&file).display().to_string();
    let own = places.variables.get(OPENCODE_CONFIG).map(String::as_str);
    match with_plugin(own, &folder) {
        Some(config) => opening.env.push((OPENCODE_CONFIG.into(), config)),
        None => {
            eprintln!("No se entiende «{OPENCODE_CONFIG}»: OpenCode 2 se abre sin avisos.");
            opening.env.extend(own.map(|own| (OPENCODE_CONFIG.into(), own.into())));
        }
    }
    Ok(())
}

fn with_plugin(own: Option<&str>, folder: &str) -> Option<String> {
    let mut config: Value = serde_json::from_str(own.unwrap_or("{}")).ok()?;
    let plugins = config.as_object_mut()?.entry("plugins").or_insert_with(|| json!([]));
    plugins.as_array_mut()?.push(folder.into());
    Some(config.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::temporary_dir::TemporaryDir;

    #[test]
    fn leaves_the_system_settings_of_the_person_alone() {
        let dir = TemporaryDir::new();
        let missing = dir.0.join("settings.json");
        let mut variables = HashMap::new();

        assert!(!GEMINI_SYSTEM.is_taken(&variables, &missing));
        assert!(GEMINI_SYSTEM.is_taken(&variables, &dir.0));
        variables.insert(GEMINI_SYSTEM.variable.into(), "/own.json".into());
        assert!(GEMINI_SYSTEM.is_taken(&variables, &missing));
        assert!(!QWEN_SYSTEM.is_taken(&variables, &missing));
    }

    #[test]
    fn adds_its_plugin_to_the_opencode_configuration_of_the_person() {
        let config = |own| with_plugin(own, "/nitu").map(|text| serde_json::from_str::<Value>(&text).unwrap());

        assert_eq!(config(None), Some(json!({ "plugins": ["/nitu"] })));
        assert_eq!(
            config(Some(r#"{"model":"m","plugins":["own"]}"#)),
            Some(json!({ "model": "m", "plugins": ["own", "/nitu"] }))
        );
        for broken in ["{", "[]", r#"{"plugins":1}"#] {
            assert_eq!(config(Some(broken)), None);
        }
    }

    #[cfg(unix)]
    #[test]
    fn calls_the_messenger_of_a_folder_only_for_the_agent_that_owns_it() {
        for reply in [None, Some(r#"{"continue":true}"#)] {
            let command = own_agent_command(Shell::Sh, "grok", reply);
            for (program, agent, called) in [
                ("", "grok", false),
                ("/bin/echo", "cursor", false),
                ("/bin/echo", "", false),
                ("/bin/echo", "grok", true),
                ("/does/not/exist", "grok", false),
            ] {
                let output = std::process::Command::new("/bin/sh")
                    .args(["-c", &command])
                    .env(hook_messenger::PROGRAM, program)
                    .env(hook_messenger::AGENT, agent)
                    .stderr(std::process::Stdio::null())
                    .output()
                    .unwrap();
                let text = String::from_utf8(output.stdout).unwrap();

                assert!(output.status.success());
                assert_eq!(text.contains(hook_messenger::ARGUMENT), called, "{program} {agent}");
                assert_eq!(text.contains("continue"), reply.is_some());
            }
        }
    }

    #[cfg(unix)]
    #[test]
    fn calls_the_messenger_of_muse_with_the_variables_it_lets_through() {
        let command = muse_command(false);
        for (program, called) in [("", false), ("/bin/echo", true), ("/does/not/exist", false)] {
            let output = std::process::Command::new("/bin/sh")
                .args(["-c", &command])
                .env_clear()
                .env(format!("{MUSE_PREFIX}{}", hook_messenger::PROGRAM), program)
                .stderr(std::process::Stdio::null())
                .output()
                .unwrap();
            let text = String::from_utf8(output.stdout).unwrap();

            assert!(output.status.success());
            assert_eq!(text.contains(hook_messenger::ARGUMENT), called, "{program}");
        }
        for name in [hook_messenger::ADDRESS, hook_messenger::AUTH] {
            assert!(muse_command(true).contains(&format!("$env:{MUSE_PREFIX}{name}")));
            assert!(command.contains(&format!("{MUSE_PREFIX}{name}")));
        }
    }

    #[test]
    fn calls_the_messenger_only_inside_nitu_and_never_fails() {
        for windows in [false, true] {
            let command = messenger_command(windows);
            assert!(command.contains(hook_messenger::PROGRAM));
            assert!(command.contains(hook_messenger::ARGUMENT));
        }
        if cfg!(unix) {
            for program in ["", "/does/not/exist"] {
                let status = std::process::Command::new("/bin/sh")
                    .args(["-c", &messenger_command(false)])
                    .env(hook_messenger::PROGRAM, program)
                    .stderr(std::process::Stdio::null())
                    .status()
                    .unwrap();
                assert!(status.success());
            }
        }
    }
}
