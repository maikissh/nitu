use std::collections::HashMap;
use std::fs;
use std::hash::{BuildHasher, RandomState};
use std::io::{self, BufRead, BufReader, Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use serde_json::{Value, json};
use tauri::ipc::Channel;

use crate::agents::claude_usage;
use crate::agents::codex_hooks;
use crate::system::failure::Failure;
use crate::agents::hook_messenger;

const EVENTS: [&str; 11] = [
    "UserPromptSubmit",
    "PreToolUse",
    "PostToolUse",
    "PostToolUseFailure",
    "PermissionRequest",
    "Elicitation",
    "ElicitationResult",
    "Stop",
    "StopFailure",
    "Interrupt",
    "SessionEnd",
];
pub const FOLDER: &str = "hooks";
const SHELL_FOLDER: &str = "shell";
const MAX_HEAD: u64 = 16 * 1024;
const MAX_BODY: usize = 64 * 1024 * 1024;
const TIMEOUT: Duration = Duration::from_secs(5);

#[derive(Clone, Default)]
pub struct Hooks {
    server: Arc<Mutex<Option<Server>>>,
    listeners: Listeners,
}

type Listeners = Arc<Mutex<HashMap<u32, Channel<HookEvent>>>>;

struct Server {
    port: u16,
    key: String,
    folder: PathBuf,
    launches: u32,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HookEvent {
    name: String,
    session_id: String,
    tool: Option<String>,
    reason: Option<String>,
    kind: Option<String>,
    status: Option<String>,
    interrupted: bool,
    fatal: bool,
    background: bool,
    subagent: bool,
}

const CONVERSATION_FIELDS: [&str; 6] = [
    "session_id",
    "sessionId",
    "sessionID",
    "conversation_id",
    "conversationId",
    "session_file",
];

pub fn remove_leftovers(data: &Path) {
    let _ = fs::remove_dir_all(data.join(FOLDER));
}

type Prepared = (PathBuf, Vec<(String, String)>, u32);

impl Hooks {
    pub fn prepare(
        &self,
        data: &Path,
        program: &Path,
        events: Channel<HookEvent>,
        own_status_line: Option<Value>,
    ) -> io::Result<Prepared> {
        let mut server = self.server.lock().unwrap();
        let server = self.started(&mut server, data)?;
        server.launches += 1;
        let launch = server.launches;
        let mut hooks = request_hooks(server, launch);
        let resumed = resumed_hook(program);
        hooks.insert(
            "SessionStart".into(),
            json!([{ "matcher": "resume", "hooks": [resumed] }]),
        );
        let env = messenger_variables(server, program, launch);
        let path = settings_path(&server.folder, launch);
        let mut settings = json!({ "hooks": hooks });
        if cfg!(unix) {
            let usage = claude_usage::file(&server.folder);
            settings["statusLine"] = claude_usage::status_line(&usage, own_status_line);
        }
        write_private(&path, &settings.to_string())?;
        self.listeners.lock().unwrap().insert(launch, events);
        Ok((path, env, launch))
    }

    pub fn prepare_typed(
        &self,
        data: &Path,
        events: Channel<HookEvent>,
    ) -> io::Result<(PathBuf, PathBuf, u32)> {
        let mut server = self.server.lock().unwrap();
        let server = self.started(&mut server, data)?;
        server.launches += 1;
        let launch = server.launches;
        let settings = json!({ "hooks": request_hooks(server, launch) });
        let path = settings_path(&server.folder, launch);
        write_private(&path, &settings.to_string())?;
        self.listeners.lock().unwrap().insert(launch, events);
        Ok((path, server.folder.join(SHELL_FOLDER), launch))
    }

    pub fn listen(
        &self,
        data: &Path,
        program: &Path,
        events: Channel<HookEvent>,
    ) -> io::Result<(Vec<(String, String)>, u32)> {
        let mut server = self.server.lock().unwrap();
        let server = self.started(&mut server, data)?;
        server.launches += 1;
        let launch = server.launches;
        let env = messenger_variables(server, program, launch);
        self.listeners.lock().unwrap().insert(launch, events);
        Ok((env, launch))
    }

    pub fn endpoint(&self, launch: u32) -> io::Result<(String, String)> {
        let server = self.server.lock().unwrap();
        let server = server.as_ref().ok_or_else(closed)?;
        let url = format!("http://127.0.0.1:{}/hook/{launch}", server.port);
        Ok((url, format!("Bearer {}", server.key)))
    }

    pub fn file(&self, launch: u32, name: &str, text: &str) -> io::Result<PathBuf> {
        let server = self.server.lock().unwrap();
        let server = server.as_ref().ok_or_else(closed)?;
        let path = launch_folder(&server.folder, launch).join(name);
        create_private_folder(path.parent().unwrap_or(&server.folder))?;
        write_private(&path, text)?;
        Ok(path)
    }

    fn started<'a>(
        &self,
        server: &'a mut Option<Server>,
        data: &Path,
    ) -> io::Result<&'a mut Server> {
        Ok(match server {
            Some(server) => server,
            None => server.insert(Server::start(data, self.listeners.clone())?),
        })
    }

    pub fn forget(&self, launch: u32) {
        self.listeners.lock().unwrap().remove(&launch);
        if let Some(server) = self.server.lock().unwrap().as_ref() {
            let _ = fs::remove_file(settings_path(&server.folder, launch));
            let _ = fs::remove_dir_all(launch_folder(&server.folder, launch));
        }
    }

    pub fn mute(&self) {
        self.listeners.lock().unwrap().clear();
    }

    pub fn clean_up(&self) {
        if let Some(server) = self.server.lock().unwrap().take() {
            let _ = fs::remove_dir_all(server.folder);
        }
    }
}

fn request_hooks(server: &Server, launch: u32) -> serde_json::Map<String, Value> {
    let hook = json!({
        "type": "http",
        "url": format!("http://127.0.0.1:{}/hook/{launch}", server.port),
        "headers": { "Authorization": format!("Bearer {}", server.key) },
        "timeout": 5,
    });
    EVENTS
        .iter()
        .map(|event| ((*event).into(), json!([{ "hooks": [hook] }])))
        .collect()
}

fn resumed_hook(program: &Path) -> Value {
    if cfg!(windows) {
        let program = program.display().to_string();
        json!({ "type": "command", "command": program, "args": [hook_messenger::ARGUMENT], "timeout": 5 })
    } else {
        json!({ "type": "command", "command": codex_hooks::COMMAND, "timeout": 5 })
    }
}

fn messenger_variables(server: &Server, program: &Path, launch: u32) -> Vec<(String, String)> {
    let address = format!("127.0.0.1:{}/hook/{launch}", server.port);
    vec![
        (hook_messenger::PROGRAM.into(), program.display().to_string()),
        (hook_messenger::ADDRESS.into(), address),
        (hook_messenger::AUTH.into(), server.key.clone()),
    ]
}

impl Server {
    fn start(data: &Path, listeners: Listeners) -> io::Result<Self> {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))?;
        let port = listener.local_addr()?.port();
        let key = format!("{:016x}{:016x}", random(), random());
        let folder = data.join(FOLDER);
        create_private_folder(&folder)?;

        let expected = key.clone();
        thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let (listeners, key) = (listeners.clone(), expected.clone());
                thread::spawn(move || {
                    let _ = serve(stream, &key, |launch, event| {
                        if let Some(events) = listeners.lock().unwrap().get(&launch) {
                            let _ = events.send(event);
                        }
                    });
                });
            }
        });
        Ok(Self {
            port,
            key,
            folder,
            launches: 0,
        })
    }
}

fn settings_path(folder: &Path, launch: u32) -> PathBuf {
    folder.join(format!("claude-{launch}.json"))
}

fn launch_folder(folder: &Path, launch: u32) -> PathBuf {
    folder.join(format!("launch-{launch}"))
}

fn closed() -> io::Error {
    io::Error::new(io::ErrorKind::NotConnected, Failure::AlertServerClosed)
}

fn random() -> u64 {
    RandomState::new().hash_one(0)
}

fn create_private_folder(folder: &Path) -> io::Result<()> {
    let mut builder = fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(folder)
}

fn write_private(path: &Path, text: &str) -> io::Result<()> {
    let mut options = fs::OpenOptions::new();
    options.write(true).create(true).truncate(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    options.open(path)?.write_all(text.as_bytes())
}

fn serve(stream: TcpStream, key: &str, notify: impl FnOnce(u32, HookEvent)) -> io::Result<()> {
    stream.set_read_timeout(Some(TIMEOUT))?;
    stream.set_write_timeout(Some(TIMEOUT))?;
    let mut reader = BufReader::new(&stream);

    let mut launch = None;
    let mut authorized = false;
    let mut length = 0;
    let mut head = (&mut reader).take(MAX_HEAD);
    let mut line = String::new();
    loop {
        line.clear();
        if head.read_line(&mut line)? == 0 {
            return Ok(());
        }
        let header = line.trim_end();
        if header.is_empty() {
            break;
        }
        if let Some(rest) = header.strip_prefix("POST /hook/") {
            launch = rest.split(' ').next().and_then(|number| number.parse().ok());
        } else if let Some((name, value)) = header.split_once(':') {
            let value = value.trim();
            if name.eq_ignore_ascii_case("authorization") {
                authorized = value.strip_prefix("Bearer ") == Some(key);
            } else if name.eq_ignore_ascii_case("content-length") {
                length = value.parse().unwrap_or(usize::MAX);
            }
        }
    }

    let Some(launch) = launch.filter(|_| authorized) else {
        return respond(&stream, "401 Unauthorized");
    };
    if length > MAX_BODY {
        return respond(&stream, "413 Content Too Large");
    }
    let mut body = vec![0; length];
    reader.read_exact(&mut body)?;
    if let Ok(input) = serde_json::from_slice::<Value>(&body)
        && !closes_the_session(&input)
    {
        notify(launch, event_from(&input));
    }
    respond(&stream, "200 OK")
}

fn closes_the_session(input: &Value) -> bool {
    input["hook_event_name"] == "Stop"
        && (input["reason"] == "channel_closed" || input["reason"] == "shutdown")
}

fn event_from(input: &Value) -> HookEvent {
    let text = |field: &str| input[field].as_str().map(String::from);
    let first = |fields: &[&str]| fields.iter().find_map(|field| text(field));
    HookEvent {
        name: first(&["hook_event_name", "hookEventName"]).unwrap_or_default(),
        session_id: first(&CONVERSATION_FIELDS).unwrap_or_default(),
        tool: first(&["tool_name", "toolName"])
            .or_else(|| input["toolCall"]["name"].as_str().map(String::from)),
        reason: first(&["reason", "terminationReason"]).or_else(|| session_source(input)),
        kind: first(&["notification_type", "notificationType"]),
        status: text("status"),
        interrupted: input["is_interrupt"].as_bool().unwrap_or(false),
        fatal: input["recoverable"] == false,
        background: has_running_subagent(input),
        subagent: is_from_subagent(input),
    }
}

fn session_source(input: &Value) -> Option<String> {
    let started = input["hook_event_name"] == "SessionStart";
    input["source"].as_str().filter(|_| started).map(String::from)
}

fn is_from_subagent(input: &Value) -> bool {
    let filled = |field: &str| input[field].as_str().filter(|value| !value.is_empty());
    let root = filled("rootConversationId");
    filled("agent_id").is_some_and(|id| id != "main")
        || filled("subagentType").is_some()
        || (root.is_some() && root != filled("conversationId"))
        || filled("turn_id").is_some_and(|turn| Some(turn) == filled("session_id"))
}

fn has_running_subagent(input: &Value) -> bool {
    ["background_tasks", "backgroundTasks"].iter().any(|field| {
        input[*field].as_array().is_some_and(|tasks| {
            tasks
                .iter()
                .any(|task| task["type"] == "subagent" && task["status"] == "running")
        })
    })
}

fn respond(mut stream: &TcpStream, status: &str) -> io::Result<()> {
    write!(stream, "HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
}

#[cfg(test)]
mod tests {
    use std::sync::mpsc::{Receiver, channel};

    use tauri::ipc::InvokeResponseBody;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn listener() -> (Channel<HookEvent>, Receiver<String>) {
        let (sender, received) = channel();
        let events = Channel::new(move |body| {
            if let InvokeResponseBody::Json(json) = body {
                let _ = sender.send(json);
            }
            Ok(())
        });
        (events, received)
    }

    fn settings(path: &Path) -> (String, String) {
        let file: Value = serde_json::from_str(&fs::read_to_string(path).unwrap()).unwrap();
        let hook = &file["hooks"]["Stop"][0]["hooks"][0];
        let url = hook["url"].as_str().unwrap().trim_start_matches("http://");
        let authorization = hook["headers"]["Authorization"].as_str().unwrap();
        (url.into(), authorization.into())
    }

    fn post(url: &str, headers: &str, body: &str) -> String {
        let (address, path) = url.split_once('/').unwrap();
        let mut stream = TcpStream::connect(address).unwrap();
        write!(stream, "POST /{path} HTTP/1.1\r\n{headers}\r\n{body}").unwrap();
        let mut status = String::new();
        BufReader::new(stream).read_line(&mut status).unwrap();
        status.trim_end().trim_start_matches("HTTP/1.1 ").into()
    }

    fn headers(authorization: &str, body: &str) -> String {
        format!("Authorization: {authorization}\r\nContent-Length: {}\r\n", body.len())
    }

    #[test]
    fn passes_a_hook_to_the_launch_it_belongs_to_only_with_the_key() {
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (events, received) = listener();
        let (path, ..) = hooks.prepare(&dir.0, &dir.0, events, None).unwrap();
        let (url, authorization) = settings(&path);
        let body = r#"{"hook_event_name":"Stop","session_id":"s1"}"#;

        for wrong in ["Bearer 0000", "Bearer ", "Basic x"] {
            assert_eq!(post(&url, &headers(wrong, body), body), "401 Unauthorized");
        }
        let without = format!("Content-Length: {}\r\n", body.len());
        assert_eq!(post(&url, &without, body), "401 Unauthorized");
        assert!(received.try_recv().is_err());

        assert_eq!(post(&url, &headers(&authorization, body), body), "200 OK");
        let event: Value = serde_json::from_str(&received.try_recv().unwrap()).unwrap();
        assert_eq!(event["name"], "Stop");
        assert_eq!(event["sessionId"], "s1");
        hooks.clean_up();
    }

    #[test]
    fn a_typed_claude_only_gets_the_alerts_and_keeps_its_status_line() {
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (events, received) = listener();
        let (path, ..) = hooks.prepare_typed(&dir.0, events).unwrap();
        let file: Value = serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap();
        let (url, authorization) = settings(&path);
        let body = r#"{"hook_event_name":"UserPromptSubmit","session_id":"s1"}"#;

        assert_eq!(post(&url, &headers(&authorization, body), body), "200 OK");

        assert!(received.try_recv().unwrap().contains("UserPromptSubmit"));
        assert!(file.get("statusLine").is_none() && file["hooks"].get("SessionStart").is_none());
        hooks.clean_up();
    }

    #[test]
    fn calls_the_messenger_on_resume_without_depending_on_a_shell() {
        let hook = resumed_hook(Path::new(r"C:\my apps\nitu.exe"));

        if cfg!(windows) {
            assert_eq!(hook["command"], r"C:\my apps\nitu.exe");
            assert_eq!(hook["args"], json!(["--nitu-hook"]));
        } else {
            assert_eq!(hook["command"], codex_hooks::COMMAND);
        }
    }

    #[test]
    fn ignores_the_hooks_of_a_launch_that_has_ended() {
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (old_events, old) = listener();
        let (new_events, new) = listener();
        let (old_path, _, old_number) = hooks.prepare(&dir.0, &dir.0, old_events, None).unwrap();
        let (old_url, authorization) = settings(&old_path);
        let (new_path, ..) = hooks.prepare(&dir.0, &dir.0, new_events, None).unwrap();

        hooks.forget(old_number);

        assert!(!old_path.exists());
        assert_eq!(post(&old_url, &headers(&authorization, "{}"), "{}"), "200 OK");
        assert!(old.try_recv().is_err());
        assert!(new.try_recv().is_err());
        hooks.clean_up();
        assert!(!new_path.exists());
    }

    #[test]
    fn tells_where_a_session_started_from_and_asks_claude_for_it() {
        let started = json!({ "hook_event_name": "SessionStart", "source": "resume" });
        let other = json!({ "hook_event_name": "Stop", "source": "resume" });
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (path, env, _) = hooks.prepare(&dir.0, &dir.0, listener().0, None).unwrap();
        let file: Value = serde_json::from_str(&fs::read_to_string(path).unwrap()).unwrap();

        assert_eq!(event_from(&started).reason.as_deref(), Some("resume"));
        assert_eq!(event_from(&other).reason, None);
        assert_eq!(file["hooks"]["SessionStart"][0]["matcher"], "resume");
        assert_eq!(file["hooks"]["SessionStart"][0]["hooks"][0]["type"], "command");
        assert!(env.iter().any(|(name, _)| name == hook_messenger::ADDRESS));
        hooks.clean_up();
    }

    #[test]
    fn rejects_a_body_that_is_too_large() {
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (path, ..) = hooks.prepare(&dir.0, &dir.0, listener().0, None).unwrap();
        let (url, authorization) = settings(&path);
        let large = format!(
            "Authorization: {authorization}\r\nContent-Length: {}\r\n",
            MAX_BODY + 1
        );

        assert_eq!(post(&url, &large, ""), "413 Content Too Large");
        hooks.clean_up();
    }

    #[cfg(unix)]
    #[test]
    fn keeps_the_key_readable_only_by_its_owner() {
        use std::os::unix::fs::PermissionsExt;
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (path, ..) = hooks.prepare(&dir.0, &dir.0, listener().0, None).unwrap();
        let mode = |path: &Path| path.metadata().unwrap().permissions().mode() & 0o777;

        assert_eq!(mode(&path), 0o600);
        assert_eq!(mode(path.parent().unwrap()), 0o700);
        hooks.clean_up();
    }

    #[test]
    fn keeps_the_files_of_a_launch_until_it_ends() {
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (_, launch) = hooks.listen(&dir.0, &dir.0, listener().0).unwrap();
        let path = hooks.file(launch, "plugin/hooks.json", "{}").unwrap();

        assert_eq!(fs::read_to_string(&path).unwrap(), "{}");
        hooks.forget(launch);
        assert!(!path.exists());
        hooks.clean_up();
        assert!(hooks.file(launch, "a", "").is_err());
    }

    #[test]
    fn keeps_of_a_notice_only_what_the_state_needs() {
        let input = json!({
            "hook_event_name": "PreToolUse",
            "conversationId": "c1",
            "agent_id": "sub",
            "prompt": "secreto",
            "tool_input": { "command": "secreto" },
        });
        let event = serde_json::to_string(&event_from(&input)).unwrap();

        assert!(!event.contains("secreto"));
        assert!(event.contains(r#""sessionId":"c1""#));
        assert!(event.contains(r#""subagent":true"#));
    }

    #[test]
    fn reads_the_names_each_agent_gives_its_fields() {
        let antigravity = event_from(&json!({
            "hookEventName": "PreToolUse",
            "conversationId": "c1",
            "rootConversationId": "c1",
            "toolCall": { "name": "ask_question" },
            "terminationReason": "ERROR",
        }));
        assert_eq!(antigravity.name, "PreToolUse");
        assert_eq!(antigravity.tool.as_deref(), Some("ask_question"));
        assert_eq!(antigravity.reason.as_deref(), Some("ERROR"));
        assert!(!antigravity.subagent);

        let grok = event_from(&json!({
            "hook_event_name": "Notification",
            "hookEventName": "notification",
            "sessionId": "s1",
            "toolName": "ask_user_question",
            "notificationType": "permission_prompt",
        }));
        assert_eq!(grok.name, "Notification");
        assert_eq!(grok.kind.as_deref(), Some("permission_prompt"));
        assert_eq!(grok.tool.as_deref(), Some("ask_user_question"));

        for (input, subagent) in [
            (json!({ "agent_id": "main" }), false),
            (json!({ "agent_id": "a1" }), true),
            (json!({ "subagentType": "explore" }), true),
            (json!({ "session_id": "s1", "turn_id": "s1" }), true),
            (json!({ "session_id": "s1", "turn_id": "t1" }), false),
            (json!({ "conversationId": "c2", "rootConversationId": "c1" }), true),
        ] {
            assert_eq!(event_from(&input).subagent, subagent, "{input}");
        }
    }

    #[test]
    fn leaves_out_the_end_of_turn_of_a_session_that_closes() {
        for reason in ["channel_closed", "shutdown"] {
            assert!(closes_the_session(&json!({ "hook_event_name": "Stop", "reason": reason })));
        }
        assert!(!closes_the_session(&json!({ "hook_event_name": "Stop" })));
        assert!(!closes_the_session(&json!({ "hook_event_name": "SessionEnd", "reason": "shutdown" })));
    }

    #[test]
    fn has_running_subagent_only_while_one_runs() {
        let running = |tasks: Value| has_running_subagent(&json!({ "background_tasks": tasks }));

        assert!(running(json!([{ "type": "subagent", "status": "running" }])));
        assert!(!running(json!([{ "type": "subagent", "status": "completed" }])));
        assert!(!running(json!([{ "type": "shell", "status": "running" }])));
        assert!(!running(json!([])));
        assert!(!has_running_subagent(&json!({})));
    }
}
