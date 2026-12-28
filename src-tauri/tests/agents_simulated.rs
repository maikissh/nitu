use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc::{Receiver, channel};

use nitu_lib::agent_folder;
use nitu_lib::agent_hooks::Hooks;
use nitu_lib::launch_hooks::{self, Opening, Places};
use serde_json::{Value, json};
use tauri::ipc::{Channel, InvokeResponseBody};

struct Run {
    events: Vec<Value>,
    args: Vec<String>,
    env: Vec<(String, String)>,
}

struct Home(PathBuf);

impl Home {
    fn new(name: &str) -> Self {
        let path = std::env::temp_dir().join(format!("nitu {name}-{}", std::process::id()));
        fs::create_dir_all(&path).unwrap();
        Self(path)
    }
}

impl Drop for Home {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

struct Started {
    launch: u32,
    child: Child,
    received: Receiver<String>,
    args: Vec<String>,
    env: Vec<(String, String)>,
}

fn run(
    home: &Path,
    agent: &str,
    simulated: &str,
    variables: &[(&str, &str)],
    resume: &[&str],
    steps: &str,
) -> Run {
    let hooks = Hooks::default();
    let started = start(&hooks, home, agent, simulated, variables, resume, steps);
    let run = finish(&hooks, agent, started);
    hooks.clean_up();
    run
}

fn start(
    hooks: &Hooks,
    home: &Path,
    agent: &str,
    simulated: &str,
    variables: &[(&str, &str)],
    resume: &[&str],
    steps: &str,
) -> Started {
    let (sender, received) = channel();
    let events = Channel::new(move |body| {
        if let InvokeResponseBody::Json(json) = body {
            let _ = sender.send(json);
        }
        Ok(())
    });
    let places = Places {
        data: home.join("data"),
        home: home.to_path_buf(),
        program: PathBuf::from(env!("CARGO_BIN_EXE_nitu-dev")),
        variables: variables
            .iter()
            .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
            .collect::<HashMap<_, _>>(),
    };
    let mut opening = Opening {
        args: Vec::new(),
        env: Vec::new(),
    };
    let launch = launch_hooks::prepare(hooks, agent, false, &places, events, &mut opening)
        .unwrap()
        .unwrap();
    opening.args.extend(resume.iter().map(|arg| (*arg).to_owned()));

    let child = Command::new("node")
        .arg(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/agents/simulator.mjs"))
        .args(&opening.args)
        .env_remove("GEMINI_CLI_HOME")
        .env_remove("QWEN_HOME")
        .env_remove("GROK_HOME")
        .env_remove("KIMI_CODE_HOME")
        .env_remove("XDG_CONFIG_HOME")
        .envs(opening.env.iter().cloned())
        .env("NITU_SIMULATOR_AGENT", simulated)
        .env("NITU_SIMULATOR_STEPS", steps)
        .env("HOME", home)
        .env("SHELL", "/bin/sh")
        .env_remove("DISPLAY")
        .env_remove("WAYLAND_DISPLAY")
        .stdin(Stdio::null())
        .spawn()
        .expect("hace falta Node para el simulador");
    Started {
        launch,
        child,
        received,
        args: opening.args,
        env: opening.env,
    }
}

fn finish(hooks: &Hooks, agent: &str, mut started: Started) -> Run {
    assert!(started.child.wait().unwrap().success(), "{agent}");
    hooks.forget(started.launch);

    Run {
        events: started
            .received
            .try_iter()
            .map(|event| serde_json::from_str(&event).unwrap())
            .collect(),
        args: started.args,
        env: started.env,
    }
}

fn field<'a>(run: &'a Run, name: &str) -> Vec<&'a Value> {
    run.events.iter().map(|event| &event[name]).collect()
}

fn variable<'a>(run: &'a Run, name: &str) -> Option<&'a str> {
    run.env
        .iter()
        .find(|(key, _)| key == name)
        .map(|(_, value)| value.as_str())
}

#[test]
fn receives_the_notices_of_gemini_without_writing_in_its_folder() {
    let home = Home::new("gemini");
    let steps = "message,tool,permission,question,end,clear";

    let run = run(&home.0, "gemini", "gemini", &[], &["--resume", "before"], steps);

    assert_eq!(
        field(&run, "name"),
        [
            "BeforeAgent",
            "BeforeTool",
            "AfterTool",
            "Notification",
            "BeforeTool",
            "AfterAgent",
            "SessionEnd"
        ]
    );
    assert!(field(&run, "sessionId").iter().all(|id| *id == "before"));
    assert_eq!(run.events[3]["kind"], "ToolPermission");
    assert!(variable(&run, "GEMINI_CLI_SYSTEM_SETTINGS_PATH").is_some());
    assert!(!home.0.join(".gemini").exists());
}

#[test]
fn receives_the_notices_of_qwen_code_over_http_without_writing_in_its_folder() {
    let home = Home::new("qwen");
    let steps = "message,tool,permission,question,end,failure,interrupt,subagent,clear";

    let run = run(&home.0, "qwen-code", "qwen", &[], &[], steps);

    assert_eq!(run.events.len(), 10);
    assert_eq!(run.events[7]["interrupted"], json!(true));
    assert_eq!(run.events[8]["subagent"], json!(true));
    assert!(variable(&run, "QWEN_CODE_SYSTEM_SETTINGS_PATH").is_some());
    assert!(!home.0.join(".qwen").exists());
}

#[test]
fn writes_in_their_folder_when_the_system_settings_are_already_used() {
    for (agent, simulated, variable_name, folder, step, name) in [
        ("gemini", "gemini", "GEMINI_CLI_SYSTEM_SETTINGS_PATH", ".gemini", "message", "BeforeAgent"),
        ("qwen-code", "qwen", "QWEN_CODE_SYSTEM_SETTINGS_PATH", ".qwen", "end", "Stop"),
    ] {
        let home = Home::new(&format!("{simulated}-taken"));
        let own = home.0.join("own.json").display().to_string();
        let settings = home.0.join(folder).join("settings.json");

        let first = run(&home.0, agent, simulated, &[(variable_name, &own)], &[], step);
        let text = fs::read_to_string(&settings).unwrap();
        let second = run(&home.0, agent, simulated, &[(variable_name, &own)], &[], step);

        assert_eq!(field(&first, "name"), [name]);
        assert_eq!(field(&second, "name"), [name]);
        assert_eq!(fs::read_to_string(&settings).unwrap(), text);
        assert_eq!(variable(&first, variable_name), Some(own.as_str()));
    }
}

#[test]
fn receives_the_notices_of_copilot_from_its_plugin() {
    let home = Home::new("copilot");
    let steps = "message,tool,permission,question,end,failure,subagent";

    let run = run(&home.0, "copilot", "copilot", &[], &["--session-id=chosen"], steps);

    assert_eq!(
        field(&run, "name"),
        [
            "UserPromptSubmit",
            "PreToolUse",
            "PostToolUse",
            "Notification",
            "Notification",
            "Stop",
            "ErrorOccurred",
            "PreToolUse"
        ]
    );
    assert!(field(&run, "sessionId").iter().all(|id| *id == "chosen"));
    assert_eq!(run.events[6]["fatal"], json!(true));
    assert!(run.args[0].starts_with("--plugin-dir="));
    assert!(!home.0.join(".copilot").exists());
}

#[test]
fn receives_the_notices_of_pi_from_its_extension() {
    let home = Home::new("pi");
    let session = home.0.join("session.jsonl").display().to_string();
    let steps = "message,tool,permission,answer,end,failure,interrupt,clear";

    let run = run(&home.0, "pi", "pi", &[], &["--session", &session], steps);

    assert_eq!(
        field(&run, "name"),
        [
            "UserPromptSubmit",
            "UserPromptSubmit",
            "PreToolUse",
            "PostToolUse",
            "PermissionRequest",
            "PostToolUse",
            "Stop",
            "StopFailure",
            "Interrupt",
            "SessionEnd"
        ]
    );
    assert!(run.events[..9].iter().all(|event| event["sessionId"] == session.as_str()));
    assert_eq!(run.events[9]["reason"], "clear");
    assert!(!home.0.join(".pi").exists());
}

#[test]
fn receives_the_notices_of_opencode_2_from_its_plugin() {
    let home = Home::new("opencode2");
    let steps = "message,permission,answer,question,end,failure,interrupt,subagent";
    let own = r#"{"plugins":["own"]}"#;

    let run = run(
        &home.0,
        "opencode2",
        "opencode2",
        &[("OPENCODE_CONFIG_CONTENT", own)],
        &["--session", "ses_main"],
        steps,
    );

    assert_eq!(
        field(&run, "name"),
        [
            "UserPromptSubmit",
            "PermissionRequest",
            "PostToolUse",
            "PermissionRequest",
            "Stop",
            "StopFailure",
            "Interrupt",
            "Stop"
        ]
    );
    assert_eq!(run.events[7]["subagent"], json!(true));
    assert_eq!(run.events[0]["sessionId"], "ses_main");
    let config: Value = serde_json::from_str(variable(&run, "OPENCODE_CONFIG_CONTENT").unwrap()).unwrap();
    assert_eq!(config["plugins"][0], "own");
}

fn own_file(home: &Path, file: &str, text: &str) -> PathBuf {
    let path = home.join(file);
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(&path, text).unwrap();
    path
}

fn uninstall(home: &Path, agent: &str) {
    agent_folder::uninstall(agent, home, &HashMap::new()).unwrap();
}

fn parsed(path: &Path) -> Value {
    serde_json::from_str(&fs::read_to_string(path).unwrap()).unwrap()
}

#[test]
fn receives_the_notices_of_cursor_and_keeps_those_of_the_person() {
    let home = Home::new("cursor");
    let own = r#"{"hooks":{"stop":[{"command":"echo '{}'"}]},"version":1}"#;
    let file = own_file(&home.0, ".cursor/hooks.json", own);
    let steps = "message,tool,end,failure,interrupt";

    let run = run(&home.0, "cursor", "cursor", &[], &["--resume", "before"], steps);

    assert_eq!(
        field(&run, "name"),
        ["beforeSubmitPrompt", "postToolUse", "stop", "stop", "stop"]
    );
    assert!(field(&run, "sessionId").iter().all(|id| *id == "before"));
    assert_eq!(run.events[3]["status"], "error");
    uninstall(&home.0, "cursor");
    assert_eq!(parsed(&file), serde_json::from_str::<Value>(own).unwrap());
}

#[test]
fn receives_each_notice_of_grok_once_although_it_also_reads_those_of_cursor() {
    let home = Home::new("grok");
    agent_folder::install("cursor", &home.0, &HashMap::new(), Path::new("nitu")).unwrap();
    let steps = "message,tool,permission,question,end,failure,interrupt,subagent,close";

    let run = run(&home.0, "grok", "grok", &[], &["--resume", "before"], steps);

    assert_eq!(
        field(&run, "name"),
        [
            "UserPromptSubmit",
            "PreToolUse",
            "PostToolUse",
            "Notification",
            "PreToolUse",
            "Stop",
            "StopFailure",
            "StopCancelled",
            "PostToolUse"
        ]
    );
    assert!(field(&run, "sessionId").iter().all(|id| *id == "before"));
    assert_eq!(run.events[3]["kind"], "permission_prompt");
    assert_eq!(run.events[8]["subagent"], json!(true));
    uninstall(&home.0, "grok");
    assert!(!home.0.join(".grok/hooks/nitu.json").exists());
}

#[test]
fn receives_the_notices_of_antigravity_and_keeps_those_of_the_person() {
    let home = Home::new("antigravity");
    let own = r#"{"mine":{"Stop":[{"command":"echo '{\"decision\":\"stop\"}'"}]}}"#;
    let file = own_file(&home.0, ".gemini/config/hooks.json", own);
    let steps = "message,tool,permission,question,end,failure,interrupt,subagent";

    let run = run(&home.0, "antigravity", "antigravity", &[], &["--conversation", "before"], steps);

    assert_eq!(
        field(&run, "name"),
        [
            "PreInvocation",
            "PostToolUse",
            "PreToolUse",
            "Stop",
            "Stop",
            "Stop",
            "PreInvocation"
        ]
    );
    assert!(field(&run, "sessionId").iter().all(|id| *id == "before"));
    assert_eq!(run.events[2]["tool"], "ask_question");
    assert_eq!(run.events[5]["reason"], "USER_CANCELED");
    assert_eq!(run.events[6]["subagent"], json!(true));
    assert_eq!(variable(&run, "AGY_CLI_OSC94"), Some("on"));
    uninstall(&home.0, "antigravity");
    assert_eq!(parsed(&file), serde_json::from_str::<Value>(own).unwrap());
}

#[test]
fn receives_the_notices_of_kimi_and_leaves_its_settings_as_they_were() {
    let home = Home::new("kimi");
    let own = "# mis ajustes\nmodel = 'k' # el mío\n";
    let file = own_file(&home.0, ".kimi-code/config.toml", own);
    let steps = "message,tool,permission,answer,question,end,failure,interrupt,subagent";

    let run = run(&home.0, "kimi", "kimi", &[], &["--session", "before"], steps);

    assert_eq!(
        field(&run, "name"),
        [
            "UserPromptSubmit",
            "PreToolUse",
            "PostToolUse",
            "PermissionRequest",
            "PermissionResult",
            "PreToolUse",
            "Stop",
            "StopFailure",
            "Interrupt",
            "PreToolUse"
        ]
    );
    assert!(run.events[..9].iter().all(|event| event["subagent"] == false));
    assert_eq!(run.events[9]["subagent"], json!(true));
    assert!(field(&run, "sessionId").iter().all(|id| *id == "before"));
    uninstall(&home.0, "kimi");
    assert_eq!(fs::read_to_string(&file).unwrap(), own);
}

#[test]
fn receives_the_notices_of_muse_through_the_variables_it_lets_through() {
    let home = Home::new("muse");
    let own = r#"{"model":"m","schema_version":1}"#;
    let file = own_file(&home.0, ".config/muse/settings.json", own);
    let steps = "message,tool,permission,question,answer,end,failure,clear,subagent";

    let run = run(&home.0, "muse", "muse", &[], &["resume", "before"], steps);

    assert_eq!(
        field(&run, "name"),
        [
            "UserPromptSubmit",
            "PreToolUse",
            "PostToolUse",
            "PermissionRequest",
            "Notification",
            "Notification",
            "PostToolBatch",
            "Stop",
            "StopFailure",
            "SessionEnd",
            "PreToolUse"
        ]
    );
    assert!(field(&run, "sessionId")[..10].iter().all(|id| *id == "before"));
    assert_eq!(run.events[5]["kind"], "question_prompt");
    assert_eq!(run.events[10]["subagent"], json!(true));
    uninstall(&home.0, "muse");
    assert_eq!(parsed(&file), serde_json::from_str::<Value>(own).unwrap());
}

#[test]
fn receives_the_notices_of_zcode_and_keeps_those_of_the_person() {
    let home = Home::new("zcode");
    let own = r#"{"hooks":{"enabled":true,"events":{"Stop":[{"hooks":[{"command":"true","type":"command"}]}]}},"model":"m"}"#;
    let file = own_file(&home.0, ".zcode/cli/config.json", own);
    let steps = "message,tool,permission,question,end,interrupt";

    let run = run(&home.0, "zcode", "zcode", &[], &["--resume", "before"], steps);

    assert_eq!(
        field(&run, "name"),
        [
            "UserPromptSubmit",
            "PreToolUse",
            "PostToolUse",
            "PermissionRequest",
            "PreToolUse",
            "Stop",
            "PostToolUseFailure"
        ]
    );
    assert!(field(&run, "sessionId").iter().all(|id| *id == "before"));
    assert_eq!(run.events[4]["tool"], "AskUserQuestion");
    uninstall(&home.0, "zcode");
    assert_eq!(parsed(&file), serde_json::from_str::<Value>(own).unwrap());
}

#[test]
fn receives_the_notices_of_deepseek_harness_from_a_plugin_passed_on_opening() {
    let home = Home::new("dsh");
    let steps = "message,permission,question,answer,end,failure,interrupt,subagent";

    let run = run(&home.0, "dsh", "dsh", &[], &[".", "--resume", "before"], steps);

    assert_eq!(
        field(&run, "name"),
        [
            "UserPromptSubmit",
            "PermissionRequest",
            "PermissionRequest",
            "PostToolUse",
            "Stop",
            "StopFailure",
            "Interrupt"
        ]
    );
    assert!(field(&run, "sessionId").iter().all(|id| *id == "before"));
    assert_eq!(run.args[0], "--patch");
    assert!(!home.0.join(".dsh").exists());
}

#[test]
fn delivers_each_notice_to_its_own_launch_with_every_agent_at_once() {
    let home = Home::new("together");
    let hooks = Hooks::default();
    let session = home.0.join("pi.jsonl").display().to_string();
    let agents = [
        ("codex", "codex", vec!["resume", "codex-1"]),
        ("copilot", "copilot", vec!["--session-id=copilot-1"]),
        ("cursor", "cursor", vec!["--resume", "cursor-1"]),
        ("gemini", "gemini", vec!["--resume", "gemini-1"]),
        ("pi", "pi", vec!["--session", session.as_str()]),
        ("antigravity", "antigravity", vec!["--conversation", "antigravity-1"]),
        ("grok", "grok", vec!["--resume", "grok-1"]),
        ("qwen-code", "qwen", vec!["--resume", "qwen-1"]),
        ("kimi", "kimi", vec!["--session", "kimi-1"]),
        ("dsh", "dsh", vec!["--resume", "dsh-1"]),
        ("zcode", "zcode", vec!["--resume", "zcode-1"]),
        ("muse", "muse", vec!["resume", "muse-1"]),
        ("opencode2", "opencode2", vec!["--session", "opencode2-1"]),
    ];

    let started: Vec<Started> = agents
        .iter()
        .map(|(agent, simulated, resume)| {
            start(&hooks, &home.0, agent, simulated, &[], resume, "message,end")
        })
        .collect();

    for ((agent, _, resume), launched) in agents.iter().zip(started) {
        let run = finish(&hooks, agent, launched);
        let id = resume.last().unwrap().trim_start_matches("--session-id=");
        assert!(run.events.len() >= 2, "{agent}: {:?}", run.events);
        assert!(field(&run, "sessionId").iter().all(|event| *event == id), "{agent}: {:?}", run.events);
    }
    hooks.clean_up();
}

#[test]
fn passes_the_folder_that_the_person_has_moved() {
    for (agent, name, file) in [
        ("grok", "GROK_HOME", "hooks/nitu.json"),
        ("kimi", "KIMI_CODE_HOME", "config.toml"),
    ] {
        let home = Home::new(&format!("{agent}-moved"));
        let moved = home.0.join("moved").display().to_string();

        let run = run(&home.0, agent, agent, &[(name, &moved)], &[], "message");

        assert_eq!(run.events.len(), 1);
        assert_eq!(variable(&run, name), Some(moved.as_str()));
        assert!(Path::new(&moved).join(file).exists());
    }
}
