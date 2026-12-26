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

use crate::claude_usage;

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
    interrupted: bool,
    background: bool,
}

pub fn remove_leftovers(data: &Path) {
    let _ = fs::remove_dir_all(data.join(FOLDER));
}

impl Hooks {
    pub fn prepare(
        &self,
        data: &Path,
        events: Channel<HookEvent>,
        own_status_line: Option<Value>,
    ) -> io::Result<(PathBuf, u32)> {
        let mut server = self.server.lock().unwrap();
        let server = match server.as_mut() {
            Some(server) => server,
            None => server.insert(Server::start(data, self.listeners.clone())?),
        };
        server.launches += 1;
        let launch = server.launches;
        let hook = json!({
            "type": "http",
            "url": format!("http://127.0.0.1:{}/hook/{launch}", server.port),
            "headers": { "Authorization": format!("Bearer {}", server.key) },
            "timeout": 5,
        });
        let hooks: serde_json::Map<String, Value> = EVENTS
            .iter()
            .map(|event| ((*event).into(), json!([{ "hooks": [hook] }])))
            .collect();
        let path = settings_path(&server.folder, launch);
        let mut settings = json!({ "hooks": hooks });
        if cfg!(unix) {
            let usage = claude_usage::file(&server.folder);
            settings["statusLine"] = claude_usage::status_line(&usage, own_status_line);
        }
        write_private(&path, &settings.to_string())?;
        self.listeners.lock().unwrap().insert(launch, events);
        Ok((path, launch))
    }

    pub fn forget(&self, launch: u32) {
        self.listeners.lock().unwrap().remove(&launch);
        if let Some(server) = self.server.lock().unwrap().as_ref() {
            let _ = fs::remove_file(settings_path(&server.folder, launch));
        }
    }

    pub fn clean_up(&self) {
        if let Some(server) = self.server.lock().unwrap().take() {
            let _ = fs::remove_dir_all(server.folder);
        }
    }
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
    if let Ok(input) = serde_json::from_slice::<Value>(&body) {
        let text = |field: &str| input[field].as_str().map(String::from);
        notify(
            launch,
            HookEvent {
                name: text("hook_event_name").unwrap_or_default(),
                session_id: text("session_id").unwrap_or_default(),
                tool: text("tool_name"),
                reason: text("reason"),
                interrupted: input["is_interrupt"].as_bool().unwrap_or(false),
                background: has_running_subagent(&input),
            },
        );
    }
    respond(&stream, "200 OK")
}

fn has_running_subagent(input: &Value) -> bool {
    input["background_tasks"].as_array().is_some_and(|tasks| {
        tasks
            .iter()
            .any(|task| task["type"] == "subagent" && task["status"] == "running")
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
    use crate::temporary_dir::TemporaryDir;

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
        let (path, _) = hooks.prepare(&dir.0, events, None).unwrap();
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
    fn ignores_the_hooks_of_a_launch_that_has_ended() {
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (old_events, old) = listener();
        let (new_events, new) = listener();
        let (old_path, old_number) = hooks.prepare(&dir.0, old_events, None).unwrap();
        let (old_url, authorization) = settings(&old_path);
        let (new_path, _) = hooks.prepare(&dir.0, new_events, None).unwrap();

        hooks.forget(old_number);

        assert!(!old_path.exists());
        assert_eq!(post(&old_url, &headers(&authorization, "{}"), "{}"), "200 OK");
        assert!(old.try_recv().is_err());
        assert!(new.try_recv().is_err());
        hooks.clean_up();
        assert!(!new_path.exists());
    }

    #[test]
    fn rejects_a_body_that_is_too_large() {
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (path, _) = hooks.prepare(&dir.0, listener().0, None).unwrap();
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
        let (path, _) = hooks.prepare(&dir.0, listener().0, None).unwrap();
        let mode = |path: &Path| path.metadata().unwrap().permissions().mode() & 0o777;

        assert_eq!(mode(&path), 0o600);
        assert_eq!(mode(path.parent().unwrap()), 0o700);
        hooks.clean_up();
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
