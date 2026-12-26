use std::path::{Path, PathBuf};
use std::process::Command;

use serde::Serialize;

use crate::repository::repository_root;

#[derive(Debug, PartialEq, Serialize)]
pub struct GitChange {
    path: String,
    kind: &'static str,
}

#[tauri::command(async)]
pub fn git_changes(path: PathBuf) -> Result<Vec<GitChange>, String> {
    let Some(root) = repository_root(&path) else {
        return Ok(Vec::new());
    };
    let mut command = Command::new("git");
    command
        .arg("-C")
        .arg(root)
        .args(["-c", "core.fsmonitor=false", "--no-optional-locks"])
        .args(["status", "--porcelain=v1", "-z", "--untracked-files=normal"]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000);
    }
    let output = command
        .output()
        .map_err(|error| format!("No se ha podido ejecutar git: {error}"))?;
    if !output.status.success() {
        return Err("git no ha podido leer los cambios".to_owned());
    }
    Ok(parse(root, &String::from_utf8_lossy(&output.stdout)))
}

fn parse(root: &Path, status: &str) -> Vec<GitChange> {
    let mut entries = status.split('\0');
    let mut changes = Vec::new();
    while let Some(entry) = entries.next() {
        let (Some(code), Some(relative)) = (entry.get(..2), entry.get(3..)) else {
            continue;
        };
        if code.contains(['R', 'C']) {
            entries.next();
        }
        let kind = if code == "??" || code.starts_with('A') {
            "new"
        } else if code.contains('D') {
            "deleted"
        } else {
            "modified"
        };
        let path: PathBuf = root.join(relative).components().collect();
        changes.push(GitChange {
            path: path.to_string_lossy().into_owned(),
            kind,
        });
    }
    changes
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::temporary_dir::TemporaryDir;

    fn git(dir: &Path, args: &[&str]) {
        let status = Command::new("git").arg("-C").arg(dir).args(args).output().unwrap();
        assert!(status.status.success());
    }

    fn change(dir: &Path, name: &str, kind: &'static str) -> GitChange {
        let path: PathBuf = dir.join(name).components().collect();
        GitChange {
            path: path.to_string_lossy().into_owned(),
            kind,
        }
    }

    #[test]
    fn reports_modified_and_new_files_but_not_the_ignored_ones() {
        let dir = TemporaryDir::new();
        git(&dir.0, &["init", "-q"]);
        git(&dir.0, &["config", "user.email", "test@example.com"]);
        git(&dir.0, &["config", "user.name", "test"]);
        fs::write(dir.0.join("a.txt"), "a").unwrap();
        fs::write(dir.0.join(".gitignore"), "skip.txt\n").unwrap();
        git(&dir.0, &["add", "."]);
        git(&dir.0, &["commit", "-qm", "first"]);
        fs::write(dir.0.join("a.txt"), "changed").unwrap();
        fs::create_dir(dir.0.join("new")).unwrap();
        fs::write(dir.0.join("new").join("b.txt"), "b").unwrap();
        fs::write(dir.0.join("skip.txt"), "x").unwrap();

        assert_eq!(
            git_changes(dir.0.clone()).unwrap(),
            vec![change(&dir.0, "a.txt", "modified"), change(&dir.0, "new", "new")]
        );
    }

    #[test]
    fn skips_the_previous_name_of_a_renamed_file() {
        let root = Path::new("/code");

        assert_eq!(
            parse(root, "R  new name.txt\0old.txt\0 D gone.txt\0"),
            vec![
                change(root, "new name.txt", "modified"),
                change(root, "gone.txt", "deleted")
            ]
        );
    }

    #[test]
    fn has_no_changes_outside_a_repository() {
        let dir = TemporaryDir::new();

        assert_eq!(git_changes(dir.0.clone()).unwrap(), Vec::new());
    }
}
