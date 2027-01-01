use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicUsize, Ordering};
use std::sync::mpsc::{Receiver, Sender, SyncSender, channel, sync_channel};
use std::sync::{Arc, Condvar, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use portable_pty::{ChildKiller, CommandBuilder, MasterPty, PtySize, native_pty_system};

use crate::system::environment;
use crate::system::failure::Failure;
use crate::terminals::folder_use;
use crate::agents::typed_claude;

const READ_SIZE: usize = 16 * 1024;
const QUEUE_LENGTH: usize = 16;
const BLOCK_SIZE: usize = 64 * 1024;
const COALESCE: Duration = Duration::from_millis(4);
const MAX_UNACKED: usize = 1024 * 1024;
const CLOSE_GRACE: Duration = Duration::from_secs(2);
#[cfg(any(target_os = "linux", target_os = "macos"))]
const MAX_COMMAND_LENGTH: usize = 80;
const MAX_PENDING_INPUT: usize = 4 * 1024 * 1024;

pub struct Launch {
    pub program: Option<String>,
    pub args: Vec<String>,
    pub cwd: PathBuf,
    pub env: Vec<(String, String)>,
    pub cols: u16,
    pub rows: u16,
}

pub enum Output {
    Data(Vec<u8>),
    Exit(u32),
}

#[derive(Clone, Default)]
pub struct Terminals {
    sessions: Arc<Mutex<HashMap<u32, Arc<Session>>>>,
    last_id: Arc<AtomicU32>,
}

struct Session {
    pid: u32,
    cwd: PathBuf,
    master: Mutex<Option<Box<dyn MasterPty + Send>>>,
    input: Mutex<Option<Sender<Vec<u8>>>>,
    pending_input: Arc<AtomicUsize>,
    #[cfg_attr(unix, allow(dead_code))]
    killer: Mutex<Box<dyn ChildKiller + Send + Sync>>,
    flow: Flow,
    #[cfg(windows)]
    job: Option<crate::windows::system::job::Job>,
    #[cfg(windows)]
    folder: Mutex<crate::windows::terminals::shell::FolderReader>,
    done: Flag,
}

#[derive(Default)]
struct Flow {
    state: Mutex<(usize, bool)>,
    changed: Condvar,
    muted: AtomicBool,
}

impl Flow {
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

#[derive(Default)]
struct ReaderStatus {
    reads: AtomicUsize,
    waiting: AtomicBool,
    finished: AtomicBool,
}

impl ReaderStatus {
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

#[derive(Debug, PartialEq)]
pub struct State {
    pub busy: Option<bool>,
    pub program: Option<String>,
    pub folder: Option<PathBuf>,
}

fn fail(program: &str, error: impl std::fmt::Display) -> Failure {
    Failure::ProgramNotOpened {
        program: program.to_owned(),
        cause: Box::new(Failure::system(error)),
    }
}

pub fn user_shell() -> String {
    #[cfg(windows)]
    return crate::windows::terminals::shell::find(&crate::system::programs::user_path());
    #[cfg(not(windows))]
    choose_shell(account_shell(), std::env::var("SHELL").ok(), cfg!(target_os = "macos"))
}

#[cfg(any(not(windows), test))]
fn choose_shell(account: Option<String>, variable: Option<String>, macos: bool) -> String {
    let (sources, last) = if macos {
        ([variable, account], "/bin/zsh")
    } else {
        ([account, variable], "/bin/sh")
    };
    sources
        .into_iter()
        .flatten()
        .find(|shell| !shell.is_empty())
        .unwrap_or_else(|| last.into())
}

#[cfg(any(not(windows), test))]
fn login_arguments(shell: &str, macos: bool) -> Option<&'static str> {
    const WITH_LOGIN: [&str; 11] = [
        "bash", "csh", "dash", "fish", "ksh", "nu", "pwsh", "sh", "tcsh", "xonsh", "zsh",
    ];
    let name = Path::new(shell).file_name()?.to_str()?;
    (macos && WITH_LOGIN.contains(&name)).then_some("-l")
}

#[cfg(any(target_os = "linux", target_os = "macos"))]
fn account_shell() -> Option<String> {
    use std::ffi::{CStr, c_char};

    #[repr(C)]
    struct Account {
        name: *const c_char,
        password: *const c_char,
        uid: u32,
        gid: u32,
        #[cfg(target_os = "macos")]
        change: std::ffi::c_long,
        #[cfg(target_os = "macos")]
        class: *const c_char,
        comment: *const c_char,
        home: *const c_char,
        shell: *const c_char,
        #[cfg(target_os = "macos")]
        expire: std::ffi::c_long,
    }

    unsafe extern "C" {
        fn getuid() -> u32;
        fn getpwuid_r(
            uid: u32,
            account: *mut Account,
            buffer: *mut c_char,
            length: usize,
            result: *mut *mut Account,
        ) -> i32;
    }

    let mut account = std::mem::MaybeUninit::<Account>::uninit();
    let mut buffer = vec![0 as c_char; 16 * 1024];
    let mut result = std::ptr::null_mut();
    let status = unsafe {
        getpwuid_r(
            getuid(),
            account.as_mut_ptr(),
            buffer.as_mut_ptr(),
            buffer.len(),
            &mut result,
        )
    };
    if status != 0 || result.is_null() {
        return None;
    }
    let shell = unsafe { (*result).shell };
    if shell.is_null() {
        return None;
    }
    unsafe { CStr::from_ptr(shell) }
        .to_str()
        .ok()
        .map(str::to_owned)
}

#[cfg(not(any(target_os = "linux", target_os = "macos", windows)))]
fn account_shell() -> Option<String> {
    None
}

fn inherited_agent_variables() -> Vec<String> {
    if std::env::var_os("CLAUDECODE").is_none() {
        return Vec::new();
    }
    std::env::vars_os()
        .filter_map(|(name, _)| name.into_string().ok())
        .filter(|name| is_session_variable(name))
        .collect()
}

fn is_session_variable(name: &str) -> bool {
    let session = name.starts_with("CLAUDE_CODE_")
        && !name.starts_with("CLAUDE_CODE_USE_")
        && name != "CLAUDE_CODE_OAUTH_TOKEN";
    session || ["CLAUDECODE", "CLAUDE_PID", "CLAUDE_EFFORT", "AI_AGENT"].contains(&name)
}

impl Terminals {
    pub fn spawn(
        &self,
        launch: Launch,
        sink: impl FnMut(Output) + Send + 'static,
    ) -> Result<u32, Failure> {
        if !launch.cwd.is_absolute() || !launch.cwd.is_dir() {
            return Err(Failure::WorkingFolderInvalid {
                path: launch.cwd.display().to_string(),
            });
        }

        let own_shell = launch.program.is_none() && launch.args.is_empty();
        let program = launch.program.unwrap_or_else(user_shell);
        let mut command = CommandBuilder::new(&program);
        #[cfg(windows)]
        if own_shell {
            command.args(crate::windows::terminals::shell::arguments());
        }
        #[cfg(not(windows))]
        if own_shell {
            command.args(login_arguments(&program, cfg!(target_os = "macos")));
        }
        command.args(&launch.args);
        command.cwd(&launch.cwd);
        environment::restore_terminal(&mut command);
        for name in inherited_agent_variables() {
            command.env_remove(name);
        }
        for name in typed_claude::inherited(|name| std::env::var_os(name).is_some()) {
            command.env_remove(name);
        }
        for (name, value) in &launch.env {
            command.env(name, value);
        }
        command.env("TERM", "xterm-256color");
        command.env("COLORTERM", "truecolor");

        let pair = native_pty_system()
            .openpty(size(launch.cols, launch.rows))
            .map_err(|error| fail(&program, error))?;
        let reader = pair.master.try_clone_reader().map_err(|error| fail(&program, error))?;
        let writer = pair.master.take_writer().map_err(|error| fail(&program, error))?;
        let mut child = pair.slave.spawn_command(command).map_err(|error| fail(&program, error))?;
        drop(pair.slave);
        #[cfg(windows)]
        let job = child
            .as_raw_handle()
            .and_then(|process| crate::windows::system::job::Job::holding(process).ok());

        let (input, keys) = channel();
        let pending_input = Arc::new(AtomicUsize::new(0));
        let session = Arc::new(Session {
            pid: child.process_id().unwrap_or_default(),
            cwd: launch.cwd,
            master: Mutex::new(Some(pair.master)),
            input: Mutex::new(Some(input)),
            pending_input: pending_input.clone(),
            killer: Mutex::new(child.clone_killer()),
            flow: Flow::default(),
            #[cfg(windows)]
            job,
            #[cfg(windows)]
            folder: Mutex::default(),
            done: Flag::default(),
        });
        let id = self.last_id.fetch_add(1, Ordering::SeqCst) + 1;
        self.sessions.lock().unwrap().insert(id, session.clone());

        let (output, queue) = sync_channel(QUEUE_LENGTH);
        let status = Arc::new(ReaderStatus::default());

        thread::spawn(move || write_input(writer, keys, &pending_input));
        thread::spawn({
            let (output, status) = (output.clone(), status.clone());
            move || read_output(reader, output, &status)
        });
        thread::spawn({
            let session = session.clone();
            #[cfg(windows)]
            let sink = session.clone().watching_folder(sink);
            move || send_output(queue, &session.flow, sink)
        });

        let sessions = self.sessions.clone();
        thread::spawn(move || {
            let code = child.wait().map(|status| status.exit_code()).unwrap_or(1);
            session.clean_up();
            session.done.set();
            status.drain();
            let _ = output.send(Output::Exit(code));
            sessions.lock().unwrap().remove(&id);
        });

        Ok(id)
    }

    fn get(&self, id: u32) -> Option<Arc<Session>> {
        self.sessions.lock().unwrap().get(&id).cloned()
    }

    pub fn write(&self, id: u32, data: Vec<u8>) -> Result<(), Failure> {
        let Some(session) = self.get(id) else {
            return Ok(());
        };
        let input = session.input.lock().unwrap();
        let Some(input) = input.as_ref() else {
            return Ok(());
        };
        let length = data.len();
        if session.pending_input.load(Ordering::SeqCst) + length > MAX_PENDING_INPUT {
            return Err(Failure::TerminalTooMuchText);
        }
        session.pending_input.fetch_add(length, Ordering::SeqCst);
        let _ = input.send(data);
        Ok(())
    }

    pub fn state(&self, id: u32) -> State {
        match self.get(id) {
            Some(session) => session.state(),
            None => State {
                busy: Some(false),
                program: None,
                folder: None,
            },
        }
    }

    pub fn resize(&self, id: u32, cols: u16, rows: u16) {
        if let Some(session) = self.get(id)
            && let Some(master) = session.master.lock().unwrap().as_ref()
        {
            let _ = master.resize(size(cols, rows));
        }
    }

    pub fn ack(&self, id: u32, bytes: usize) {
        if let Some(session) = self.get(id) {
            session.flow.ack(bytes);
        }
    }

    pub fn close(&self, id: u32) -> Result<(), Failure> {
        match self.get(id) {
            Some(session) => session.close(),
            None => Ok(()),
        }
    }

    pub fn using(&self, folder: &Path) -> Vec<(u32, Vec<u32>)> {
        let sessions: Vec<(u32, Arc<Session>)> = self
            .sessions
            .lock()
            .unwrap()
            .iter()
            .map(|(&id, session)| (id, session.clone()))
            .collect();
        sessions
            .into_iter()
            .filter_map(|(id, session)| {
                let processes = folder_use::tree(session.pid);
                folder_use::uses(folder, &session.cwd, session.told_folder().as_deref(), &processes)
                    .then_some((id, processes))
            })
            .collect()
    }

    pub fn processes(&self, id: u32) -> Vec<u32> {
        self.get(id)
            .map_or_else(Vec::new, |session| folder_use::tree(session.pid))
    }

    pub fn close_all(&self) {
        let sessions = self.open_sessions();
        for session in &sessions {
            session.flow.muted.store(true, Ordering::SeqCst);
        }
        close_together(sessions);
    }

    pub fn close_all_in_background(&self) {
        let sessions = self.open_sessions();
        thread::spawn(move || close_together(sessions));
    }

    fn open_sessions(&self) -> Vec<Arc<Session>> {
        self.sessions.lock().unwrap().values().cloned().collect()
    }
}

#[cfg(target_os = "linux")]
fn command_line(pid: i32) -> Option<String> {
    let bytes = std::fs::read(format!("/proc/{pid}/cmdline")).ok()?;
    let line = String::from_utf8_lossy(&bytes)
        .split_terminator('\0')
        .collect::<Vec<_>>()
        .join(" ");
    shortened(line)
}

// De un proceso de otro usuario, como `sudo`, macOS solo dice el nombre.
#[cfg(target_os = "macos")]
fn command_line(pid: i32) -> Option<String> {
    use crate::macos::processes;

    let id = u32::try_from(pid).ok()?;
    let arguments = processes::strings(id).map(|strings| {
        strings
            .arguments
            .iter()
            .map(|argument| String::from_utf8_lossy(argument))
            .collect::<Vec<_>>()
            .join(" ")
    });
    arguments
        .and_then(shortened)
        .or_else(|| processes::process(id).and_then(|process| shortened(process.name)))
}

#[cfg(any(target_os = "linux", target_os = "macos"))]
fn shortened(line: String) -> Option<String> {
    (!line.is_empty()).then(|| line.chars().take(MAX_COMMAND_LENGTH).collect())
}

fn close_together(sessions: Vec<Arc<Session>>) {
    thread::scope(|scope| {
        for session in &sessions {
            scope.spawn(|| session.close());
        }
    });
}

impl Session {
    #[cfg(any(target_os = "linux", target_os = "macos"))]
    fn state(&self) -> State {
        let foreground = self
            .master
            .lock()
            .unwrap()
            .as_ref()
            .and_then(|master| master.process_group_leader());
        State {
            busy: foreground.map(|group| group.cast_unsigned() != self.pid),
            program: foreground
                .filter(|group| group.cast_unsigned() != self.pid)
                .and_then(command_line),
            folder: folder_use::current_folder(self.pid).filter(|folder| folder.is_dir()),
        }
    }

    #[cfg(windows)]
    fn state(&self) -> State {
        let running = crate::windows::system::processes::foreground(self.pid);
        State {
            busy: Some(running.is_some()),
            program: running.and_then(crate::windows::system::processes::command_line),
            folder: self.told_folder().filter(|folder| folder.is_dir()),
        }
    }

    #[cfg(windows)]
    fn told_folder(&self) -> Option<PathBuf> {
        self.folder.lock().unwrap().folder().map(Path::to_path_buf)
    }

    #[cfg(not(windows))]
    fn told_folder(&self) -> Option<PathBuf> {
        None
    }

    #[cfg(windows)]
    fn watching_folder(
        self: Arc<Self>,
        mut sink: impl FnMut(Output),
    ) -> impl FnMut(Output) {
        move |message| {
            if let Output::Data(bytes) = &message {
                self.folder.lock().unwrap().read(bytes);
            }
            sink(message);
        }
    }

    #[cfg(not(any(target_os = "linux", target_os = "macos", windows)))]
    fn state(&self) -> State {
        State {
            busy: None,
            program: None,
            folder: None,
        }
    }

    fn close(&self) -> Result<(), Failure> {
        self.flow.close();
        self.hang_up();
        if self.done.wait(CLOSE_GRACE) {
            return Ok(());
        }
        self.kill();
        if self.done.wait(CLOSE_GRACE * 2) {
            Ok(())
        } else {
            Err(Failure::ProcessNotEnded)
        }
    }

    #[cfg(unix)]
    fn hang_up(&self) {
        unix::signal_session(self.pid, unix::SIGHUP);
        unix::signal_session(self.pid, unix::SIGCONT);
    }

    #[cfg(unix)]
    fn kill(&self) {
        unix::signal_session(self.pid, unix::SIGKILL);
    }

    #[cfg(windows)]
    fn hang_up(&self) {
        crate::windows::terminals::terminal::hang_up(&self.master);
    }

    #[cfg(windows)]
    fn kill(&self) {
        crate::windows::terminals::terminal::kill(self.job.as_ref(), &self.killer);
    }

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
        let master = self.master.lock().unwrap().take();
        drop(master);
        #[cfg(windows)]
        crate::windows::terminals::terminal::end_left_over(self.job.as_ref(), CLOSE_GRACE / 2);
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

fn write_input(mut writer: Box<dyn Write + Send>, keys: Receiver<Vec<u8>>, pending: &AtomicUsize) {
    for data in keys {
        if writer.write_all(&data).and_then(|()| writer.flush()).is_err() {
            break;
        }
        pending.fetch_sub(data.len(), Ordering::SeqCst);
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
            if !flow.muted.load(Ordering::SeqCst) {
                sink(Output::Exit(code));
            }
            break;
        }
    }
}

#[cfg(unix)]
mod unix {
    pub const SIGHUP: i32 = 1;
    pub const SIGKILL: i32 = 9;
    // En macOS, el 18 suspende.
    pub const SIGCONT: i32 = if cfg!(target_os = "macos") { 19 } else { 18 };

    unsafe extern "C" {
        fn kill(pid: i32, signal: i32) -> i32;
    }

    #[cfg(target_os = "macos")]
    fn members(leader: u32) -> Vec<i32> {
        crate::macos::processes::running()
            .into_iter()
            .filter(|process| process.session == leader)
            .map(|process| process.id.cast_signed())
            .collect()
    }

    #[cfg(not(target_os = "macos"))]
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
        if leader <= 1 {
            return;
        }
        for pid in members(leader) {
            unsafe { kill(pid, signal) };
        }
    }
}

#[cfg(all(test, any(target_os = "linux", target_os = "macos", windows)))]
mod tests {
    use std::path::Path;
    use std::sync::mpsc::RecvTimeoutError;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;
    #[cfg(unix)]
    use crate::system::temporary_dir::is_running;

    const WAIT: Duration = Duration::from_secs(60);

    struct Opened {
        terminals: Terminals,
        id: u32,
        output: Receiver<Output>,
        text: Vec<u8>,
    }

    impl Drop for Opened {
        fn drop(&mut self) {
            self.terminals.close_all();
        }
    }

    #[cfg(unix)]
    fn shell(script: &str) -> (&'static str, Vec<String>) {
        ("/bin/bash", ["--norc", "-c", script].map(str::to_owned).into())
    }

    #[cfg(windows)]
    fn shell(script: &str) -> (&'static str, Vec<String>) {
        ("powershell.exe", ["-NoProfile", "-Command", script].map(str::to_owned).into())
    }

    fn open(cwd: &Path, script: &str) -> Opened {
        let (program, args) = shell(script);
        open_program(cwd, program, args)
    }

    fn open_program(cwd: &Path, program: &str, args: Vec<String>) -> Opened {
        let terminals = Terminals::default();
        let (sender, output) = channel();
        let launch = Launch {
            program: Some(program.into()),
            args,
            cwd: cwd.into(),
            env: vec![("GIVEN".into(), "yes".into())],
            cols: 80,
            rows: 24,
        };
        let id = terminals
            .spawn(launch, move |message| {
                let _ = sender.send(message);
            })
            .unwrap();
        if cfg!(windows) {
            terminals.write(id, b"\x1b[1;1R".to_vec()).unwrap();
        }
        Opened {
            terminals,
            id,
            output,
            text: Vec::new(),
        }
    }

    impl Opened {
        fn read_until(&mut self, wanted: &str) -> String {
            while !String::from_utf8_lossy(&self.text).contains(wanted) {
                match self.output.recv_timeout(WAIT) {
                    Ok(Output::Data(bytes)) => self.text.extend(bytes),
                    _ => panic!("no {wanted:?} in {:?}", String::from_utf8_lossy(&self.text)),
                }
            }
            String::from_utf8_lossy(&self.text).into_owned()
        }

        fn exit_code(&mut self) -> u32 {
            loop {
                match self.output.recv_timeout(WAIT).expect("no exit") {
                    Output::Data(bytes) => self.text.extend(bytes),
                    Output::Exit(code) => return code,
                }
            }
        }
    }

    fn eventually(mut check: impl FnMut() -> bool) -> bool {
        let deadline = Instant::now() + WAIT;
        while !check() && Instant::now() < deadline {
            thread::sleep(Duration::from_millis(20));
        }
        check()
    }

    #[test]
    fn sends_all_the_output_before_the_exit_code() {
        let dir = TemporaryDir::new();
        let script = if cfg!(windows) {
            "Write-Output ($env:TERM + ' ' + $env:GIVEN); exit 3"
        } else {
            "echo \"$TERM $GIVEN\"; exit 3"
        };
        let mut opened = open(&dir.0, script);

        assert_eq!(opened.exit_code(), 3);
        assert!(String::from_utf8_lossy(&opened.text).contains("xterm-256color yes"));
        assert!(eventually(|| opened.terminals.get(opened.id).is_none()));
    }

    #[test]
    fn writes_input_and_changes_the_size() {
        let dir = TemporaryDir::new();
        let (script, size) = if cfg!(windows) {
            (
                "Write-Output ready; $line = Read-Host; Write-Output ('got ' + $line); \
                 $size = $Host.UI.RawUI.WindowSize; \
                 Write-Output ('' + $size.Height + 'x' + $size.Width)",
                "30x100",
            )
        } else {
            ("echo ready; read line; echo \"got $line\"; stty size", "30 100")
        };
        let mut opened = open(&dir.0, script);
        opened.read_until("ready");

        opened.terminals.resize(opened.id, 100, 30);
        let enter: &[u8] = if cfg!(windows) { b"hi\r" } else { b"hi\n" };
        opened.terminals.write(opened.id, enter.to_vec()).unwrap();

        assert!(opened.read_until(size).contains("got hi"));
    }

    #[test]
    fn stops_reading_until_the_output_is_confirmed() {
        const TOTAL: usize = 4_000_000;
        let dir = TemporaryDir::new();
        let script = if cfg!(windows) {
            format!(
                "$block = ('a' * 99 + [char]10) * 1000; \
                 foreach ($i in 1..{}) {{ [Console]::Out.Write($block) }}",
                TOTAL / 100_000
            )
        } else {
            format!("head -c {TOTAL} /dev/zero")
        };
        let opened = open(&dir.0, &script);
        let mut received = 0;

        loop {
            match opened.output.recv_timeout(Duration::from_millis(500)) {
                Ok(Output::Data(bytes)) => received += bytes.len(),
                Ok(Output::Exit(_)) => panic!("the output was not held back"),
                Err(RecvTimeoutError::Timeout) => break,
                Err(error) => panic!("{error}"),
            }
        }
        assert!(received <= MAX_UNACKED + BLOCK_SIZE + READ_SIZE);

        opened.terminals.ack(opened.id, received);
        loop {
            match opened.output.recv_timeout(WAIT).expect("no more output") {
                Output::Data(bytes) => {
                    received += bytes.len();
                    opened.terminals.ack(opened.id, bytes.len());
                }
                Output::Exit(code) => break assert_eq!(code, 0),
            }
        }
        if cfg!(windows) {
            assert!(received >= TOTAL);
        } else {
            assert_eq!(received, TOTAL);
        }
    }

    #[test]
    fn rejects_more_input_than_it_can_keep() {
        let dir = TemporaryDir::new();
        let opened = open(&dir.0, if cfg!(windows) { "Start-Sleep 30" } else { "sleep 30" });

        let too_much = vec![b'a'; MAX_PENDING_INPUT + 1];

        assert!(opened.terminals.write(opened.id, too_much).is_err());
        assert_eq!(opened.terminals.write(999, b"a".to_vec()), Ok(()));
    }

    #[cfg(unix)]
    #[test]
    fn ends_the_background_processes_of_a_program_that_exits() {
        let dir = TemporaryDir::new();
        let mut opened = open(&dir.0, "trap '' HUP; sleep 30 & echo \"pid $!.\"");

        opened.exit_code();

        let text = String::from_utf8_lossy(&opened.text).into_owned();
        let pid = text.split("pid ").nth(1).unwrap().split('.').next().unwrap();
        assert!(eventually(|| !is_running(pid)));
    }

    #[cfg(unix)]
    const STUBBORN: &str = "trap '' HUP; echo ready; sleep 30";

    #[cfg(windows)]
    const STUBBORN: &str = "Add-Type 'using System; using System.Runtime.InteropServices; \
        public static class Stubborn { delegate bool Handler(uint kind); \
        static Handler handler = kind => { System.Threading.Thread.Sleep(60000); return true; }; \
        [DllImport(\"kernel32\")] static extern bool SetConsoleCtrlHandler(Handler h, bool add); \
        public static void Stay() { SetConsoleCtrlHandler(handler, true); } }'; \
        [Stubborn]::Stay(); Write-Output ready; Start-Sleep 30";

    #[test]
    fn closes_a_program_that_ignores_the_hang_up() {
        let dir = TemporaryDir::new();
        let mut opened = open(&dir.0, STUBBORN);
        opened.read_until("ready");

        assert_eq!(opened.terminals.close(opened.id), Ok(()));
        opened.exit_code();
        assert_eq!(opened.terminals.close(opened.id), Ok(()));
    }

    #[cfg(unix)]
    #[test]
    fn ends_the_processes_of_a_terminal_that_is_closed() {
        let dir = TemporaryDir::new();
        // Con `set -m`, el hijo tiene su propio grupo y solo le une la sesión.
        let mut opened = open(&dir.0, "set -m; trap '' HUP; sleep 30 & echo \"pid $!.\"; wait");
        let text = opened.read_until(".");
        let pid = text.split("pid ").nth(1).unwrap().split('.').next().unwrap();
        assert!(is_running(pid));

        assert_eq!(opened.terminals.close(opened.id), Ok(()));

        assert!(eventually(|| !is_running(pid)));
    }

    #[cfg(unix)]
    #[test]
    fn lets_a_stopped_program_hear_the_hang_up() {
        let dir = TemporaryDir::new();
        let script = "trap 'echo > heard; exit' HUP; kill -STOP $$; sleep 30";
        let opened = open(&dir.0, script);
        let pid = opened.terminals.get(opened.id).unwrap().pid.to_string();
        assert!(eventually(|| {
            let found = std::process::Command::new("/bin/ps")
                .args(["-o", "stat=", "-p", &pid])
                .output()
                .unwrap();
            String::from_utf8_lossy(&found.stdout).trim().starts_with('T')
        }));

        assert_eq!(opened.terminals.close(opened.id), Ok(()));

        assert!(dir.0.join("heard").exists());
    }

    #[cfg(unix)]
    #[test]
    fn tells_what_is_running_and_where() {
        let dir = TemporaryDir::new();
        let folder = dir.0.canonicalize().unwrap();
        let idle = open(&folder, "echo ready; read line");
        let mut busy = open(&folder, "set -m; echo ready; sleep 30; true");
        busy.read_until("ready");

        assert!(eventually(|| idle.terminals.state(idle.id).folder == Some(folder.clone())));
        assert_eq!(idle.terminals.state(idle.id).busy, Some(false));
        assert!(eventually(|| {
            busy.terminals.state(busy.id).program.as_deref() == Some("sleep 30")
        }));
        assert_eq!(busy.terminals.state(busy.id).busy, Some(true));
        assert_eq!(idle.terminals.state(999).busy, Some(false));
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn names_a_program_of_another_user() {
        assert_eq!(command_line(1).as_deref(), Some("launchd"));
    }

    #[cfg(windows)]
    #[test]
    fn tells_what_is_running_and_where() {
        let dir = TemporaryDir::new();
        let folder = dir.0.join("mis cosas año 'x'");
        std::fs::create_dir(&folder).unwrap();
        let mut args = vec!["-NoProfile".to_owned()];
        args.extend(crate::windows::terminals::shell::arguments());
        let idle = open_program(&dir.0, "powershell.exe", args);
        let busy = open(&dir.0, "ping -n 60 127.0.0.1 >$null");
        let told = |wanted: &Path| {
            eventually(|| idle.terminals.state(idle.id).folder.as_deref() == Some(wanted))
        };

        assert!(told(&dir.0));
        assert_eq!(idle.terminals.state(idle.id).busy, Some(false));
        let enter = format!("Set-Location '{}'\r", folder.display().to_string().replace('\'', "''"));
        idle.terminals.write(idle.id, enter.into_bytes()).unwrap();
        assert!(told(&folder));
        assert!(eventually(|| {
            let program = busy.terminals.state(busy.id).program;
            program.is_some_and(|line| line.contains("127.0.0.1"))
        }));
        assert_eq!(busy.terminals.state(busy.id).busy, Some(true));
        assert_eq!(idle.terminals.state(999).busy, Some(false));
    }

    #[test]
    fn refuses_a_folder_that_is_missing_or_not_full() {
        let dir = TemporaryDir::new();

        for cwd in [dir.0.join("missing"), PathBuf::from(".")] {
            let launch = Launch {
                program: None,
                args: Vec::new(),
                cwd,
                env: Vec::new(),
                cols: 80,
                rows: 24,
            };

            assert!(Terminals::default().spawn(launch, |_| {}).is_err());
        }
    }

    #[test]
    fn prefers_the_shell_of_the_account_over_the_variable() {
        let choose = |account, variable| choose_shell(account, variable, false);
        let some = |shell: &str| Some(shell.to_owned());

        assert_eq!(choose(some("/bin/fish"), some("/usr/bin/zsh")), "/bin/fish");
        assert_eq!(choose(some(""), some("/usr/bin/zsh")), "/usr/bin/zsh");
        assert_eq!(choose(None, some("/usr/bin/zsh")), "/usr/bin/zsh");
        assert_eq!(choose(None, some("")), "/bin/sh");
        assert_eq!(choose(None, None), "/bin/sh");
    }

    #[test]
    fn prefers_the_variable_over_the_shell_of_the_account_on_macos() {
        let choose = |account, variable| choose_shell(account, variable, true);
        let some = |shell: &str| Some(shell.to_owned());

        assert_eq!(choose(some("/bin/bash"), some("/bin/fish")), "/bin/fish");
        assert_eq!(choose(some("/bin/bash"), some("")), "/bin/bash");
        assert_eq!(choose(some("/bin/bash"), None), "/bin/bash");
        assert_eq!(choose(some(""), None), "/bin/zsh");
        assert_eq!(choose(None, None), "/bin/zsh");
    }

    #[test]
    fn asks_for_a_login_shell_only_on_macos_and_to_the_shells_that_can() {
        for shell in ["/bin/zsh", "/bin/bash", "/bin/sh", "/bin/tcsh", "/opt/homebrew/bin/fish"] {
            assert_eq!(login_arguments(shell, true), Some("-l"), "{shell}");
            assert_eq!(login_arguments(shell, false), None, "{shell}");
        }
        for shell in ["/usr/bin/false", "/opt/homebrew/bin/elvish", "/", ""] {
            assert_eq!(login_arguments(shell, true), None, "{shell}");
        }
    }

    #[cfg(unix)]
    #[test]
    fn opens_the_shell_of_the_person_as_login_only_on_macos() {
        let dir = TemporaryDir::new();
        let terminals = Terminals::default();
        let launch = Launch {
            program: None,
            args: Vec::new(),
            cwd: dir.0.clone(),
            env: Vec::new(),
            cols: 80,
            rows: 24,
        };
        let id = terminals.spawn(launch, |_| {}).unwrap();

        let pid = terminals.get(id).unwrap().pid.to_string();
        let found = std::process::Command::new("/bin/ps")
            .args(["-o", "args=", "-p", &pid])
            .output()
            .unwrap();
        terminals.close_all();

        let line = String::from_utf8_lossy(&found.stdout);
        let login = login_arguments(&user_shell(), cfg!(target_os = "macos")).is_some();
        assert_eq!(line.trim_end().ends_with(" -l"), login, "{line:?}");
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn reads_the_shell_of_the_account_from_the_user_database() {
        use std::os::unix::fs::MetadataExt;
        let uid = std::fs::metadata("/proc/self").unwrap().uid().to_string();
        let found = std::process::Command::new("getent")
            .args(["passwd", &uid])
            .output()
            .unwrap();
        let line = String::from_utf8(found.stdout).unwrap();
        let expected = line.trim_end().rsplit(':').next().unwrap();

        assert_eq!(account_shell().as_deref(), Some(expected));
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn reads_the_shell_of_the_account_from_the_directory_service() {
        let run = |program: &str, args: &[&str]| {
            let found = std::process::Command::new(program).args(args).output().unwrap();
            String::from_utf8(found.stdout).unwrap().trim_end().to_owned()
        };
        let user = format!("/Users/{}", run("/usr/bin/id", &["-un"]));
        let line = run("/usr/bin/dscl", &[".", "-read", &user, "UserShell"]);
        let expected = line.strip_prefix("UserShell: ").unwrap();

        assert_eq!(account_shell().as_deref(), Some(expected));
    }

    #[test]
    fn does_not_pass_on_the_variables_of_a_claude_session() {
        for name in ["CLAUDECODE", "CLAUDE_CODE_SESSION_ID", "CLAUDE_PID", "AI_AGENT"] {
            assert!(is_session_variable(name), "{name}");
        }
        for name in [
            "CLAUDE_CODE_USE_BEDROCK",
            "CLAUDE_CODE_OAUTH_TOKEN",
            "CLAUDE_CONFIG_DIR",
            "ANTHROPIC_API_KEY",
            "PATH",
        ] {
            assert!(!is_session_variable(name), "{name}");
        }
    }
}
