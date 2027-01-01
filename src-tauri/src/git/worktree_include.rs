use std::collections::HashSet;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde::Serialize;

use crate::git::changes::git;
use crate::system::failure::Failure;
#[cfg(windows)]
use crate::windows::files::links::copy_link;

const INCLUDE_FILE: &str = ".worktreeinclude";
const IGNORED_FILES: [&str; 4] = ["ls-files", "-z", "--others", "--ignored"];

#[derive(Debug, PartialEq, Serialize)]
pub struct NotCopied {
    path: String,
    cause: Failure,
}

pub fn copy_included(program: &str, original: &Path, worktree: &Path) -> Vec<NotCopied> {
    let files = match included(program, original) {
        Ok(files) => files,
        Err(cause) => {
            return vec![NotCopied {
                path: INCLUDE_FILE.to_owned(),
                cause,
            }];
        }
    };
    files
        .into_iter()
        .filter_map(|file| {
            let cause = copy(original, worktree, &file).err()?;
            Some(NotCopied {
                path: file.to_string_lossy().into_owned(),
                cause,
            })
        })
        .collect()
}

fn included(program: &str, original: &Path) -> Result<Vec<PathBuf>, Failure> {
    let patterns = original.join(INCLUDE_FILE);
    if !patterns.is_file() {
        return Ok(Vec::new());
    }
    let mut from_patterns = git(program, original);
    from_patterns.args(IGNORED_FILES).arg("--exclude-from").arg(patterns);
    let matching = listed(&mut from_patterns)?;
    if matching.is_empty() {
        return Ok(Vec::new());
    }
    let mut from_git = git(program, original);
    from_git.args(IGNORED_FILES).arg("--exclude-standard");
    let ignored: HashSet<PathBuf> = listed(&mut from_git)?.into_iter().collect();
    Ok(matching
        .into_iter()
        .filter(|file| ignored.contains(file))
        .collect())
}

fn listed(command: &mut Command) -> Result<Vec<PathBuf>, Failure> {
    let failed = |cause| Failure::GitRunFailed {
        cause: Box::new(cause),
    };
    let output = command.output().map_err(|error| failed(error.into()))?;
    if !output.status.success() {
        let errors = String::from_utf8_lossy(&output.stderr);
        return Err(failed(Failure::system(errors.trim())));
    }
    Ok(output
        .stdout
        .split(|byte| *byte == 0)
        .filter(|name| !name.is_empty())
        .map(file_path)
        .collect())
}

#[cfg(unix)]
fn file_path(name: &[u8]) -> PathBuf {
    use std::os::unix::ffi::OsStrExt;

    PathBuf::from(std::ffi::OsStr::from_bytes(name))
}

#[cfg(not(unix))]
fn file_path(name: &[u8]) -> PathBuf {
    PathBuf::from(String::from_utf8_lossy(name).into_owned())
}

fn copy(original: &Path, worktree: &Path, file: &Path) -> Result<(), Failure> {
    let mut source = original.to_path_buf();
    let mut folder = worktree.to_path_buf();
    for name in file.parent().into_iter().flat_map(Path::components) {
        source.push(name);
        folder.push(name);
        if source.symlink_metadata()?.file_type().is_symlink() {
            if folder.symlink_metadata().is_err() {
                copy_link(&source, &folder)?;
            }
            return Ok(());
        }
        match folder.symlink_metadata() {
            Ok(found) if found.is_dir() => {}
            Ok(_) => return Err(Failure::NotAFolder),
            Err(error) if error.kind() == ErrorKind::NotFound => fs::create_dir(&folder)?,
            Err(error) => return Err(error.into()),
        }
    }
    let from = original.join(file);
    let to = worktree.join(file);
    if to.symlink_metadata().is_ok() {
        return Ok(());
    }
    let kind = from.symlink_metadata()?.file_type();
    if kind.is_symlink() {
        copy_link(&from, &to)?;
    } else if kind.is_file() {
        fs::copy(&from, &to)?;
    } else {
        return Err(Failure::NotAFile);
    }
    Ok(())
}

#[cfg(unix)]
fn copy_link(from: &Path, to: &Path) -> std::io::Result<()> {
    std::os::unix::fs::symlink(fs::read_link(from)?, to)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn run(dir: &Path, args: &[&str]) {
        let output = crate::system::environment::command("git")
            .arg("-C")
            .arg(dir)
            .args(["-c", "user.email=test@example.com", "-c", "user.name=test"])
            .args(args)
            .output()
            .unwrap();
        assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    }

    fn write(root: &Path, file: &str, content: &str) {
        let path = root.join(file);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, content).unwrap();
    }

    fn repository(dir: &Path, ignored: &str) -> (PathBuf, PathBuf) {
        let [original, worktree] = ["repo", "copy"].map(|name| dir.join(name));
        fs::create_dir(&original).unwrap();
        run(&original, &["init", "-q", "-b", "main"]);
        write(&original, ".gitignore", ignored);
        run(&original, &["add", "-A"]);
        run(&original, &["commit", "-qm", "first"]);
        fs::create_dir(&worktree).unwrap();
        (original, worktree)
    }

    fn copy_all(original: &Path, worktree: &Path) -> Vec<NotCopied> {
        copy_included("git", original, worktree)
    }

    fn not_copied(path: &str, cause: Failure) -> NotCopied {
        NotCopied {
            path: path.to_owned(),
            cause,
        }
    }

    #[test]
    fn copies_nothing_without_the_include_file() {
        let dir = TemporaryDir::new();
        let (original, worktree) = repository(&dir.0, ".env\n");
        write(&original, ".env", "secret");

        assert_eq!(copy_all(&original, &worktree), []);
        assert!(!worktree.join(".env").exists());
    }

    #[test]
    fn copies_what_matches_and_is_ignored() {
        let dir = TemporaryDir::new();
        let (original, worktree) = repository(&dir.0, ".env\nlocal/\n*.key\nother.txt\n");
        write(&original, INCLUDE_FILE, ".env\nlocal/\n*.key\n!public.key\nloose.txt\n");
        let awkward = if cfg!(windows) {
            "local/'quoted' & %x% [1];.json"
        } else {
            "local/\"quoted\"\n.json"
        };
        for file in [
            ".env",
            "local/a.json",
            "local/deep/with space and ñ.json",
            awkward,
            "app/private.key",
            "public.key",
            "loose.txt",
            "other.txt",
        ] {
            write(&original, file, file);
        }

        assert_eq!(copy_all(&original, &worktree), []);
        for file in [
            ".env",
            "local/a.json",
            "local/deep/with space and ñ.json",
            awkward,
            "app/private.key",
        ] {
            assert_eq!(fs::read_to_string(worktree.join(file)).unwrap(), file, "{file}");
        }
        for file in ["public.key", "loose.txt", "other.txt"] {
            assert!(!worktree.join(file).exists(), "{file}");
        }
    }

    #[test]
    fn does_not_overwrite_what_is_already_there() {
        let dir = TemporaryDir::new();
        let (original, worktree) = repository(&dir.0, ".env\n");
        write(&original, INCLUDE_FILE, ".env\n");
        write(&original, ".env", "mine");
        write(&worktree, ".env", "of the branch");

        assert_eq!(copy_all(&original, &worktree), []);
        assert_eq!(fs::read_to_string(worktree.join(".env")).unwrap(), "of the branch");
    }

    #[test]
    fn says_what_it_could_not_copy_and_copies_the_rest() {
        let dir = TemporaryDir::new();
        let (original, worktree) = repository(&dir.0, "local/\n.env\nnested/\n");
        write(&original, INCLUDE_FILE, "local/\n.env\nnested/\n");
        write(&original, "local/a.json", "a");
        write(&original, ".env", "secret");
        fs::create_dir_all(original.join("nested")).unwrap();
        run(&original.join("nested"), &["init", "-q"]);
        write(&worktree, "local", "a file where the folder goes");

        assert_eq!(
            copy_all(&original, &worktree),
            [
                not_copied("local/a.json", Failure::NotAFolder),
                not_copied("nested/", Failure::NotAFile),
            ]
        );
        assert!(worktree.join(".env").is_file());

        assert!(matches!(
            &copy_included("nitu-missing-git", &original, &worktree)[..],
            [NotCopied { path, cause: Failure::GitRunFailed { .. } }] if path == INCLUDE_FILE
        ));
    }

    #[cfg(unix)]
    #[test]
    fn copies_links_as_links_and_writes_nothing_through_them() {
        use std::os::unix::fs::symlink;

        let dir = TemporaryDir::new();
        let (original, worktree) = repository(&dir.0, "local/\n.env\ngone\n");
        write(&original, INCLUDE_FILE, "local/\n.env\ngone\n");
        write(&original, "local/a.json", "a");
        write(&original, "local/deep/b.json", "b");
        symlink("nowhere", original.join(".env")).unwrap();
        symlink("nowhere", original.join("gone")).unwrap();
        let outside = dir.0.join("outside");
        fs::create_dir(&outside).unwrap();
        fs::create_dir(worktree.join("local")).unwrap();
        symlink(&outside, worktree.join("local").join("deep")).unwrap();
        symlink(outside.join("target"), worktree.join("gone")).unwrap();

        assert_eq!(
            copy_all(&original, &worktree),
            [not_copied("local/deep/b.json", Failure::NotAFolder)]
        );
        assert_eq!(fs::read_link(worktree.join(".env")).unwrap(), Path::new("nowhere"));
        assert_eq!(fs::read_link(worktree.join("gone")).unwrap(), outside.join("target"));
        assert!(worktree.join("local").join("a.json").is_file());
        assert_eq!(fs::read_dir(&outside).unwrap().count(), 0);
    }

    #[cfg(windows)]
    #[test]
    fn copies_a_junction_and_nothing_behind_it() {
        let dir = TemporaryDir::new();
        let [original, worktree, outside] = ["original", "worktree", "outside"].map(|name| {
            let folder = dir.0.join(name);
            fs::create_dir(&folder).unwrap();
            folder
        });
        fs::write(outside.join("a.txt"), "a").unwrap();
        crate::windows::files::links::junction(&outside, &original.join("modules")).unwrap();

        copy(&original, &worktree, Path::new("modules/a.txt")).unwrap();

        let link = worktree.join("modules");
        assert!(link.symlink_metadata().unwrap().is_symlink());
    }
}
