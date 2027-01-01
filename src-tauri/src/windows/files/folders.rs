use std::ffi::OsString;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::thread;
use std::time::Duration;

use crate::git::repository::git_dir;

const CLOSING: &str = ".nitu-closing";
const ATTEMPTS: u32 = 20;
const PAUSE: Duration = Duration::from_millis(50);

pub fn is_in_use(folder: &Path) -> bool {
    recover(folder);
    let mut aside = with_suffix(folder, CLOSING);
    if aside.symlink_metadata().is_ok() {
        aside = with_suffix(folder, &format!("{CLOSING}-{}", std::process::id()));
    }
    if aside.symlink_metadata().is_ok() || fs::rename(folder, &aside).is_err() {
        return true;
    }
    !put_back(&aside, folder)
}

pub fn recover(folder: &Path) -> bool {
    if folder.symlink_metadata().is_ok() {
        return false;
    }
    let Some((parent, name)) = folder.parent().zip(folder.file_name()) else {
        return false;
    };
    let mut start = name.to_os_string();
    start.push(CLOSING);
    let start = start.to_string_lossy().into_owned();
    fs::read_dir(parent)
        .into_iter()
        .flatten()
        .flatten()
        .find(|entry| entry.file_name().to_string_lossy().starts_with(&start))
        .is_some_and(|entry| put_back(&entry.path(), folder))
}

fn with_suffix(folder: &Path, suffix: &str) -> PathBuf {
    let mut name = OsString::from(folder);
    name.push(suffix);
    PathBuf::from(name)
}

fn put_back(aside: &Path, folder: &Path) -> bool {
    (0..ATTEMPTS).any(|attempt| {
        if attempt > 0 {
            thread::sleep(PAUSE);
        }
        fs::rename(aside, folder).is_ok() || (!aside.exists() && folder.exists())
    })
}

pub fn long_paths(command: &mut Command) {
    command.args(["-c", "core.longpaths=true"]);
}

pub struct Registration(Vec<(PathBuf, Vec<u8>)>);

impl Registration {
    pub fn of(worktree: &Path) -> Self {
        let kept = git_dir(worktree)
            .and_then(|own| fs::read_dir(own).ok())
            .into_iter()
            .flatten()
            .flatten()
            .map(|entry| entry.path());
        Self(
            kept.chain([worktree.join(".git")])
                .filter_map(|path| fs::read(&path).ok().map(|content| (path, content)))
                .collect(),
        )
    }

    pub fn restore(&self) {
        for (path, content) in &self.0 {
            if path.exists() {
                continue;
            }
            if let Some(parent) = path.parent() {
                let _ = fs::create_dir_all(parent);
            }
            let _ = fs::write(path, content);
        }
    }
}
