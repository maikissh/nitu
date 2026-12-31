use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicUsize, Ordering};
use std::sync::mpsc::{Receiver, Sender, SyncSender, channel, sync_channel};
use std::sync::{Arc, Condvar, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use portable_pty::{ChildKiller, CommandBuilder, MasterPty, PtySize, native_pty_system};

use crate::environment;
use crate::failure::Failure;
use crate::folder_use;

const READ_SIZE: usize = 16 * 1024;
const QUEUE_LENGTH: usize = 16;
const BLOCK_SIZE: usize = 64 * 1024;
const COALESCE: Duration = Duration::from_millis(4);
const MAX_UNACKED: usize = 1024 * 1024;
const CLOSE_GRACE: Duration = Duration::from_secs(2);
#[cfg(target_os = "linux")]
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
    #[cfg_attr(windows, allow(dead_code))]
    pid: u32,
    cwd: PathBuf,
    master: Mutex<Option<Box<dyn MasterPty + Send>>>,
    input: Mutex<Option<Sender<Vec<u8>>>>,
    pending_input: Arc<AtomicUsize>,
    #[cfg_attr(unix, allow(dead_code))]
    killer: Mutex<Box<dyn ChildKiller + Send + Sync>>,
    flow: Flow,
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
    if cfg!(windows) {
        "powershell.exe".into()
    } else {
        choose_shell(account_shell(), std::env::var("SHELL").ok())
    }
}

fn choose_shell(account: Option<String>, variable: Option<String>) -> String {
    [account, variable]
        .into_iter()
        .flatten()
        .find(|shell| !shell.is_empty())
        .unwrap_or_else(|| "/bin/sh".into())
}

#[cfg(target_os = "linux")]
fn account_shell() -> Option<String> {
    use std::ffi::{CStr, c_char};

    #[repr(C)]
    struct Account {
        name: *const c_char,
        password: *const c_char,
        uid: u32,
        gid: u32,
        comment: *const c_char,
        home: *const c_char,
        shell: *const c_char,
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

#[cfg(not(target_os = "linux"))]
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

        let program = launch.program.unwrap_or_else(user_shell);
        let mut command = CommandBuilder::new(&program);
        command.args(&launch.args);
        command.cwd(&launch.cwd);
        environment::restore_terminal(&mut command);
        for name in inherited_agent_variables() {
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
                folder_use::uses(folder, &session.cwd, &processes).then_some((id, processes))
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
    #[cfg(target_os = "linux")]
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
            folder: std::fs::read_link(format!("/proc/{}/cwd", self.pid))
                .ok()
                .filter(|folder| folder.is_dir()),
        }
    }

    #[cfg(not(target_os = "linux"))]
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
        crate::windows::terminal::hang_up(&self.master);
    }

    #[cfg(windows)]
    fn kill(&self) {
        crate::windows::terminal::kill(&self.killer);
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
    pub const SIGCONT: i32 = 18;

    unsafe extern "C" {
        fn kill(pid: i32, signal: i32) -> i32;
    }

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

#[cfg(all(test, target_os = "linux"))]
mod tests {
    use std::path::Path;
    use std::sync::mpsc::RecvTimeoutError;

    use super::*;
    use crate::temporary_dir::TemporaryDir;

    const WAIT: Duration = Duration::from_secs(10);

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

    fn open(cwd: &Path, script: &str) -> Opened {
        let terminals = Terminals::default();
        let (sender, output) = channel();
        let launch = Launch {
            program: Some("/bin/bash".into()),
            args: vec!["--norc".into(), "-c".into(), script.into()],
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

    fn is_running(pid: &str) -> bool {
        std::fs::read_to_string(format!("/proc/{pid}/stat"))
            .is_ok_and(|stat| !stat.rsplit_once(')').unwrap().1.starts_with(" Z"))
    }

    #[test]
    fn sends_all_the_output_before_the_exit_code() {
        let dir = TemporaryDir::new();
        let mut opened = open(&dir.0, "echo \"$TERM $GIVEN\"; exit 3");

        assert_eq!(opened.exit_code(), 3);
        assert!(String::from_utf8_lossy(&opened.text).contains("xterm-256color yes"));
        assert!(eventually(|| opened.terminals.get(opened.id).is_none()));
    }

    #[test]
    fn writes_input_and_changes_the_size() {
        let dir = TemporaryDir::new();
        let mut opened = open(&dir.0, "echo ready; read line; echo \"got $line\"; stty size");
        opened.read_until("ready");

        opened.terminals.resize(opened.id, 100, 30);
        opened.terminals.write(opened.id, b"hi\n".to_vec()).unwrap();

        assert!(opened.read_until("30 100").contains("got hi"));
    }

    #[test]
    fn stops_reading_until_the_output_is_confirmed() {
        const TOTAL: usize = 4_000_000;
        let dir = TemporaryDir::new();
        let opened = open(&dir.0, &format!("head -c {TOTAL} /dev/zero"));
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
        assert_eq!(received, TOTAL);
    }

    #[test]
    fn rejects_more_input_than_it_can_keep() {
        let dir = TemporaryDir::new();
        let opened = open(&dir.0, "sleep 30");

        let too_much = vec![b'a'; MAX_PENDING_INPUT + 1];

        assert!(opened.terminals.write(opened.id, too_much).is_err());
        assert_eq!(opened.terminals.write(999, b"a".to_vec()), Ok(()));
    }

    #[test]
    fn ends_the_background_processes_of_a_program_that_exits() {
        let dir = TemporaryDir::new();
        let mut opened = open(&dir.0, "trap '' HUP; sleep 30 & echo \"pid $!.\"");

        opened.exit_code();

        let text = String::from_utf8_lossy(&opened.text).into_owned();
        let pid = text.split("pid ").nth(1).unwrap().split('.').next().unwrap();
        assert!(eventually(|| !is_running(pid)));
    }

    #[test]
    fn closes_a_program_that_ignores_the_hang_up() {
        let dir = TemporaryDir::new();
        let mut opened = open(&dir.0, "trap '' HUP; echo ready; sleep 30");
        opened.read_until("ready");

        assert_eq!(opened.terminals.close(opened.id), Ok(()));
        opened.exit_code();
        assert_eq!(opened.terminals.close(opened.id), Ok(()));
    }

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
        let some = |shell: &str| Some(shell.to_owned());

        assert_eq!(choose_shell(some("/bin/fish"), some("/usr/bin/zsh")), "/bin/fish");
        assert_eq!(choose_shell(some(""), some("/usr/bin/zsh")), "/usr/bin/zsh");
        assert_eq!(choose_shell(None, some("/usr/bin/zsh")), "/usr/bin/zsh");
        assert_eq!(choose_shell(None, some("")), "/bin/sh");
        assert_eq!(choose_shell(None, None), "/bin/sh");
    }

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
