use std::fs;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::{Duration, Instant};

use tauri::State;

use crate::failure::Failure;
use crate::pty::Terminals;
use crate::type_errors;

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
fn current_folder(process: u32) -> Option<PathBuf> {
    fs::read_link(format!("/proc/{process}/cwd")).ok()
}

#[cfg(not(target_os = "linux"))]
fn current_folder(_process: u32) -> Option<PathBuf> {
    None
}

#[cfg(target_os = "linux")]
pub(crate) fn tree(leader: u32) -> Vec<u32> {
    let processes: Vec<(u32, u32, u32)> = running()
        .filter_map(|process| {
            let stat = fs::read_to_string(format!("/proc/{process}/stat")).ok()?;
            let mut fields = stat.rsplit_once(')')?.1.split_whitespace().skip(1);
            let parent = fields.next()?.parse().ok()?;
            let session = fields.nth(1)?.parse().ok()?;
            Some((process, parent, session))
        })
        .collect();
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

#[cfg(not(target_os = "linux"))]
pub(crate) fn tree(_leader: u32) -> Vec<u32> {
    Vec::new()
}

fn is_inside(folder: &Path, process: u32) -> bool {
    current_folder(process).is_some_and(|current| current.starts_with(folder))
}

pub(crate) fn uses(folder: &Path, started_in: &Path, processes: &[u32]) -> bool {
    if cfg!(target_os = "linux") {
        processes.iter().any(|&process| is_inside(folder, process))
    } else {
        fs::canonicalize(started_in).is_ok_and(|started| started.starts_with(folder))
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

#[cfg(windows)]
fn users(folder: &Path) -> Option<Vec<String>> {
    crate::windows::folders::is_in_use(folder).then(Vec::new)
}

#[cfg(not(any(target_os = "linux", windows)))]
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

#[cfg(not(unix))]
fn kill(_process: u32) {}

#[cfg(all(test, target_os = "linux"))]
mod tests {
    use std::process::{Child, Command};

    use super::*;
    use crate::pty::Launch;
    use crate::temporary_dir::TemporaryDir;

    const SHORT: Duration = Duration::from_millis(200);

    struct Folders {
        _dir: TemporaryDir,
        worktree: PathBuf,
        other: PathBuf,
    }

    fn folders() -> Folders {
        let dir = TemporaryDir::new();
        let root = fs::canonicalize(&dir.0).unwrap();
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

    fn open(terminals: &Terminals, cwd: &Path, script: &str) -> u32 {
        let launch = Launch {
            program: Some("/bin/bash".into()),
            args: vec!["--norc".into(), "-c".into(), script.into()],
            cwd: cwd.into(),
            env: Vec::new(),
            cols: 80,
            rows: 24,
        };
        terminals.spawn(launch, |_| {}).unwrap()
    }

    fn eventually(mut check: impl FnMut() -> bool) -> bool {
        let deadline = Instant::now() + Duration::from_secs(5);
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

    #[test]
    fn closes_the_terminals_whose_current_folder_or_children_are_inside() {
        let folders = folders();
        let terminals = Terminals::default();
        let inside = folders.worktree.join("app");
        let moved = format!("cd '{}' && sleep 60", inside.display());
        let child = format!("(cd '{}' && exec sleep 60) & wait", inside.display());
        let detached = format!("(cd '{}' && exec setsid sleep 60) & wait", inside.display());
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
        let away = format!("cd '{}' && sleep 60", folders.other.display());
        let id = open(&terminals, &folders.worktree, &away);

        close(&terminals, &folders.worktree, &[id], GRACE).unwrap();

        assert!(eventually(|| terminals.processes(id).is_empty()));
    }

    #[test]
    fn says_which_other_program_keeps_the_folder() {
        let folders = folders();
        let mut outside: Child = Command::new("sleep")
            .arg("60")
            .current_dir(&folders.worktree)
            .spawn()
            .unwrap();

        let result = close(&Terminals::default(), &folders.worktree, &[], SHORT);

        let programs = vec![format!("sleep ({})", outside.id())];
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
