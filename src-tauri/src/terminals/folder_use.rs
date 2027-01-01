use std::fs;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::{Duration, Instant};

use tauri::State;

use crate::system::failure::Failure;
use crate::terminals::pty::Terminals;
use crate::language::type_errors;

const GRACE: Duration = Duration::from_secs(3);
const WAIT_STEP: Duration = Duration::from_millis(50);

#[tauri::command]
pub async fn terminals_in_folder(
    terminals: State<'_, Terminals>,
    folder: PathBuf,
) -> Result<Vec<u32>, Failure> {
    let terminals = terminals.inner().clone();
    type_errors::in_background(move || {
        let Ok(folder) = fs::canonicalize(folder) else {
            return Ok(Vec::new());
        };
        Ok(terminals.using(&folder).into_iter().map(|(id, _)| id).collect())
    })
    .await
}

#[tauri::command]
pub async fn close_folder_processes(
    terminals: State<'_, Terminals>,
    folder: PathBuf,
    ids: Vec<u32>,
) -> Result<(), Failure> {
    let terminals = terminals.inner().clone();
    type_errors::in_background(move || close(&terminals, &folder, &ids, GRACE)).await
}

fn close(
    terminals: &Terminals,
    folder: &Path,
    ids: &[u32],
    grace: Duration,
) -> Result<(), Failure> {
    let Ok(folder) = fs::canonicalize(folder) else {
        return Ok(());
    };
    let mut found = terminals.using(&folder);
    for &id in ids {
        if !found.iter().any(|(other, _)| *other == id) {
            found.push((id, terminals.processes(id)));
        }
    }
    let closed: Vec<Result<(), Failure>> = thread::scope(|scope| {
        let closing: Vec<_> = found
            .iter()
            .map(|(id, _)| scope.spawn(|| terminals.close(*id)))
            .collect();
        closing
            .into_iter()
            .map(|thread| thread.join().unwrap_or(Err(Failure::ProcessNotEnded)))
            .collect()
    });
    for (_, processes) in &found {
        for &process in processes {
            if is_inside(&folder, process) {
                kill(process);
            }
        }
    }
    closed.into_iter().collect::<Result<(), Failure>>()?;
    wait_until_free(&folder, grace)
}

fn wait_until_free(folder: &Path, grace: Duration) -> Result<(), Failure> {
    let deadline = Instant::now() + grace;
    loop {
        let Some(programs) = users(folder) else {
            return Ok(());
        };
        if Instant::now() >= deadline {
            return Err(Failure::FolderInUse { programs });
        }
        thread::sleep(WAIT_STEP);
    }
}

#[cfg(target_os = "linux")]
fn running() -> impl Iterator<Item = u32> {
    fs::read_dir("/proc")
        .into_iter()
        .flatten()
        .filter_map(|entry| entry.ok()?.file_name().to_str()?.parse().ok())
}

#[cfg(target_os = "linux")]
pub(crate) fn current_folder(process: u32) -> Option<PathBuf> {
    fs::read_link(format!("/proc/{process}/cwd")).ok()
}

#[cfg(target_os = "macos")]
pub(crate) use crate::macos::processes::current_folder;

#[cfg(not(any(target_os = "linux", target_os = "macos")))]
pub(crate) fn current_folder(_process: u32) -> Option<PathBuf> {
    None
}

#[cfg(target_os = "linux")]
fn family() -> Vec<(u32, u32, u32)> {
    running()
        .filter_map(|process| {
            let stat = fs::read_to_string(format!("/proc/{process}/stat")).ok()?;
            let mut fields = stat.rsplit_once(')')?.1.split_whitespace().skip(1);
            let parent = fields.next()?.parse().ok()?;
            let session = fields.nth(1)?.parse().ok()?;
            Some((process, parent, session))
        })
        .collect()
}

#[cfg(target_os = "macos")]
fn family() -> Vec<(u32, u32, u32)> {
    crate::macos::processes::running()
        .into_iter()
        .map(|process| (process.id, process.parent, process.session))
        .collect()
}

#[cfg(any(target_os = "linux", target_os = "macos"))]
pub(crate) fn tree(leader: u32) -> Vec<u32> {
    let processes = family();
    let mut tree: Vec<u32> = processes
        .iter()
        .filter(|(_, _, session)| *session == leader)
        .map(|(process, _, _)| *process)
        .collect();
    let mut next = 0;
    while next < tree.len() {
        for (process, parent, _) in &processes {
            if *parent == tree[next] && !tree.contains(process) {
                tree.push(*process);
            }
        }
        next += 1;
    }
    tree
}

#[cfg(windows)]
pub(crate) use crate::windows::system::processes::tree;

#[cfg(not(any(target_os = "linux", target_os = "macos", windows)))]
pub(crate) fn tree(_leader: u32) -> Vec<u32> {
    Vec::new()
}

fn is_inside(folder: &Path, process: u32) -> bool {
    current_folder(process).is_some_and(|current| current.starts_with(folder))
}

pub(crate) fn uses(
    folder: &Path,
    started_in: &Path,
    told: Option<&Path>,
    processes: &[u32],
) -> bool {
    if cfg!(any(target_os = "linux", target_os = "macos")) {
        processes.iter().any(|&process| is_inside(folder, process))
    } else {
        [Some(started_in), told]
            .into_iter()
            .flatten()
            .any(|used| fs::canonicalize(used).is_ok_and(|used| used.starts_with(folder)))
    }
}

#[cfg(target_os = "linux")]
fn users(folder: &Path) -> Option<Vec<String>> {
    let own = std::process::id();
    let programs: Vec<String> = running()
        .filter(|&process| process != own && is_inside(folder, process))
        .map(|process| {
            let name = fs::read_to_string(format!("/proc/{process}/comm")).unwrap_or_default();
            format!("{} ({process})", name.trim_end())
        })
        .collect();
    (!programs.is_empty()).then_some(programs)
}

#[cfg(target_os = "macos")]
fn users(folder: &Path) -> Option<Vec<String>> {
    let own = std::process::id();
    let programs: Vec<String> = crate::macos::processes::running()
        .into_iter()
        .filter(|process| process.id != own && is_inside(folder, process.id))
        .map(|process| format!("{} ({})", process.name, process.id))
        .collect();
    (!programs.is_empty()).then_some(programs)
}

#[cfg(windows)]
fn users(folder: &Path) -> Option<Vec<String>> {
    crate::windows::files::folders::is_in_use(folder).then(Vec::new)
}

#[cfg(not(any(target_os = "linux", target_os = "macos", windows)))]
fn users(_folder: &Path) -> Option<Vec<String>> {
    None
}

#[cfg(unix)]
fn kill(process: u32) {
    unsafe extern "C" {
        fn kill(pid: i32, signal: i32) -> i32;
    }
    const SIGKILL: i32 = 9;
    if process > 1 {
        unsafe { kill(process.cast_signed(), SIGKILL) };
    }
}

#[cfg(windows)]
use crate::windows::system::processes::kill;

#[cfg(not(any(unix, windows)))]
fn kill(_process: u32) {}

#[cfg(all(test, any(target_os = "linux", target_os = "macos", windows)))]
mod tests {
    use std::io::Read;
    use std::process::{Child, Command, Stdio};

    use super::*;
    use crate::terminals::pty::Launch;
    use crate::system::temporary_dir::TemporaryDir;

    const SHORT: Duration = Duration::from_millis(200);

    struct Folders {
        _dir: TemporaryDir,
        worktree: PathBuf,
        other: PathBuf,
    }

    fn folders() -> Folders {
        let dir = TemporaryDir::new();
        let root = dir.0.clone();
        let worktree = root.join("worktree");
        let other = root.join("worktree-other");
        fs::create_dir_all(worktree.join("app")).unwrap();
        fs::create_dir_all(&other).unwrap();
        Folders {
            _dir: dir,
            worktree,
            other,
        }
    }

    #[cfg(unix)]
    fn shell(script: &str) -> (&'static str, Vec<String>) {
        ("/bin/bash", ["--norc", "-c", script].map(str::to_owned).into())
    }

    #[cfg(windows)]
    fn shell(script: &str) -> (&'static str, Vec<String>) {
        let [stay, command, report] = crate::windows::terminals::shell::arguments();
        let script = format!("{report}; {script}");
        ("powershell.exe", vec!["-NoProfile".to_owned(), stay, command, script])
    }

    fn open(terminals: &Terminals, cwd: &Path, script: &str) -> u32 {
        let (program, args) = shell(script);
        let launch = Launch {
            program: Some(program.into()),
            args,
            cwd: cwd.into(),
            env: Vec::new(),
            cols: 80,
            rows: 24,
        };
        let id = terminals.spawn(launch, |_| {}).unwrap();
        if cfg!(windows) {
            terminals.write(id, b"\x1b[1;1R".to_vec()).unwrap();
        }
        id
    }

    fn eventually(mut check: impl FnMut() -> bool) -> bool {
        let deadline = Instant::now() + Duration::from_secs(30);
        while !check() {
            if Instant::now() >= deadline {
                return false;
            }
            thread::sleep(WAIT_STEP);
        }
        true
    }

    fn ids(terminals: &Terminals, folder: &Path) -> Vec<u32> {
        let mut ids: Vec<u32> = terminals.using(folder).into_iter().map(|(id, _)| id).collect();
        ids.sort_unstable();
        ids
    }

    #[cfg(windows)]
    #[test]
    fn closes_the_terminals_that_are_or_started_inside() {
        let folders = folders();
        let terminals = Terminals::default();
        let inside = folders.worktree.join("app");
        let moved = |to: &Path| format!("Set-Location '{}'", to.display());
        let entered = open(&terminals, &folders.other, &moved(&inside));
        let left = open(&terminals, &folders.worktree, &moved(&folders.other));
        let apart = open(&terminals, &folders.other, &moved(&folders.other));
        let folder = fs::canonicalize(&folders.worktree).unwrap();

        let mut wanted = vec![entered, left];
        wanted.sort_unstable();
        eventually(|| ids(&terminals, &folder) == wanted);
        assert_eq!(ids(&terminals, &folder), wanted, "entered {entered}, left {left}, apart {apart}");
        close(&terminals, &folders.worktree, &[], GRACE).unwrap();

        assert_eq!(users(&folders.worktree), None);
        assert!(eventually(|| terminals.processes(entered).is_empty()));
        assert!(eventually(|| terminals.processes(left).is_empty()));
        assert!(!terminals.processes(apart).is_empty());
        terminals.close_all();
    }

    #[cfg(unix)]
    #[test]
    fn closes_the_terminals_whose_current_folder_or_children_are_inside() {
        let folders = folders();
        let terminals = Terminals::default();
        let inside = folders.worktree.join("app");
        let moved = format!("cd '{}' && sleep 60", inside.display());
        let child = format!("(cd '{}' && exec sleep 60) & wait", inside.display());
        // macOS no trae la orden `setsid`.
        let detached = format!(
            "(cd '{}' && exec perl -MPOSIX -e 'setsid; exec @ARGV' sleep 60) & wait",
            inside.display()
        );
        let entered = open(&terminals, &folders.other, &moved);
        let parent = open(&terminals, &folders.other, &child);
        let daemon = open(&terminals, &folders.other, &detached);
        let left = open(
            &terminals,
            &folders.worktree,
            &format!("cd '{}' && sleep 60", folders.other.display()),
        );
        let apart = open(&terminals, &folders.other, "sleep 60");

        let mut wanted = vec![entered, parent, daemon];
        wanted.sort_unstable();
        assert!(eventually(|| ids(&terminals, &folders.worktree) == wanted));
        close(&terminals, &folders.worktree, &[], GRACE).unwrap();

        assert_eq!(users(&folders.worktree), None);
        assert!(eventually(|| terminals.processes(entered).is_empty()));
        assert!(!terminals.processes(left).is_empty());
        assert!(!terminals.processes(apart).is_empty());
        terminals.close_all();
    }

    #[test]
    fn closes_the_given_terminals_although_they_left_the_folder() {
        let folders = folders();
        let terminals = Terminals::default();
        let away = if cfg!(windows) {
            format!("Set-Location '{}'", folders.other.display())
        } else {
            format!("cd '{}' && sleep 60", folders.other.display())
        };
        let id = open(&terminals, &folders.worktree, &away);

        close(&terminals, &folders.worktree, &[id], GRACE).unwrap();

        assert!(eventually(|| terminals.processes(id).is_empty()));
    }

    #[test]
    fn says_which_other_program_keeps_the_folder() {
        let folders = folders();
        let (program, args): (&str, &[&str]) = if cfg!(windows) {
            ("ping", &["-n", "60", "127.0.0.1"])
        } else {
            ("sleep", &["60"])
        };
        let mut outside: Child = Command::new(program)
            .args(args)
            .current_dir(&folders.worktree)
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        if cfg!(windows) {
            outside.stdout.as_mut().unwrap().read_exact(&mut [0]).unwrap();
        }

        let result = close(&Terminals::default(), &folders.worktree, &[], SHORT);

        let programs = if cfg!(windows) {
            Vec::new()
        } else {
            vec![format!("sleep ({})", outside.id())]
        };
        assert_eq!(result, Err(Failure::FolderInUse { programs }));
        assert!(outside.try_wait().unwrap().is_none());
        outside.kill().unwrap();
        outside.wait().unwrap();
        assert_eq!(close(&Terminals::default(), &folders.worktree, &[], SHORT), Ok(()));
    }

    #[test]
    fn has_nothing_to_close_in_a_folder_that_is_gone() {
        let folders = folders();

        let gone = folders.worktree.join("gone");

        assert_eq!(close(&Terminals::default(), &gone, &[], SHORT), Ok(()));
    }
}
