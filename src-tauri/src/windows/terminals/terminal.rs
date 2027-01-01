use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use portable_pty::{ChildKiller, MasterPty};

use crate::windows::system::job::Job;

const WAIT_STEP: Duration = Duration::from_millis(20);

pub fn hang_up(master: &Mutex<Option<Box<dyn MasterPty + Send>>>) {
    let master = master.lock().unwrap().take();
    drop(master);
}

pub fn kill(job: Option<&Job>, killer: &Mutex<Box<dyn ChildKiller + Send + Sync>>) {
    if let Some(job) = job {
        job.end();
    }
    let _ = killer.lock().unwrap().kill();
}

pub fn end_left_over(job: Option<&Job>, grace: Duration) {
    let Some(job) = job else {
        return;
    };
    let deadline = Instant::now() + grace;
    while !job.is_empty() && Instant::now() < deadline {
        thread::sleep(WAIT_STEP);
    }
    job.end();
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;
    use std::process::{Command, Stdio};
    use std::sync::mpsc::{Receiver, channel};

    use super::*;
    use crate::system::programs;
    use crate::terminals::pty::{Launch, Output, Terminals};
    use crate::system::temporary_dir::TemporaryDir;
    use crate::language::type_errors::{Group, kill_tree};
    use crate::windows::system::processes;

    const WAIT: Duration = Duration::from_secs(30);
    const CURSOR_POSITION: &[u8] = b"\x1b[1;1R";
    const BACKGROUND: &str = "$p = Start-Process ping -ArgumentList '-n','60','127.0.0.1' \
                              -WindowStyle Hidden -PassThru; Write-Output \"pid=$($p.Id)=\"";

    fn open(cwd: &Path, program: &str, args: Vec<String>) -> (Terminals, u32, Receiver<Output>) {
        open_with(cwd, program, args, Vec::new())
    }

    fn open_with(
        cwd: &Path,
        program: &str,
        args: Vec<String>,
        env: Vec<(String, String)>,
    ) -> (Terminals, u32, Receiver<Output>) {
        let terminals = Terminals::default();
        let (sender, output) = channel();
        let launch = Launch {
            program: Some(program.into()),
            args,
            cwd: cwd.into(),
            env,
            cols: 120,
            rows: 24,
        };
        let id = terminals
            .spawn(launch, move |message| {
                let _ = sender.send(message);
            })
            .unwrap();
        terminals.write(id, CURSOR_POSITION.to_vec()).unwrap();
        (terminals, id, output)
    }

    fn powershell(cwd: &Path, script: &str) -> (Terminals, u32, Receiver<Output>) {
        let args = ["-NoProfile", "-Command", script].map(str::to_owned);
        open(cwd, "powershell.exe", args.into())
    }

    fn background_process(output: &Receiver<Output>) -> u32 {
        let mut text = String::new();
        loop {
            if let Output::Data(bytes) = output.recv_timeout(WAIT).unwrap() {
                text.push_str(&String::from_utf8_lossy(&bytes));
            }
            let found = text
                .split_once("pid=")
                .and_then(|(_, rest)| rest.split_once('='))
                .and_then(|(id, _)| id.parse().ok());
            if let Some(id) = found {
                return id;
            }
        }
    }

    fn eventually(mut check: impl FnMut() -> bool) -> bool {
        let deadline = Instant::now() + WAIT;
        while !check() {
            if Instant::now() >= deadline {
                return false;
            }
            thread::sleep(WAIT_STEP);
        }
        true
    }

    fn is_gone(process: u32) -> bool {
        eventually(|| processes::tree(process).is_empty())
    }

    #[test]
    fn ends_a_background_process_when_the_terminal_is_closed() {
        let dir = TemporaryDir::new();
        let script = format!("{BACKGROUND}; Start-Sleep 60");
        let (terminals, id, output) = powershell(&dir.0, &script);
        let background = background_process(&output);

        terminals.close(id).unwrap();

        assert!(is_gone(background));
    }

    #[test]
    fn ends_a_background_process_when_the_program_exits_by_itself() {
        let dir = TemporaryDir::new();
        let (_terminals, _, output) = powershell(&dir.0, BACKGROUND);
        let background = background_process(&output);

        assert!(is_gone(background));
    }

    #[test]
    fn ends_what_a_cmd_script_started_and_says_what_runs() {
        let dir = TemporaryDir::new();
        let script = dir.0.join("my agent.cmd");
        fs::write(&script, "@ping -n 60 127.0.0.1 >nul\r\n").unwrap();
        let line = programs::command_line(&script, Vec::new()).unwrap();
        let (terminals, id, _output) = open_with(&dir.0, &line.program, line.args, line.env);
        let running = |terminals: &Terminals| {
            terminals.state(id).program.is_some_and(|line| line.contains("127.0.0.1"))
        };
        assert!(eventually(|| running(&terminals)));
        let tree = terminals.processes(id);
        assert!(tree.len() > 1);

        terminals.close(id).unwrap();

        assert!(tree.into_iter().all(is_gone));
    }

    #[test]
    fn ends_the_whole_tree_of_a_program_without_a_terminal() {
        let mut command = Command::new("cmd");
        command.args(["/d", "/c", "ping -n 60 127.0.0.1"]).stdout(Stdio::null());
        let child = Group::spawn(&mut command).unwrap();
        let leader = child.id();
        assert!(eventually(|| processes::tree(leader).len() > 1));
        let tree = processes::tree(leader);

        kill_tree(child);

        assert!(tree.into_iter().all(is_gone));
    }
}
