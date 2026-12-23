//! Comandos de las terminales que llama la interfaz.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::ipc::{Channel, InvokeResponseBody};
use tauri::{AppHandle, Manager, State};

use crate::pty::{Launch, Output, Terminals};

#[derive(Deserialize)]
pub struct SpawnOptions {
    program: Option<String>,
    #[serde(default)]
    args: Vec<String>,
    /// Vacía: la carpeta personal.
    cwd: String,
    cols: u16,
    rows: u16,
}

#[derive(Serialize)]
pub struct Spawned {
    id: u32,
    /// La carpeta en la que se ha abierto.
    cwd: String,
}

/// Por `output` llegan bloques binarios y, al final, `{ "exitCode": n }`.
#[tauri::command]
pub fn pty_spawn(
    app: AppHandle,
    terminals: State<'_, Terminals>,
    options: SpawnOptions,
    output: Channel<InvokeResponseBody>,
) -> Result<Spawned, String> {
    let cwd = if options.cwd.trim().is_empty() {
        app.path().home_dir().map_err(|error| error.to_string())?
    } else {
        PathBuf::from(&options.cwd)
    };
    let shown = cwd.display().to_string();
    let launch = Launch {
        program: options.program,
        args: options.args,
        cwd,
        cols: options.cols,
        rows: options.rows,
    };
    let id = terminals.spawn(launch, move |message| {
        let body = match message {
            Output::Data(bytes) => InvokeResponseBody::Raw(bytes),
            Output::Exit(code) => InvokeResponseBody::Json(format!("{{\"exitCode\":{code}}}")),
        };
        // Falla solo si la ventana ya no existe.
        let _ = output.send(body);
    })?;
    Ok(Spawned { id, cwd: shown })
}

#[tauri::command]
pub fn pty_write(terminals: State<'_, Terminals>, id: u32, data: Vec<u8>) {
    terminals.write(id, data);
}

#[tauri::command]
pub fn pty_resize(terminals: State<'_, Terminals>, id: u32, cols: u16, rows: u16) {
    terminals.resize(id, cols, rows);
}

#[tauri::command]
pub fn pty_ack(terminals: State<'_, Terminals>, id: u32, bytes: usize) {
    terminals.ack(id, bytes);
}

/// No responde hasta que los procesos de la terminal han terminado.
#[tauri::command]
pub async fn pty_close(terminals: State<'_, Terminals>, id: u32) -> Result<(), String> {
    let terminals = terminals.inner().clone();
    tauri::async_runtime::spawn_blocking(move || terminals.close(id))
        .await
        .map_err(|error| error.to_string())?
}
