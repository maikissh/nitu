//! Terminales: un programa dentro de un pseudoterminal (PTY en Linux, ConPTY en Windows).
//!
//! La salida llega como bloques de bytes sin decodificar: quien los pinta (xterm.js) une los
//! caracteres UTF-8 que queden partidos entre dos bloques.

use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicUsize, Ordering};
use std::sync::mpsc::{Receiver, Sender, SyncSender, channel, sync_channel};
use std::sync::{Arc, Condvar, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use portable_pty::{ChildKiller, CommandBuilder, MasterPty, PtySize, native_pty_system};

/// Tamaño de cada lectura del pseudoterminal.
const READ_SIZE: usize = 16 * 1024;
/// Lecturas que pueden esperar a ser enviadas antes de dejar de leer.
const QUEUE_LENGTH: usize = 16;
/// Tamaño a partir del cual un bloque se envía sin esperar más.
const BLOCK_SIZE: usize = 64 * 1024;
/// Lo que se espera para juntar salida en un mismo bloque.
const COALESCE: Duration = Duration::from_millis(4);
/// Bytes enviados y sin confirmar a partir de los cuales se deja de enviar.
const MAX_UNACKED: usize = 1024 * 1024;
/// Lo que se le da a un proceso para salir por las buenas antes de matarlo.
const CLOSE_GRACE: Duration = Duration::from_secs(2);

/// Qué programa abrir y con qué tamaño.
pub struct Launch {
    /// `None` abre la shell del usuario.
    pub program: Option<String>,
    pub args: Vec<String>,
    pub cwd: PathBuf,
    pub cols: u16,
    pub rows: u16,
}

/// Lo que sale de una terminal, en orden. `Exit` es siempre lo último.
pub enum Output {
    Data(Vec<u8>),
    Exit(u32),
}

/// Las terminales abiertas. Los clones comparten la misma lista.
#[derive(Clone, Default)]
pub struct Terminals {
    sessions: Arc<Mutex<HashMap<u32, Arc<Session>>>>,
    last_id: Arc<AtomicU32>,
}

struct Session {
    #[cfg_attr(windows, allow(dead_code))]
    pid: u32,
    master: Mutex<Option<Box<dyn MasterPty + Send>>>,
    input: Mutex<Option<Sender<Vec<u8>>>>,
    #[cfg_attr(unix, allow(dead_code))]
    killer: Mutex<Box<dyn ChildKiller + Send + Sync>>,
    flow: Flow,
    /// El proceso ha terminado y no queda nada suyo vivo.
    done: Flag,
}

/// Control de flujo: evita que la salida se acumule sin límite si la interfaz no da abasto.
#[derive(Default)]
struct Flow {
    /// Bytes sin confirmar y si la terminal se está cerrando.
    state: Mutex<(usize, bool)>,
    changed: Condvar,
}

impl Flow {
    /// Espera a que haya hueco. Devuelve `false` si la terminal se está cerrando.
    fn reserve(&self, bytes: usize) -> bool {
        let mut state = self
            .changed
            .wait_while(self.state.lock().unwrap(), |(unacked, closing)| {
                *unacked > MAX_UNACKED && !*closing
            })
            .unwrap();
        state.0 += bytes;
        !state.1
    }

    fn ack(&self, bytes: usize) {
        let mut state = self.state.lock().unwrap();
        state.0 = state.0.saturating_sub(bytes);
        self.changed.notify_all();
    }

    fn close(&self) {
        self.state.lock().unwrap().1 = true;
        self.changed.notify_all();
    }
}

#[derive(Default)]
struct Flag {
    set: Mutex<bool>,
    changed: Condvar,
}

impl Flag {
    fn set(&self) {
        *self.set.lock().unwrap() = true;
        self.changed.notify_all();
    }

    fn wait(&self, timeout: Duration) -> bool {
        let (set, _) = self
            .changed
            .wait_timeout_while(self.set.lock().unwrap(), timeout, |set| !*set)
            .unwrap();
        *set
    }
}

/// Lo que el hilo lector cuenta de sí mismo para saber si queda salida por leer.
#[derive(Default)]
struct ReaderStatus {
    reads: AtomicUsize,
    waiting: AtomicBool,
    finished: AtomicBool,
}

impl ReaderStatus {
    /// Espera a que se lea toda la salida. Si otro proceso retiene el terminal no llega el fin,
    /// así que también se da por leída cuando lleva un rato sin llegar nada.
    fn drain(&self) {
        let mut reads = 0;
        let mut quiet = 0;
        while !self.finished.load(Ordering::SeqCst) && quiet < 25 {
            thread::sleep(Duration::from_millis(20));
            let now = self.reads.load(Ordering::SeqCst);
            quiet = if now == reads && self.waiting.load(Ordering::SeqCst) {
                quiet + 1
            } else {
                0
            };
            reads = now;
        }
    }
}

fn fail(program: &str, error: impl std::fmt::Display) -> String {
    format!("No se pudo abrir {program}: {error}")
}

fn user_shell() -> String {
    if cfg!(windows) {
        "powershell.exe".into()
    } else {
        std::env::var("SHELL")
            .ok()
            .filter(|shell| !shell.is_empty())
            .unwrap_or_else(|| "/bin/sh".into())
    }
}

impl Terminals {
    /// Abre una terminal y devuelve su id. `sink` recibe la salida desde otro hilo.
    pub fn spawn(
        &self,
        launch: Launch,
        sink: impl FnMut(Output) + Send + 'static,
    ) -> Result<u32, String> {
        // portable-pty usaría la carpeta personal sin avisar si esta no existe.
        if !launch.cwd.is_absolute() || !launch.cwd.is_dir() {
            return Err(format!(
                "La carpeta de trabajo no existe o no es una ruta completa: {}",
                launch.cwd.display()
            ));
        }

        let program = launch.program.unwrap_or_else(user_shell);
        let mut command = CommandBuilder::new(&program);
        command.args(&launch.args);
        command.cwd(&launch.cwd);
        command.env("TERM", "xterm-256color");
        command.env("COLORTERM", "truecolor");

        let pair = native_pty_system()
            .openpty(size(launch.cols, launch.rows))
            .map_err(|error| fail(&program, error))?;
        let reader = pair.master.try_clone_reader().map_err(|error| fail(&program, error))?;
        let writer = pair.master.take_writer().map_err(|error| fail(&program, error))?;
        let mut child = pair.slave.spawn_command(command).map_err(|error| fail(&program, error))?;
        drop(pair.slave);

        let (input, keys) = channel();
        let session = Arc::new(Session {
            pid: child.process_id().unwrap_or_default(),
            master: Mutex::new(Some(pair.master)),
            input: Mutex::new(Some(input)),
            killer: Mutex::new(child.clone_killer()),
            flow: Flow::default(),
            done: Flag::default(),
        });
        let id = self.last_id.fetch_add(1, Ordering::SeqCst) + 1;
        self.sessions.lock().unwrap().insert(id, session.clone());

        let (output, queue) = sync_channel(QUEUE_LENGTH);
        let status = Arc::new(ReaderStatus::default());

        thread::spawn(move || write_input(writer, keys));
        thread::spawn({
            let (output, status) = (output.clone(), status.clone());
            move || read_output(reader, output, &status)
        });
        thread::spawn({
            let session = session.clone();
            move || send_output(queue, &session.flow, sink)
        });

        let sessions = self.sessions.clone();
        thread::spawn(move || {
            let code = child.wait().map(|status| status.exit_code()).unwrap_or(1);
            session.clean_up();
            session.done.set();
            status.drain();
            // Falla solo si ya nadie escucha.
            let _ = output.send(Output::Exit(code));
            sessions.lock().unwrap().remove(&id);
        });

        Ok(id)
    }

    fn get(&self, id: u32) -> Option<Arc<Session>> {
        self.sessions.lock().unwrap().get(&id).cloned()
    }

    /// Manda teclas al programa sin bloquear a quien llama.
    pub fn write(&self, id: u32, data: Vec<u8>) {
        if let Some(session) = self.get(id)
            && let Some(input) = session.input.lock().unwrap().as_ref()
        {
            let _ = input.send(data);
        }
    }

    pub fn resize(&self, id: u32, cols: u16, rows: u16) {
        if let Some(session) = self.get(id)
            && let Some(master) = session.master.lock().unwrap().as_ref()
        {
            let _ = master.resize(size(cols, rows));
        }
    }

    /// La interfaz ha terminado de procesar `bytes`.
    pub fn ack(&self, id: u32, bytes: usize) {
        if let Some(session) = self.get(id) {
            session.flow.ack(bytes);
        }
    }

    /// Cierra una terminal y no vuelve hasta que sus procesos han terminado.
    /// La salida pendiente se descarta, pero `Output::Exit` sí llega.
    pub fn close(&self, id: u32) -> Result<(), String> {
        match self.get(id) {
            Some(session) => session.close(),
            None => Ok(()),
        }
    }

    pub fn close_all(&self) {
        let sessions: Vec<_> = self.sessions.lock().unwrap().values().cloned().collect();
        thread::scope(|scope| {
            for session in &sessions {
                scope.spawn(|| session.close());
            }
        });
    }
}

impl Session {
    fn close(&self) -> Result<(), String> {
        self.flow.close();
        self.hang_up();
        if self.done.wait(CLOSE_GRACE) {
            return Ok(());
        }
        self.kill();
        if self.done.wait(CLOSE_GRACE * 2) {
            Ok(())
        } else {
            Err("El proceso no ha terminado".into())
        }
    }

    /// Pide por las buenas que se salga, como al cerrar la ventana de una terminal.
    #[cfg(unix)]
    fn hang_up(&self) {
        unix::signal_session(self.pid, unix::SIGHUP);
        unix::signal_session(self.pid, unix::SIGCONT);
    }

    #[cfg(unix)]
    fn kill(&self) {
        unix::signal_session(self.pid, unix::SIGKILL);
    }

    /// En Windows, cerrar ConPTY avisa a todos los procesos de la consola.
    #[cfg(windows)]
    fn hang_up(&self) {
        let master = self.master.lock().unwrap().take();
        // Puede bloquear hasta que se lea la salida: fuera del candado.
        drop(master);
    }

    #[cfg(windows)]
    fn kill(&self) {
        let _ = self.killer.lock().unwrap().kill();
    }

    /// El programa principal ha terminado: se acaba con lo que deje y se suelta el terminal.
    fn clean_up(&self) {
        #[cfg(unix)]
        {
            self.hang_up();
            let deadline = Instant::now() + CLOSE_GRACE / 2;
            while unix::is_alive(self.pid) && Instant::now() < deadline {
                thread::sleep(Duration::from_millis(20));
            }
            self.kill();
        }
        // Antes que `input`: al soltar el escritor, portable-pty escribe un fin de línea.
        let master = self.master.lock().unwrap().take();
        drop(master);
        self.input.lock().unwrap().take();
    }
}

fn size(cols: u16, rows: u16) -> PtySize {
    PtySize {
        cols: cols.max(2),
        rows: rows.max(1),
        pixel_width: 0,
        pixel_height: 0,
    }
}

fn write_input(mut writer: Box<dyn Write + Send>, keys: Receiver<Vec<u8>>) {
    for data in keys {
        if writer.write_all(&data).and_then(|()| writer.flush()).is_err() {
            break;
        }
    }
}

fn read_output(mut reader: Box<dyn Read + Send>, output: SyncSender<Output>, status: &ReaderStatus) {
    let mut buffer = vec![0; READ_SIZE];
    loop {
        status.waiting.store(true, Ordering::SeqCst);
        let read = reader.read(&mut buffer);
        status.waiting.store(false, Ordering::SeqCst);
        match read {
            Ok(0) => break,
            Ok(length) => {
                status.reads.fetch_add(1, Ordering::SeqCst);
                if output.send(Output::Data(buffer[..length].to_vec())).is_err() {
                    break;
                }
            }
            Err(error) if error.kind() == std::io::ErrorKind::Interrupted => {}
            Err(_) => break,
        }
    }
    status.finished.store(true, Ordering::SeqCst);
}

/// Junta las lecturas en bloques y los entrega al ritmo que admite la interfaz.
fn send_output(queue: Receiver<Output>, flow: &Flow, mut sink: impl FnMut(Output)) {
    while let Ok(first) = queue.recv() {
        let mut exit = None;
        match first {
            Output::Exit(code) => exit = Some(code),
            Output::Data(mut block) => {
                let deadline = Instant::now() + COALESCE;
                while block.len() < BLOCK_SIZE && exit.is_none() {
                    let left = deadline.saturating_duration_since(Instant::now());
                    match queue.recv_timeout(left) {
                        Ok(Output::Data(more)) => block.extend(more),
                        Ok(Output::Exit(code)) => exit = Some(code),
                        Err(_) => break,
                    }
                }
                if flow.reserve(block.len()) {
                    sink(Output::Data(block));
                }
            }
        }
        if let Some(code) = exit {
            sink(Output::Exit(code));
            break;
        }
    }
}

#[cfg(unix)]
mod unix {
    pub const SIGHUP: i32 = 1;
    pub const SIGKILL: i32 = 9;
    pub const SIGCONT: i32 = 18;

    // La libc ya la enlaza la biblioteca estándar: no hace falta otra dependencia.
    unsafe extern "C" {
        fn kill(pid: i32, signal: i32) -> i32;
    }

    /// Procesos vivos de la sesión que abre el programa de la terminal. Incluye los trabajos
    /// en segundo plano de la shell, que tienen su propio grupo de procesos.
    fn members(leader: u32) -> Vec<i32> {
        let Ok(entries) = std::fs::read_dir("/proc") else {
            return Vec::new();
        };
        entries
            .filter_map(|entry| entry.ok()?.file_name().to_str()?.parse::<i32>().ok())
            .filter(|pid| {
                let Ok(stat) = std::fs::read_to_string(format!("/proc/{pid}/stat")) else {
                    return false;
                };
                // Tras el nombre, entre paréntesis: estado, padre, grupo y sesión.
                let Some((_, rest)) = stat.rsplit_once(')') else {
                    return false;
                };
                let mut fields = rest.split_whitespace();
                let state = fields.next();
                let session = fields.nth(2).and_then(|id| id.parse::<u32>().ok());
                state != Some("Z") && session == Some(leader)
            })
            .collect()
    }

    pub fn is_alive(leader: u32) -> bool {
        !members(leader).is_empty()
    }

    pub fn signal_session(leader: u32, signal: i32) {
        // Con 0 o 1 se señalaría a procesos ajenos.
        if leader <= 1 {
            return;
        }
        for pid in members(leader) {
            // SAFETY: `kill` no toca memoria; un pid que ya no existe solo da error.
            unsafe { kill(pid, signal) };
        }
    }
}
