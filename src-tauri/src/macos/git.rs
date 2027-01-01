use std::path::{Path, PathBuf};
use std::process::Command;

use crate::system::{environment, programs};

const MISSING: &str = "/var/empty/git";

fn find(program: &str, path: &str, apple: &Path, has_tools: impl Fn() -> bool) -> PathBuf {
    if program.contains('/') {
        return program.into();
    }
    std::env::split_paths(path)
        .filter_map(|folder| programs::find(program, folder.to_str()?))
        .find(|found| found != apple || has_tools())
        .unwrap_or_else(|| MISSING.into())
}

fn with_path(program: &Path, path: &str) -> Command {
    let mut command = environment::command(program);
    command.env("PATH", path);
    command
}

#[cfg(target_os = "macos")]
pub fn command(program: &str) -> Command {
    use std::sync::{Mutex, PoisonError};
    use std::time::{Duration, Instant};

    const RETRY: Duration = Duration::from_secs(30);

    struct Search {
        program: String,
        found: PathBuf,
        path: String,
        made: Instant,
    }

    static LAST: Mutex<Option<Search>> = Mutex::new(None);

    let mut last = LAST.lock().unwrap_or_else(PoisonError::into_inner);
    let search = match last.take() {
        Some(search)
            if search.program == program
                && (search.found.is_file() || search.made.elapsed() < RETRY) =>
        {
            search
        }
        _ => {
            let path = programs::user_path();
            Search {
                program: program.to_owned(),
                found: find(program, &path, Path::new("/usr/bin/git"), has_apple_tools),
                path,
                made: Instant::now(),
            }
        }
    };
    let command = with_path(&search.found, &search.path);
    *last = Some(search);
    command
}

#[cfg(target_os = "macos")]
fn has_apple_tools() -> bool {
    environment::command("/usr/bin/xcode-select")
        .arg("-p")
        .output()
        .is_ok_and(|output| {
            let folder = String::from_utf8_lossy(&output.stdout);
            output.status.success() && Path::new(folder.trim()).join("usr/bin/git").is_file()
        })
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::io::ErrorKind;
    use std::os::unix::fs::PermissionsExt;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn script(path: &Path, content: &str) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, format!("#!/bin/sh\n{content}\n")).unwrap();
        fs::set_permissions(path, fs::Permissions::from_mode(0o755)).unwrap();
    }

    #[test]
    fn git_and_what_it_launches_are_found_in_the_path_of_the_person() {
        let dir = TemporaryDir::new();
        let bin = dir.0.join("my bin");
        script(&bin.join("git"), "git-lfs");
        script(&bin.join("git-lfs"), "echo from lfs");
        let path = format!("{}:/bin", bin.display());

        let found = find("git", &path, Path::new("/usr/bin/git"), || false);
        let output = with_path(&found, &path).output().unwrap();

        assert_eq!(found, bin.join("git"));
        assert_eq!(String::from_utf8_lossy(&output.stdout), "from lfs\n");
    }

    #[test]
    fn the_git_of_apple_is_missing_without_its_tools() {
        let dir = TemporaryDir::new();
        let [apple, other] = ["apple", "other"].map(|name| dir.0.join(name).join("git"));
        script(&apple, "exit 0");
        let folder = |git: &Path| git.parent().unwrap().display().to_string();
        let only = folder(&apple);

        assert_eq!(find("git", &only, &apple, || true), apple);
        let missing = find("git", &only, &apple, || false);
        let error = with_path(&missing, &only).output().unwrap_err();
        assert_eq!(error.kind(), ErrorKind::NotFound);

        script(&other, "exit 0");
        let both = format!("{only}:{}", folder(&other));
        assert_eq!(find("git", &both, &apple, || false), other);
    }
}
