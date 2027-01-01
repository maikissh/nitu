use std::fs::{self, DirEntry};
use std::io;
use std::path::{Path, PathBuf};

use ignore::gitignore::gitconfig_excludes_path;
use serde::Serialize;

use crate::system::failure::Failure;
use crate::git::repository::{current_branch, IgnoreRules, repository_root};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderEntry {
    name: String,
    path: String,
    is_folder: bool,
    ignored: bool,
    empty: bool,
}

#[tauri::command(async)]
pub fn list_folder(path: PathBuf) -> Result<Vec<FolderEntry>, Failure> {
    list(&path, gitconfig_excludes_path().as_deref()).map_err(|error| describe(&error))
}

#[tauri::command(async)]
pub fn folder_exists(path: PathBuf) -> bool {
    exists(&path)
}

#[tauri::command(async)]
pub fn git_branch(path: PathBuf) -> Option<String> {
    current_branch(&path)
}

#[tauri::command(async)]
pub fn is_git_repository(path: PathBuf) -> bool {
    is_in_repository(&path)
}

fn list(folder: &Path, global: Option<&Path>) -> io::Result<Vec<FolderEntry>> {
    let folder: PathBuf = folder.components().collect();
    let entries = fs::read_dir(&folder)?;
    let rules = IgnoreRules::for_folder(&folder, global);
    Ok(entries
        .filter_map(Result::ok)
        .filter(|entry| entry.file_name() != ".git")
        .map(|entry| folder_entry(&entry, &rules))
        .collect())
}

fn folder_entry(entry: &DirEntry, rules: &IgnoreRules) -> FolderEntry {
    let path = entry.path();
    let file_type = entry.file_type().ok();
    let is_real_folder = file_type.is_some_and(|kind| kind.is_dir());
    let is_link = file_type.is_some_and(|kind| kind.is_symlink());
    let is_folder = is_real_folder || (is_link && path.is_dir());
    FolderEntry {
        name: entry.file_name().to_string_lossy().into_owned(),
        is_folder,
        empty: is_folder && is_empty(&path),
        ignored: rules.is_ignored(&path, is_real_folder),
        path: path.to_string_lossy().into_owned(),
    }
}

fn is_empty(folder: &Path) -> bool {
    fs::read_dir(folder).is_ok_and(|mut entries| {
        !entries.any(|entry| entry.is_ok_and(|entry| entry.file_name() != ".git"))
    })
}

pub(crate) fn real(path: &Path) -> io::Result<PathBuf> {
    let real = fs::canonicalize(path)?;
    #[cfg(windows)]
    let real = crate::windows::files::paths::plain(real);
    Ok(real)
}

pub(crate) fn exists(path: &Path) -> bool {
    match fs::metadata(path) {
        Ok(metadata) => metadata.is_dir(),
        Err(error) => error.kind() == io::ErrorKind::PermissionDenied,
    }
}

fn is_in_repository(folder: &Path) -> bool {
    folder.is_dir() && repository_root(folder).is_some()
}

pub(crate) fn describe(error: &io::Error) -> Failure {
    match error.kind() {
        io::ErrorKind::NotFound => Failure::FolderMissing,
        io::ErrorKind::PermissionDenied => Failure::ReadFolderDenied,
        io::ErrorKind::NotADirectory => Failure::NotAFolder,
        _ => Failure::ReadFolderFailed {
            cause: Box::new(Failure::system(error)),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    #[test]
    fn knows_which_folders_are_empty() {
        let dir = TemporaryDir::new();
        fs::create_dir_all(dir.0.join("empty")).unwrap();
        fs::create_dir_all(dir.0.join("repo/.git")).unwrap();
        fs::create_dir_all(dir.0.join("full/inside")).unwrap();

        let mut found: Vec<_> = list(&dir.0, None)
            .unwrap()
            .into_iter()
            .map(|entry| (entry.name, entry.empty))
            .collect();
        found.sort();

        let expected = [("empty", true), ("full", false), ("repo", true)];
        assert_eq!(found, expected.map(|(name, empty)| (name.to_owned(), empty)));
    }

    fn folder(dir: &Path, name: &str) -> PathBuf {
        let path = dir.join(name);
        fs::create_dir_all(&path).unwrap();
        path
    }

    fn file(dir: &Path, name: &str, contents: &str) {
        let path = dir.join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, contents).unwrap();
    }

    fn names(folder: &Path, global: Option<&Path>, ignored: bool) -> Vec<String> {
        let mut names: Vec<String> = list(folder, global)
            .unwrap()
            .into_iter()
            .filter(|entry| entry.ignored == ignored)
            .map(|entry| entry.name)
            .collect();
        names.sort();
        names
    }

    #[test]
    fn lists_a_repository_marking_what_git_ignores_and_hiding_the_git_folder() {
        let dir = TemporaryDir::new();
        folder(&dir.0, ".git");
        folder(&dir.0, "node_modules");
        folder(&dir.0, "src");
        file(&dir.0, ".gitignore", "node_modules/\n*.log\n");
        file(&dir.0, "debug.log", "");

        assert!(is_in_repository(&dir.0));
        assert_eq!(names(&dir.0, None, true), ["debug.log", "node_modules"]);
        assert_eq!(names(&dir.0, None, false), [".gitignore", "src"]);
    }

    #[test]
    fn describes_each_entry() {
        let dir = TemporaryDir::new();
        folder(&dir.0, "src");

        let entries = list(&dir.0, None).unwrap();

        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].name, "src");
        assert_eq!(Path::new(&entries[0].path), dir.0.join("src"));
        assert!(entries[0].is_folder);
    }

    #[test]
    fn applies_the_rules_of_the_repository_to_a_subfolder() {
        let dir = TemporaryDir::new();
        folder(&dir.0, ".git");
        file(&dir.0, ".gitignore", "*.log\n/app/secret\n");
        file(&dir.0, ".git/info/exclude", "local\n");
        file(&dir.0, "global", "*.swp\n");
        let app = folder(&dir.0, "app");
        for name in ["a.log", "secret", "local", "a.swp", "main.ts"] {
            file(&app, name, "");
        }
        let global = dir.0.join("global");

        assert!(is_in_repository(&app));
        assert_eq!(
            names(&app, Some(&global), true),
            ["a.log", "a.swp", "local", "secret"]
        );
        assert_eq!(names(&app, Some(&global), false), ["main.ts"]);
    }

    #[cfg(windows)]
    #[test]
    fn ignores_the_same_as_git_whatever_the_capitals_and_the_line_endings() {
        let dir = TemporaryDir::new();
        let git = |args: &[&str]| {
            crate::system::environment::command("git")
                .arg("-C")
                .arg(&dir.0)
                .args(args)
                .output()
                .unwrap()
        };
        assert!(git(&["init", "-q"]).status.success());
        file(&dir.0, ".gitignore", "\u{feff}Dist/\r\n*.LOG\r\n!Keep.log\r\n/Año.txt\r\n");
        for name in ["dist/a", "x.log", "KEEP.LOG", "año.txt", "main.ts"] {
            file(&dir.0, name, "");
        }

        let ignored = names(&dir.0, None, true);

        assert_eq!(ignored, ["año.txt", "dist", "x.log"]);
        for name in [".gitignore", "dist", "x.log", "KEEP.LOG", "año.txt", "main.ts"] {
            let found = git(&["check-ignore", "-q", "--", name]).status.success();
            assert_eq!(found, ignored.iter().any(|other| other == name), "{name}");
        }
    }

    #[test]
    fn marks_everything_inside_an_ignored_folder() {
        let dir = TemporaryDir::new();
        folder(&dir.0, ".git");
        file(&dir.0, ".gitignore", "dist/\n");
        file(&dir.0, "dist/web/index.html", "");
        file(&dir.0, "dist/.gitignore", "!web\n");

        assert_eq!(names(&dir.0.join("dist"), None, true), [".gitignore", "web"]);
        assert_eq!(names(&dir.0.join("dist/web"), None, true), ["index.html"]);
    }

    #[test]
    fn lets_a_nested_gitignore_override_the_ones_above() {
        let dir = TemporaryDir::new();
        folder(&dir.0, ".git");
        file(&dir.0, ".gitignore", "*.env\n");
        let app = folder(&dir.0, "app");
        file(&app, ".gitignore", "!example.env\nbuild\n");
        for name in ["example.env", "local.env", "build"] {
            file(&app, name, "");
        }
        file(&dir.0, "build", "");

        assert_eq!(names(&app, None, true), ["build", "local.env"]);
        assert_eq!(names(&app, None, false), [".gitignore", "example.env"]);
        assert_eq!(names(&dir.0, None, true), Vec::<String>::new());
    }

    #[test]
    fn ignores_nothing_in_a_folder_outside_a_repository() {
        let dir = TemporaryDir::new();
        file(&dir.0, ".gitignore", "*.log\n");
        file(&dir.0, "debug.log", "");
        file(&dir.0, "global", "*.log\n");

        assert!(!is_in_repository(&dir.0));
        assert_eq!(
            names(&dir.0, Some(&dir.0.join("global")), true),
            Vec::<String>::new()
        );
    }

    #[test]
    fn follows_a_git_file_to_the_shared_exclude_of_a_worktree() {
        let dir = TemporaryDir::new();
        file(&dir.0, "main/.git/info/exclude", "local\n");
        file(&dir.0, "main/.git/worktrees/copy/commondir", "../..\n");
        file(&dir.0, "copy/.git", "gitdir: ../main/.git/worktrees/copy\n");
        file(&dir.0, "copy/local", "");
        let copy = dir.0.join("copy");

        assert!(is_in_repository(&copy));
        assert_eq!(names(&copy, None, true), ["local"]);
        assert_eq!(names(&copy, None, false), Vec::<String>::new());
    }

    #[test]
    fn fails_for_a_folder_that_does_not_exist() {
        let dir = TemporaryDir::new();
        folder(&dir.0, ".git");
        let missing = dir.0.join("missing");

        assert!(!exists(&missing));
        assert!(!is_in_repository(&missing));
        let error = list(&missing, None).unwrap_err();
        assert_eq!(describe(&error), Failure::FolderMissing);
    }

    #[test]
    fn does_not_take_a_file_for_a_folder() {
        let dir = TemporaryDir::new();
        file(&dir.0, "notes", "");

        assert!(exists(&dir.0));
        assert!(!exists(&dir.0.join("notes")));
    }

    #[cfg(unix)]
    #[test]
    fn reports_a_denied_folder_and_still_lists_its_parent() {
        use std::os::unix::fs::PermissionsExt;

        let dir = TemporaryDir::new();
        let locked = folder(&dir.0, "locked");
        file(&dir.0, "notes", "");
        fs::set_permissions(&locked, fs::Permissions::from_mode(0o000)).unwrap();

        let denied = list(&locked, None).map_err(|error| describe(&error));
        let parent = names(&dir.0, None, false);
        let locked_exists = exists(&locked);
        fs::set_permissions(&locked, fs::Permissions::from_mode(0o755)).unwrap();

        assert_eq!(denied.unwrap_err(), Failure::ReadFolderDenied);
        assert_eq!(parent, ["locked", "notes"]);
        assert!(locked_exists);
    }

    #[cfg(unix)]
    #[test]
    fn shows_links_and_lists_a_linked_folder_when_asked() {
        use std::os::unix::fs::symlink;

        let dir = TemporaryDir::new();
        file(&dir.0, "real/notes", "");
        symlink(dir.0.join("real"), dir.0.join("linked")).unwrap();
        symlink(dir.0.join("missing"), dir.0.join("broken")).unwrap();

        let mut entries: Vec<(String, bool)> = list(&dir.0, None)
            .unwrap()
            .into_iter()
            .map(|entry| (entry.name, entry.is_folder))
            .collect();
        entries.sort();

        let expected = [("broken", false), ("linked", true), ("real", true)];
        assert_eq!(
            entries,
            expected.map(|(name, is_folder)| (name.to_owned(), is_folder))
        );
        assert_eq!(names(&dir.0.join("linked"), None, false), ["notes"]);
    }
}
