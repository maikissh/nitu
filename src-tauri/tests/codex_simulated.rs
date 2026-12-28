use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc::{Receiver, channel};

use nitu_lib::agent_hooks::Hooks;
use nitu_lib::codex_hooks;
use serde_json::{Value, json};
use tauri::ipc::{Channel, InvokeResponseBody};

struct Codex {
    child: Child,
    log: PathBuf,
    received: Receiver<String>,
}

fn open(hooks: &Hooks, home: &Path, name: &str, extra: &[&str], steps: &str) -> Codex {
    let (sender, received) = channel();
    let events = Channel::new(move |body| {
        if let InvokeResponseBody::Json(json) = body {
            let _ = sender.send(json);
        }
        Ok(())
    });
    let program = Path::new(env!("CARGO_BIN_EXE_nitu-dev"));
    let (variables, _) = hooks.listen(&home.join("data"), program, events).unwrap();
    let log = home.join(format!("{name}.log"));
    let child = Command::new("node")
        .arg(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/agents/simulator.mjs"))
        .args(codex_hooks::args())
        .args(extra)
        .envs(variables)
        .env("NITU_SIMULATOR_STEPS", steps)
        .env("NITU_SIMULATOR_LOG", &log)
        .env("HOME", home)
        .env("SHELL", "/bin/sh")
        .env_remove("DISPLAY")
        .env_remove("WAYLAND_DISPLAY")
        .stdin(Stdio::null())
        .spawn()
        .expect("hace falta Node para el simulador");
    Codex { child, log, received }
}

fn events(codex: &mut Codex) -> Vec<Value> {
    assert!(codex.child.wait().unwrap().success());
    codex
        .received
        .try_iter()
        .map(|event| serde_json::from_str(&event).unwrap())
        .collect()
}

fn field<'a>(events: &'a [Value], name: &str) -> Vec<&'a Value> {
    events.iter().map(|event| &event[name]).collect()
}

#[test]
fn receives_the_notices_of_two_codex_without_mixing_them() {
    let home = std::env::temp_dir().join(format!("nitu-codex-{}", std::process::id()));
    fs::create_dir_all(&home).unwrap();
    let hooks = Hooks::default();

    let mut first = open(&hooks, &home, "first", &[], "message,tool,permission,end,failure,interrupt");
    let mut second = open(&hooks, &home, "second", &["resume", "before"], "message,subagent");
    let (first_events, second_events) = (events(&mut first), events(&mut second));

    assert_eq!(
        field(&first_events, "name"),
        [
            "UserPromptSubmit",
            "PreToolUse",
            "PostToolUse",
            "PermissionRequest",
            "Stop",
            "Interrupt"
        ]
    );
    let conversation = &first_events[0]["sessionId"];
    assert!(field(&first_events, "sessionId").iter().all(|id| *id == conversation));
    assert_eq!(field(&second_events, "sessionId"), ["before", "before"]);
    assert_eq!(field(&second_events, "subagent"), [&json!(false), &json!(true)]);
    let log: Value = serde_json::from_str(&fs::read_to_string(&second.log).unwrap()).unwrap();
    let args = log["args"].as_array().unwrap();
    assert_eq!(args[args.len() - 2..], [json!("resume"), json!("before")]);
    assert!(!home.join(".codex").exists());

    hooks.clean_up();
    let _ = fs::remove_dir_all(home);
}
