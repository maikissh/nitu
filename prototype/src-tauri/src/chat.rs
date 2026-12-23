//! El chat: la misma conversación de Claude, sin terminal, con JSON por líneas (`claude -p`).
//!
//! Solo puede haber un proceso, y cerrarlo no vuelve hasta que ha salido: dos procesos sobre la
//! misma sesión escriben en el mismo historial y pierden mensajes.

use std::io::{BufRead, BufReader, Read, Write};
use std::path::PathBuf;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{RecvTimeoutError, channel};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::json;
use tauri::State;
use tauri::ipc::Channel;

use crate::claude;

/// Lo que se le da para salir tras cerrar su entrada antes de matarlo.
const CLOSE_GRACE: Duration = Duration::from_secs(10);
/// Al cerrar la app no se espera tanto.
pub const EXIT_GRACE: Duration = Duration::from_secs(2);
const POLL: Duration = Duration::from_millis(20);
/// Lo que se guarda de la salida de errores, para contar por qué ha fallado.
const MAX_ERRORS: usize = 4 * 1024;

/// El proceso del chat, si lo hay. Los clones comparten el mismo.
#[derive(Clone, Default)]
pub struct Chat(Arc<Mutex<Option<Running>>>);

struct Running {
    stdin: Option<ChildStdin>,
    child: Arc<Mutex<Child>>,
}

/// Lo que llega del proceso. `Exit` es siempre lo último.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum ChatEvent {
    /// Una línea de su salida: un mensaje en JSON.
    Line { line: String },
    Exit { code: Option<i32>, errors: String },
}

impl Running {
    /// Cierra la entrada, que es como se le pide salir, y no vuelve hasta que ha salido.
    fn stop(mut self, grace: Duration) -> std::io::Result<()> {
        drop(self.stdin.take());
        let deadline = Instant::now() + grace;
        while Instant::now() < deadline {
            if self.child.lock().unwrap().try_wait()?.is_some() {
                return Ok(());
            }
            thread::sleep(POLL);
        }
        let mut child = self.child.lock().unwrap();
        child.kill()?;
        child.wait().map(drop)
    }
}

impl Chat {
    pub fn stop(&self, grace: Duration) -> Result<(), String> {
        // El candado se mantiene mientras sale: nadie abre otro entretanto.
        let mut slot = self.0.lock().unwrap();
        match slot.take() {
            Some(running) => running
                .stop(grace)
                .map_err(|error| format!("El chat no ha terminado: {error}")),
            None => Ok(()),
        }
    }

    fn start(&self, session: &str, cwd: PathBuf, output: Channel<ChatEvent>) -> Result<u32, String> {
        let program = claude::find().ok_or("No se ha encontrado «claude» en el PATH.")?;
        self.stop(CLOSE_GRACE)?;
        let mut command = Command::new(program);
        command
            .args(["-p", "--resume", session])
            .args(["--input-format", "stream-json", "--output-format", "stream-json", "--verbose"])
            .current_dir(cwd)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        // Sin esto, Windows abre una ventana de consola.
        #[cfg(windows)]
        std::os::windows::process::CommandExt::creation_flags(&mut command, 0x0800_0000);

        let mut slot = self.0.lock().unwrap();
        let mut child = command.spawn().map_err(|error| format!("No se pudo abrir el chat: {error}"))?;
        let pid = child.id();
        let stdin = child.stdin.take();
        let stdout = child.stdout.take().expect("pedida");
        let stderr = child.stderr.take().expect("pedida");
        let child = Arc::new(Mutex::new(child));
        *slot = Some(Running { stdin, child: child.clone() });

        // Cada lector avisa al acabar soltando su extremo del canal.
        let (reading, finished) = channel::<()>();
        let errors = Arc::new(Mutex::new(Vec::new()));
        thread::spawn({
            let (output, reading) = (output.clone(), reading.clone());
            move || {
                let _reading = reading;
                for line in BufReader::new(stdout).split(b'\n').map_while(Result::ok) {
                    let line = String::from_utf8_lossy(&line).into_owned();
                    let _ = output.send(ChatEvent::Line { line });
                }
            }
        });
        thread::spawn({
            let errors = errors.clone();
            move || {
                let _reading = reading;
                keep_tail(stderr, &errors);
            }
        });
        thread::spawn(move || {
            let code = loop {
                match child.lock().unwrap().try_wait() {
                    Ok(Some(status)) => break status.code(),
                    Ok(None) => {}
                    Err(_) => break None,
                }
                thread::sleep(POLL);
            };
            // Si otro proceso retiene la salida no llega el fin: no se espera más de un segundo.
            let _: Result<(), RecvTimeoutError> = finished.recv_timeout(Duration::from_secs(1));
            let errors = String::from_utf8_lossy(&errors.lock().unwrap()).into_owned();
            let _ = output.send(ChatEvent::Exit { code, errors });
        });
        Ok(pid)
    }

    fn send(&self, text: &str) -> Result<(), String> {
        let message = json!({ "type": "user", "message": { "role": "user", "content": text } });
        let mut slot = self.0.lock().unwrap();
        let stdin = slot
            .as_mut()
            .and_then(|running| running.stdin.as_mut())
            .ok_or("El chat no está abierto.")?;
        writeln!(stdin, "{message}")
            .and_then(|()| stdin.flush())
            .map_err(|error| format!("No se pudo enviar: {error}"))
    }
}

fn keep_tail(mut source: impl Read, tail: &Mutex<Vec<u8>>) {
    let mut buffer = [0; 1024];
    while let Ok(length @ 1..) = source.read(&mut buffer) {
        let mut tail = tail.lock().unwrap();
        tail.extend_from_slice(&buffer[..length]);
        let excess = tail.len().saturating_sub(MAX_ERRORS);
        tail.drain(..excess);
    }
}

/// Fuera del hilo principal: estas llamadas pueden esperar al proceso.
async fn blocking<T: Send + 'static>(
    task: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(task)
        .await
        .map_err(|error| error.to_string())?
}

/// Continúa la sesión en la carpeta en la que se abrió. Devuelve el id del proceso.
#[tauri::command]
pub async fn chat_start(
    chat: State<'_, Chat>,
    session: String,
    cwd: PathBuf,
    output: Channel<ChatEvent>,
) -> Result<u32, String> {
    let chat = chat.inner().clone();
    blocking(move || chat.start(&session, cwd, output)).await
}

#[tauri::command]
pub async fn chat_send(chat: State<'_, Chat>, text: String) -> Result<(), String> {
    let chat = chat.inner().clone();
    blocking(move || chat.send(&text)).await
}

/// No responde hasta que el proceso ha terminado.
#[tauri::command]
pub async fn chat_stop(chat: State<'_, Chat>) -> Result<(), String> {
    let chat = chat.inner().clone();
    blocking(move || chat.stop(CLOSE_GRACE)).await
}

/// El historial que guarda Claude, para enseñar los mensajes anteriores. La ruta la dan sus hooks.
#[tauri::command]
pub async fn chat_history(path: PathBuf) -> Result<String, String> {
    if path.extension().is_none_or(|extension| extension != "jsonl") {
        return Err("No es un historial de Claude.".into());
    }
    blocking(move || std::fs::read_to_string(path).map_err(|error| error.to_string())).await
}
