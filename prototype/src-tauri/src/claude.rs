//! Claude Code: dónde está, con qué se abre y los hooks HTTP que avisan de su estado.
//!
//! Los hooks van en un fichero temporal que se pasa con `--settings`: los ajustes del usuario no
//! se tocan. El servidor solo escucha en `127.0.0.1` y responde vacío: nunca aprueba ni deniega.

use std::hash::{BuildHasher, RandomState};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use serde_json::{Value, json};
use tauri::{AppHandle, Emitter, State};

/// Los eventos que se piden. `SessionStart` no admite hooks `http`.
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

const MAX_HEAD: u64 = 16 * 1024;
/// `PostToolUse` lleva la salida de la herramienta, que puede ser grande.
const MAX_BODY: usize = 64 * 1024 * 1024;

/// El servidor de hooks y sus ficheros. Se crea con el primer Claude que se abre.
#[derive(Default)]
pub struct Hooks(Mutex<Option<Server>>);

struct Server {
    port: u16,
    key: Arc<String>,
    dir: PathBuf,
    launches: u32,
}

/// Con qué abrir Claude en una terminal.
#[derive(Serialize)]
pub struct Launch {
    program: String,
    args: Vec<String>,
    /// Distingue los eventos de cada Claude abierto.
    launch: u32,
}

/// Lo que se cuenta a la interfaz de cada hook.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct HookEvent {
    launch: u32,
    name: String,
    session_id: String,
    tool: Option<String>,
    /// Dónde guarda Claude el historial de la sesión.
    transcript: Option<String>,
    /// Por qué acaba la sesión, en `SessionEnd`.
    reason: Option<String>,
    /// El fallo de la herramienta se debe a una interrupción.
    interrupted: bool,
}

/// `args` son los de Claude, sin `--settings`: aquí se añade.
#[tauri::command]
pub fn claude_launch(
    app: AppHandle,
    hooks: State<'_, Hooks>,
    mut args: Vec<String>,
) -> Result<Launch, String> {
    let claude = find().ok_or(
        "No se ha encontrado «claude» en el PATH. Instala Claude Code y vuelve a abrir la app.",
    )?;
    let (settings, launch) = hooks
        .settings(&app)
        .map_err(|error| format!("No se pudieron preparar los hooks: {error}"))?;
    args.push("--settings".into());
    args.push(settings.display().to_string());
    let (program, args) = command_line(&claude, args);
    Ok(Launch { program, args, launch })
}

/// La ruta de `claude` según el `PATH`. En Windows, `.exe` o `.cmd`.
pub fn find() -> Option<PathBuf> {
    let names: &[&str] = if cfg!(windows) {
        &["claude.exe", "claude.cmd"]
    } else {
        &["claude"]
    };
    std::env::split_paths(&std::env::var_os("PATH")?)
        .filter(|dir| dir.is_absolute())
        .flat_map(|dir| names.iter().map(move |name| dir.join(name)))
        .find(|path| is_executable(path))
}

#[cfg(unix)]
fn is_executable(path: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;
    path.metadata()
        .is_ok_and(|meta| meta.is_file() && meta.permissions().mode() & 0o111 != 0)
}

#[cfg(not(unix))]
fn is_executable(path: &Path) -> bool {
    path.is_file()
}

/// Un `.cmd` no es un ejecutable: lo abre `cmd.exe`. Con `call` delante, `cmd` respeta las
/// comillas que se ponen a las rutas con espacios; sin él quita la primera y la última.
fn command_line(claude: &Path, args: Vec<String>) -> (String, Vec<String>) {
    let path = claude.display().to_string();
    let script = claude
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case("cmd"));
    if !(cfg!(windows) && script) {
        return (path, args);
    }
    let shell = std::env::var("ComSpec").unwrap_or_else(|_| "cmd.exe".into());
    let mut all = vec!["/d".into(), "/c".into(), "call".into(), path];
    all.extend(args);
    (shell, all)
}

impl Hooks {
    /// Escribe los ajustes de un Claude nuevo y devuelve su ruta y su número.
    fn settings(&self, app: &AppHandle) -> std::io::Result<(PathBuf, u32)> {
        let mut server = self.0.lock().unwrap();
        if server.is_none() {
            *server = Some(Server::start(app.clone())?);
        }
        let server = server.as_mut().expect("recién creado");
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
        let path = server.dir.join(format!("settings-{launch}.json"));
        std::fs::write(&path, json!({ "hooks": hooks }).to_string())?;
        Ok((path, launch))
    }

    /// Borra los ficheros temporales, al cerrar la app.
    pub fn clean_up(&self) {
        if let Some(server) = self.0.lock().unwrap().take() {
            let _ = std::fs::remove_dir_all(server.dir);
        }
    }
}

impl Server {
    fn start(app: AppHandle) -> std::io::Result<Self> {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))?;
        let port = listener.local_addr()?.port();
        let key = Arc::new(format!("{:016x}{:016x}", random(), random()));
        let dir = std::env::temp_dir().join(format!("nitu-prototype-{:016x}", random()));
        create_private_dir(&dir)?;

        let expected = key.clone();
        thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let (app, key) = (app.clone(), expected.clone());
                thread::spawn(move || {
                    // Un fallo aquí solo pierde un aviso: Claude sigue igual.
                    let _ = serve(stream, &key, |event| {
                        let _ = app.emit("claude-hook", event);
                    });
                });
            }
        });
        Ok(Self { port, key, dir, launches: 0 })
    }
}

/// `RandomState` toma sus claves del generador del sistema.
fn random() -> u64 {
    RandomState::new().hash_one(0)
}

fn create_private_dir(dir: &Path) -> std::io::Result<()> {
    let mut builder = std::fs::DirBuilder::new();
    // La clave está en los ficheros de dentro: nadie más puede leerlos.
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(dir)
}

/// Atiende una petición: sin la clave no se lee el cuerpo ni se avisa de nada.
fn serve(stream: TcpStream, key: &str, notify: impl FnOnce(HookEvent)) -> std::io::Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(5)))?;
    stream.set_write_timeout(Some(Duration::from_secs(5)))?;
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
            launch = rest.split(' ').next().and_then(|n| n.parse().ok());
        } else if let Some((name, value)) = header.split_once(':') {
            let value = value.trim();
            if name.eq_ignore_ascii_case("authorization") {
                authorized = value.strip_prefix("Bearer ") == Some(key);
            } else if name.eq_ignore_ascii_case("content-length") {
                length = value.parse().unwrap_or(0);
            }
        }
    }

    let Some(launch) = launch.filter(|_| authorized && length <= MAX_BODY) else {
        return respond(&stream, "401 Unauthorized");
    };
    let mut body = vec![0; length];
    reader.read_exact(&mut body)?;
    if let Ok(input) = serde_json::from_slice::<Value>(&body) {
        let text = |field: &str| input[field].as_str().map(String::from);
        notify(HookEvent {
            launch,
            name: text("hook_event_name").unwrap_or_default(),
            session_id: text("session_id").unwrap_or_default(),
            tool: text("tool_name"),
            transcript: text("transcript_path"),
            reason: text("reason"),
            interrupted: input["is_interrupt"].as_bool().unwrap_or(false),
        });
    }
    respond(&stream, "200 OK")
}

fn respond(mut stream: &TcpStream, status: &str) -> std::io::Result<()> {
    write!(stream, "HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
}
