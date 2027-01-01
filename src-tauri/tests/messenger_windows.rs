#![cfg(windows)]

use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{Ipv4Addr, TcpListener};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

use nitu_lib::agents::{codex_hooks, hook_messenger, launch_hooks};

const ANSWER_DELAY: Duration = Duration::from_millis(700);
const GUI_SUBSYSTEM: u16 = 2;

struct Folder(PathBuf);

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn without_console(folder: &Path) -> PathBuf {
    let mut bytes = fs::read(env!("CARGO_BIN_EXE_nitu-dev")).unwrap();
    let header = u32::from_le_bytes(bytes[0x3c..0x40].try_into().unwrap()) as usize;
    let subsystem = header + 92;
    bytes[subsystem..subsystem + 2].copy_from_slice(&GUI_SUBSYSTEM.to_le_bytes());
    let program = folder.join("nitu.exe");
    fs::write(&program, bytes).unwrap();
    program
}

fn git_bash() -> Option<PathBuf> {
    let output = Command::new("git").arg("--exec-path").output().ok()?;
    let exec = PathBuf::from(String::from_utf8_lossy(&output.stdout).trim());
    exec.ancestors().map(|folder| folder.join("usr/bin/bash.exe")).find(|bash| bash.is_file())
}

fn received(mut command: Command, program: &Path, input: &[u8]) -> (Vec<u8>, Duration) {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
    let address = format!("{}/hook/1", listener.local_addr().unwrap());
    let server = thread::spawn(move || {
        let (stream, _) = listener.accept().unwrap();
        let mut reader = BufReader::new(&stream);
        let mut length = 0;
        let mut line = String::new();
        while reader.read_line(&mut line).unwrap() > 2 {
            if let Some(value) = line.strip_prefix("Content-Length:") {
                length = value.trim().parse().unwrap();
            }
            line.clear();
        }
        let mut body = vec![0; length];
        reader.read_exact(&mut body).unwrap();
        thread::sleep(ANSWER_DELAY);
        (&stream).write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n").unwrap();
        body
    });
    let started = Instant::now();
    let mut child = command
        .env(hook_messenger::PROGRAM, program)
        .env(hook_messenger::ADDRESS, address)
        .env(hook_messenger::AUTH, "key")
        .env(hook_messenger::AGENT, "grok")
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .spawn()
        .unwrap();
    child.stdin.take().unwrap().write_all(input).unwrap();
    assert!(child.wait().unwrap().success());
    let waited = started.elapsed();
    (server.join().unwrap(), waited)
}

fn command(program: impl AsRef<std::ffi::OsStr>, args: &[&str]) -> Command {
    let mut command = Command::new(program);
    command.args(args);
    command
}

#[test]
fn receives_the_whole_input_and_is_waited_for_from_every_console() {
    let folder = Folder(std::env::temp_dir().join(format!("nitu con espacios ñ {}", std::process::id())));
    fs::create_dir_all(&folder.0).unwrap();
    let program = without_console(&folder.0);
    let input = format!("{{\"prompt\":\"{}\"}}", "canción, pingüino y €\\n".repeat(5000));
    let powershell = launch_hooks::messenger_command(true);
    let grok = launch_hooks::grok_settings();
    let owner = grok["hooks"]["Stop"][0]["hooks"][0]["command"].as_str().unwrap();
    let args = codex_hooks::args();
    let codex = args[1].split("commandWindows='").nth(1).unwrap().split('\'').next().unwrap();
    let mut cmd = command("cmd.exe", &["/d", "/s", "/c"]);
    std::os::windows::process::CommandExt::raw_arg(&mut cmd, r#"""%NITU_HOOK_PROGRAM%" --nitu-hook""#);
    let mut callers = vec![
        ("direct", command(&program, &[hook_messenger::ARGUMENT])),
        ("cmd", cmd),
        ("cmd with an encoded command", command("cmd.exe", &["/d", "/c", codex])),
        ("PowerShell", command("powershell.exe", &["-NoProfile", "-Command", &powershell])),
        ("PowerShell for its owner", command("powershell.exe", &["-NoProfile", "-Command", owner])),
        ("PowerShell with an encoded command", command("powershell.exe", &["-NoProfile", "-Command", codex])),
    ];
    if Command::new("pwsh.exe").args(["-NoProfile", "-Command", "exit"]).status().is_ok() {
        callers.push(("PowerShell 7", command("pwsh.exe", &["-NoProfile", "-Command", &powershell])));
    }
    if let Some(bash) = git_bash() {
        callers.push(("Git Bash", command(bash, &["-c", codex_hooks::COMMAND])));
    }

    for (name, caller) in callers {
        let (body, waited) = received(caller, &program, input.as_bytes());
        assert!(body == input.as_bytes(), "{name} passed {} of {} bytes", body.len(), input.len());
        assert!(waited >= ANSWER_DELAY, "{name} did not wait");
    }
}
