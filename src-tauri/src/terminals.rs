use serde_json::Value;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::ipc::{Channel, InvokeBody, InvokeResponseBody, Request};
use tauri::{AppHandle, Manager, State};

use crate::claude_hooks::{HookEvent, Hooks};
use crate::claude_usage;
use crate::programs;
use crate::pty::{self, Launch, Output, Terminals};

#[derive(Serialize)]
pub struct TerminalState {
    busy: Option<bool>,
    program: Option<String>,
    folder: Option<String>,
}

#[tauri::command(async)]
pub fn open_terminal(
    terminals: State<'_, Terminals>,
    cwd: String,
    cols: u16,
    rows: u16,
    output: Channel<InvokeResponseBody>,
) -> Result<u32, String> {
    let launch = Launch {
        program: None,
        args: Vec::new(),
        cwd: PathBuf::from(cwd),
        env: Vec::new(),
        cols,
        rows,
    };
    terminals.spawn(launch, move |message| send(&output, message))
}

#[tauri::command(async)]
#[allow(clippy::too_many_arguments)]
pub fn open_agent_terminal(
    app: AppHandle,
    terminals: State<'_, Terminals>,
    hooks: State<'_, Hooks>,
    program: String,
    mut args: Vec<String>,
    claude_hooks: bool,
    cwd: String,
    cols: u16,
    rows: u16,
    output: Channel<InvokeResponseBody>,
    events: Channel<HookEvent>,
) -> Result<u32, String> {
    let path = programs::user_path();
    let found = programs::find(&program, &path)
        .ok_or_else(|| format!("No se ha encontrado «{program}» en el PATH."))?;
    let launch_number = if claude_hooks {
        let data = app.path().app_data_dir().map_err(|error| error.to_string())?;
        let (settings, number) = hooks
            .prepare(&data, events, own_status_line(&app, &cwd))
            .map_err(|error| format!("No se pudieron preparar los hooks: {error}"))?;
        args.push("--settings".into());
        args.push(settings.display().to_string());
        Some(number)
    } else {
        None
    };
    let (program, args) = programs::command_line(&found, args);
    let launch = Launch {
        program: Some(program),
        args,
        cwd: PathBuf::from(cwd),
        env: vec![("PATH".into(), path)],
        cols,
        rows,
    };
    let server = hooks.inner().clone();
    let opened = terminals.spawn(launch, move |message| {
        if let (Output::Exit(_), Some(number)) = (&message, launch_number) {
            server.forget(number);
        }
        send(&output, message);
    });
    if let (Err(_), Some(number)) = (&opened, launch_number) {
        hooks.forget(number);
    }
    opened
}

fn own_status_line(app: &AppHandle, cwd: &str) -> Option<Value> {
    let home = app.path().home_dir().ok()?;
    claude_usage::own_status_line(&home, Path::new(cwd))
}

#[tauri::command(async)]
pub fn find_programs(programs: Vec<String>) -> Vec<String> {
    let path = programs::user_path();
    programs
        .into_iter()
        .filter(|program| programs::find(program, &path).is_some())
        .collect()
}

fn send(output: &Channel<InvokeResponseBody>, message: Output) {
    let body = match message {
        Output::Data(bytes) => InvokeResponseBody::Raw(bytes),
        Output::Exit(code) => InvokeResponseBody::Json(format!("{{\"exitCode\":{code}}}")),
    };
    let _ = output.send(body);
}

#[tauri::command]
pub fn write_terminal(
    terminals: State<'_, Terminals>,
    request: Request<'_>,
) -> Result<(), String> {
    let id = request
        .headers()
        .get("terminal-id")
        .and_then(|value| value.to_str().ok()?.parse().ok())
        .ok_or("No se sabe en qué terminal escribir")?;
    let data = match request.body() {
        InvokeBody::Raw(bytes) => bytes.clone(),
        InvokeBody::Json(value) => serde_json::from_value(value.clone())
            .map_err(|error| format!("No se ha podido escribir en la terminal: {error}"))?,
    };
    terminals.write(id, data)
}

#[tauri::command]
pub fn resize_terminal(terminals: State<'_, Terminals>, id: u32, cols: u16, rows: u16) {
    terminals.resize(id, cols, rows);
}

#[tauri::command]
pub fn acknowledge_terminal(terminals: State<'_, Terminals>, id: u32, bytes: usize) {
    terminals.ack(id, bytes);
}

#[tauri::command(async)]
pub fn read_terminal_state(terminals: State<'_, Terminals>, id: u32) -> TerminalState {
    let state = terminals.state(id);
    TerminalState {
        busy: state.busy,
        program: state.program,
        folder: state
            .folder
            .and_then(|folder| folder.into_os_string().into_string().ok()),
    }
}

#[tauri::command]
pub async fn close_terminal(terminals: State<'_, Terminals>, id: u32) -> Result<(), String> {
    let terminals = terminals.inner().clone();
    tauri::async_runtime::spawn_blocking(move || terminals.close(id))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
pub fn shell_name() -> String {
    let shell = pty::user_shell();
    PathBuf::from(&shell)
        .file_stem()
        .and_then(|name| name.to_str())
        .map_or(shell.clone(), str::to_owned)
}
