use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};
use std::process::Command;

use serde::Serialize;

use crate::system::environment;
use crate::system::failure::Failure;
#[cfg(target_os = "macos")]
use crate::macos::trash::trash;
#[cfg(windows)]
use crate::windows::files::explorer::quoted;
#[cfg(windows)]
use crate::windows::files::links::copy_link;
#[cfg(windows)]
use crate::windows::files::moving::{is_held, rename_without_replacing};
#[cfg(windows)]
use crate::windows::files::names::{check_name, is_git_alias};
#[cfg(windows)]
use crate::windows::files::trash::trash;

const OPENER: &str = if cfg!(windows) {
    "explorer"
} else if cfg!(target_os = "macos") {
    "open"
} else {
    "xdg-open"
};

#[tauri::command(async)]
pub fn rename_entry(path: PathBuf, name: String) -> Result<String, Failure> {
    let name = name.trim();
    #[cfg(windows)]
    if !name.contains(['/', '\\']) {
        check_name(name)?;
    }
    let mut parts = Path::new(name).components();
    let single = matches!(
        (parts.next(), parts.next()),
        (Some(Component::Normal(part)), None) if !part.eq_ignore_ascii_case(".git")
    );
    if !single || name.contains(['/', '\\']) {
        return Err(Failure::NameInvalid);
    }
    let target = path.with_file_name(name);
    if target.symlink_metadata().is_ok() && !changes_only_case(&path, name) {
        return Err(Failure::NameTaken);
    }
    fs::rename(&path, &target).map_err(|error| {
        #[cfg(windows)]
        if is_held(&path, &error) {
            return Failure::EntryInUse {
                name: path.file_name().unwrap_or_default().to_string_lossy().into_owned(),
            };
        }
        Failure::RenameFailed {
            cause: Box::new(error.into()),
        }
    })?;
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command(async)]
pub fn move_entry(root: PathBuf, path: PathBuf, folder: PathBuf) -> Result<String, Failure> {
    let project = root.file_name().unwrap_or(root.as_os_str()).to_string_lossy().into_owned();
    let root = root.canonicalize().map_err(|_| Failure::ProjectMissing)?;
    let (Some(name), Some(parent)) = (path.file_name(), path.parent()) else {
        return Err(Failure::CannotMove);
    };
    let shown = name.to_string_lossy();
    let missing = || Failure::EntryGone {
        name: shown.clone().into_owned(),
    };
    let source = parent.canonicalize().map_err(|_| missing())?.join(name);
    let kind = source.symlink_metadata().map_err(|_| missing())?.file_type();
    let destination = folder
        .canonicalize()
        .ok()
        .filter(|destination| destination.is_dir())
        .ok_or(Failure::DestinationGone)?;
    let inside = |entry: &Path| {
        entry
            .strip_prefix(&root)
            .map(Path::to_path_buf)
            .map_err(|_| Failure::MoveOutsideProject)
    };
    let from = inside(&source)?;
    let into = inside(&destination)?;
    if from.as_os_str().is_empty() {
        return Err(Failure::MoveProjectFolder);
    }
    if is_of_git(&from) || is_of_git(&into) {
        return Err(Failure::MoveGit);
    }
    if kind.is_dir() && destination.starts_with(&source) {
        return Err(Failure::MoveIntoItself {
            name: shown.into_owned(),
        });
    }
    rename_without_replacing(&source, &destination.join(name)).map_err(|error| {
        let place = if into.as_os_str().is_empty() {
            project
        } else {
            into.to_string_lossy().into_owned()
        };
        #[cfg(windows)]
        if is_held(&source, &error) {
            return Failure::EntryInUse {
                name: shown.clone().into_owned(),
            };
        }
        describe_move(error, &shown, &place)
    })?;
    Ok(folder.join(name).to_string_lossy().into_owned())
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Duplicated {
    path: String,
    missing_links: Vec<String>,
}

#[tauri::command(async)]
pub fn duplicate_entry(path: PathBuf, copy_word: String) -> Result<Duplicated, Failure> {
    let target = free_copy_name(&path, &copy_word);
    #[cfg(windows)]
    check_name(&target.file_name().unwrap_or_default().to_string_lossy())?;
    let mut missing = Vec::new();
    copy(&path, &target, &mut missing).map_err(|error| Failure::DuplicateFailed {
        cause: Box::new(error.into()),
    })?;
    Ok(Duplicated {
        path: target.to_string_lossy().into_owned(),
        missing_links: missing
            .iter()
            .map(|link| {
                let shown = link.strip_prefix(&path).ok().filter(|rest| !rest.as_os_str().is_empty());
                shown.unwrap_or(link).to_string_lossy().into_owned()
            })
            .collect(),
    })
}

#[tauri::command(async)]
pub fn trash_entry(path: PathBuf) -> Result<(), Failure> {
    trash(&path)
}

#[cfg(not(any(windows, target_os = "macos")))]
fn trash(path: &Path) -> Result<(), Failure> {
    let status = environment::command("gio")
        .args(["trash", "--"])
        .arg(path)
        .status()
        .map_err(|error| Failure::TrashFailed {
            cause: Box::new(error.into()),
        })?;
    if status.success() {
        Ok(())
    } else {
        Err(Failure::NotTrashed)
    }
}

#[tauri::command(async)]
pub fn open_containing_folder(path: PathBuf) -> Result<(), Failure> {
    let folder = path.parent().ok_or(Failure::NoContainingFolder)?;
    let shown = if cfg!(target_os = "macos") { &path } else { folder };
    let mut child = reveal_command(shown)
        .spawn()
        .map_err(|error| Failure::OpenFolderFailed {
            cause: Box::new(error.into()),
        })?;
    std::thread::spawn(move || child.wait());
    Ok(())
}

fn reveal_command(shown: &Path) -> Command {
    let mut command = environment::command(OPENER);
    #[cfg(windows)]
    std::os::windows::process::CommandExt::raw_arg(&mut command, quoted(shown));
    #[cfg(target_os = "macos")]
    command.arg("-R");
    #[cfg(not(windows))]
    command.arg(shown);
    command
}

#[tauri::command(async)]
pub fn open_link(url: String) -> Result<(), Failure> {
    let failed = |cause| Failure::ProgramNotOpened {
        program: OPENER.to_owned(),
        cause: Box::new(cause),
    };
    if !is_web_link(&url) {
        return Err(failed(Failure::system("not a web link")));
    }
    if environment::appimage().is_none() {
        return tauri_plugin_opener::open_url(url, None::<&str>).map_err(|error| failed(Failure::system(error)));
    }
    let mut child = environment::command("xdg-open")
        .arg(url)
        .spawn()
        .map_err(|error| failed(error.into()))?;
    std::thread::spawn(move || child.wait());
    Ok(())
}

fn is_web_link(url: &str) -> bool {
    let url = url.to_ascii_lowercase();
    (url.starts_with("http://") || url.starts_with("https://")) && !url.contains(char::is_whitespace)
}

fn is_of_git(path: &Path) -> bool {
    path.components().any(|part| {
        let part = part.as_os_str();
        #[cfg(windows)]
        return is_git_alias(&part.to_string_lossy());
        #[cfg(not(windows))]
        part.eq_ignore_ascii_case(".git")
    })
}

fn changes_only_case(path: &Path, name: &str) -> bool {
    let current = path.file_name().unwrap_or_default().to_string_lossy();
    if current.to_lowercase() != name.to_lowercase() {
        return false;
    }
    let folder = path.parent().unwrap_or(Path::new("."));
    fs::read_dir(folder).is_ok_and(|mut entries| {
        entries.all(|entry| entry.is_ok_and(|entry| entry.file_name() != name))
    })
}

fn describe_move(error: io::Error, name: &str, place: &str) -> Failure {
    let name = name.to_owned();
    match error.kind() {
        io::ErrorKind::AlreadyExists | io::ErrorKind::DirectoryNotEmpty => Failure::NameTakenIn {
            name,
            place: place.to_owned(),
        },
        io::ErrorKind::CrossesDevices => Failure::MoveAcrossDisks { name },
        io::ErrorKind::PermissionDenied => Failure::MoveDenied { name },
        _ => Failure::MoveFailed {
            name,
            cause: Box::new(error.into()),
        },
    }
}

#[cfg(target_os = "linux")]
fn rename_without_replacing(from: &Path, to: &Path) -> io::Result<()> {
    use std::ffi::{CString, c_char, c_int, c_uint};
    use std::os::unix::ffi::OsStrExt;

    const AT_FDCWD: c_int = -100;
    const RENAME_NOREPLACE: c_uint = 1;
    unsafe extern "C" {
        fn renameat2(
            old_folder: c_int,
            old_path: *const c_char,
            new_folder: c_int,
            new_path: *const c_char,
            flags: c_uint,
        ) -> c_int;
    }

    let old = CString::new(from.as_os_str().as_bytes())?;
    let new = CString::new(to.as_os_str().as_bytes())?;
    let result = unsafe {
        renameat2(AT_FDCWD, old.as_ptr(), AT_FDCWD, new.as_ptr(), RENAME_NOREPLACE)
    };
    finish_rename(result, from, to)
}

#[cfg(target_os = "macos")]
fn rename_without_replacing(from: &Path, to: &Path) -> io::Result<()> {
    use std::ffi::{CString, c_char, c_int, c_uint};
    use std::os::unix::ffi::OsStrExt;

    const RENAME_EXCL: c_uint = 4;
    unsafe extern "C" {
        fn renamex_np(old_path: *const c_char, new_path: *const c_char, flags: c_uint) -> c_int;
    }

    if from == to {
        return Err(io::ErrorKind::AlreadyExists.into());
    }
    let old = CString::new(from.as_os_str().as_bytes())?;
    let new = CString::new(to.as_os_str().as_bytes())?;
    let result = unsafe { renamex_np(old.as_ptr(), new.as_ptr(), RENAME_EXCL) };
    finish_rename(result, from, to)
}

#[cfg(any(target_os = "linux", target_os = "macos"))]
fn finish_rename(result: std::ffi::c_int, from: &Path, to: &Path) -> io::Result<()> {
    if result == 0 {
        return Ok(());
    }
    let error = io::Error::last_os_error();
    match error.kind() {
        io::ErrorKind::InvalidInput | io::ErrorKind::Unsupported => rename_after_checking(from, to),
        _ => Err(error),
    }
}

#[cfg(any(target_os = "linux", target_os = "macos"))]
fn rename_after_checking(from: &Path, to: &Path) -> io::Result<()> {
    if to.symlink_metadata().is_ok() {
        return Err(io::ErrorKind::AlreadyExists.into());
    }
    fs::rename(from, to)
}

fn free_copy_name(path: &Path, word: &str) -> PathBuf {
    let stem = path.file_stem().unwrap_or_default().to_string_lossy();
    let extension = path
        .extension()
        .map(|extension| format!(".{}", extension.to_string_lossy()))
        .unwrap_or_default();
    (1..)
        .map(|number| {
            let suffix = if number == 1 {
                format!(" {word}")
            } else {
                format!(" {word} {number}")
            };
            path.with_file_name(format!("{stem}{suffix}{extension}"))
        })
        .find(|candidate| candidate.symlink_metadata().is_err())
        .expect("there is always a free name")
}

fn copy(from: &Path, to: &Path, missing: &mut Vec<PathBuf>) -> io::Result<()> {
    let kind = from.symlink_metadata()?.file_type();
    if kind.is_symlink() {
        if copy_link(from, to).is_err() {
            missing.push(from.to_path_buf());
        }
        return Ok(());
    }
    if kind.is_dir() {
        fs::create_dir(to)?;
        for entry in fs::read_dir(from)? {
            let entry = entry?;
            copy(&entry.path(), &to.join(entry.file_name()), missing)?;
        }
        return Ok(());
    }
    fs::copy(from, to).map(drop)
}

#[cfg(unix)]
fn copy_link(from: &Path, to: &Path) -> io::Result<()> {
    std::os::unix::fs::symlink(fs::read_link(from)?, to)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    #[test]
    fn opens_only_web_links() {
        assert!(is_web_link("https://github.com/maikissh/nitu") && is_web_link("HTTP://localhost:4200/a"));
        for url in ["file:///etc/passwd", "/bin/sh", "-a", "https://a b", "mailto:a@b.c"] {
            assert!(!is_web_link(url) && open_link(url.to_owned()).is_err(), "{url}");
        }
    }

    #[cfg(unix)]
    #[test]
    fn shows_files_with_what_the_system_has() {
        let command = reveal_command(Path::new("/a/b"));
        let arguments: Vec<_> = command.get_args().collect();

        if cfg!(target_os = "macos") {
            assert_eq!(command.get_program(), "open");
            assert_eq!(arguments, ["-R", "/a/b"]);
        } else {
            assert_eq!(command.get_program(), "xdg-open");
            assert_eq!(arguments, ["/a/b"]);
        }
    }

    #[test]
    fn renames_without_overwriting_or_leaving_the_folder() {
        let dir = TemporaryDir::new();
        let file = dir.0.join("a.txt");
        fs::write(&file, "a").unwrap();
        fs::write(dir.0.join("b.txt"), "b").unwrap();

        for name in ["b.txt", "", "..", "x/y", ".git"] {
            assert!(rename_entry(file.clone(), name.to_owned()).is_err(), "{name}");
        }
        rename_entry(file, "c.txt".to_owned()).unwrap();

        assert_eq!(fs::read_to_string(dir.0.join("c.txt")).unwrap(), "a");
        assert_eq!(fs::read_to_string(dir.0.join("b.txt")).unwrap(), "b");
    }

    #[test]
    fn duplicates_files_and_folders_with_free_names() {
        let dir = TemporaryDir::new();
        fs::create_dir_all(dir.0.join("src/app")).unwrap();
        fs::write(dir.0.join("src/app/a.ts"), "a").unwrap();
        fs::write(dir.0.join("b.ts"), "b").unwrap();

        let duplicate = |name: &str| {
            duplicate_entry(dir.0.join(name), "copia".to_owned()).unwrap();
        };
        duplicate("src");
        duplicate("b.ts");
        duplicate("b.ts");

        assert!(dir.0.join("src copia/app/a.ts").is_file());
        assert!(dir.0.join("b copia.ts").is_file());
        assert!(dir.0.join("b copia 2.ts").is_file());
    }

    #[test]
    fn changes_only_the_case_of_a_name() {
        let dir = TemporaryDir::new();
        fs::write(dir.0.join("a.ts"), "a").unwrap();
        fs::create_dir(dir.0.join("docs")).unwrap();

        rename_entry(dir.0.join("a.ts"), "A.ts".to_owned()).unwrap();
        rename_entry(dir.0.join("docs"), "Docs".to_owned()).unwrap();

        let mut names: Vec<_> = fs::read_dir(&dir.0)
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect();
        names.sort();
        assert_eq!(names, ["A.ts", "Docs"]);
    }

    #[cfg(unix)]
    #[test]
    fn does_not_take_another_file_for_the_same_one() {
        let dir = TemporaryDir::new();
        fs::write(dir.0.join("a.ts"), "a").unwrap();
        fs::write(dir.0.join("A.ts"), "b").unwrap();
        if fs::read_dir(&dir.0).unwrap().count() == 1 {
            return;
        }

        assert!(rename_entry(dir.0.join("a.ts"), "A.ts".to_owned()).is_err());
    }

    #[cfg(windows)]
    #[test]
    fn refuses_names_that_windows_cannot_have() {
        let (_dir, root) = project();

        for name in ["a<b", "CON", "nul.txt", "a.", ".git.", "GIT~1"] {
            assert!(rename_entry(root.join("src/a.ts"), name.to_owned()).is_err(), "{name}");
        }
        assert!(move_in(&root, "src/a.ts", "GIT~1").is_err());
        assert!(root.join("src/a.ts").is_file());
    }

    #[cfg(windows)]
    #[test]
    fn says_that_it_cannot_move_to_another_disk() {
        const NOT_SAME_DEVICE: i32 = 17;
        let error = io::Error::from_raw_os_error(NOT_SAME_DEVICE);

        let name = "a.ts".to_owned();
        assert_eq!(describe_move(error, &name, "raw"), Failure::MoveAcrossDisks { name });
    }

    #[cfg(windows)]
    #[test]
    fn says_that_what_another_program_holds_is_in_use() {
        use std::os::windows::fs::OpenOptionsExt;

        let (_dir, root) = project();
        let held = fs::OpenOptions::new()
            .read(true)
            .share_mode(0x3)
            .open(root.join("src/a.ts"))
            .unwrap();
        let in_use = |name: &str| Failure::EntryInUse {
            name: name.to_owned(),
        };

        let renamed = rename_entry(root.join("src"), "code".to_owned()).unwrap_err();
        let moved = move_in(&root, "src/a.ts", "raw").unwrap_err();

        drop(held);
        assert_eq!(renamed, in_use("src"));
        assert_eq!(moved, in_use("a.ts"));
        assert!(root.join("src/a.ts").is_file());
    }

    #[cfg(windows)]
    #[test]
    fn duplicates_junctions_as_junctions() {
        let (dir, root) = project();
        let outside = dir.0.join("outside");
        fs::create_dir(&outside).unwrap();
        fs::write(outside.join("big.txt"), "x").unwrap();
        crate::windows::files::links::junction(&outside, &root.join("src/modules")).unwrap();

        let duplicated = duplicate_entry(root.join("src"), "copia".to_owned()).unwrap();

        assert!(duplicated.missing_links.is_empty());
        let link = root.join("src copia/modules");
        assert!(link.symlink_metadata().unwrap().is_symlink());
        assert_eq!(fs::read_to_string(link.join("big.txt")).unwrap(), "x");
    }

    #[test]
    fn names_the_copy_with_the_word_it_is_given() {
        let dir = TemporaryDir::new();
        fs::write(dir.0.join("informe.md"), "a").unwrap();
        fs::write(dir.0.join("informe copia.md"), "b").unwrap();

        duplicate_entry(dir.0.join("informe.md"), "copy".to_owned()).unwrap();

        assert_eq!(fs::read_to_string(dir.0.join("informe copy.md")).unwrap(), "a");
        assert_eq!(fs::read_to_string(dir.0.join("informe copia.md")).unwrap(), "b");
    }

    fn project() -> (TemporaryDir, PathBuf) {
        let dir = TemporaryDir::new();
        let root = dir.0.join("project");
        fs::create_dir_all(root.join("src/app")).unwrap();
        fs::create_dir_all(root.join("raw")).unwrap();
        fs::write(root.join("src/a.ts"), "a").unwrap();
        (dir, root)
    }

    fn move_in(root: &Path, path: &str, folder: &str) -> Result<String, Failure> {
        move_entry(root.to_path_buf(), root.join(path), root.join(folder))
    }

    #[test]
    fn moves_files_and_folders_inside_the_project() {
        let (_dir, root) = project();

        let file = move_in(&root, "src/a.ts", "raw").unwrap();
        move_in(&root, "src/app", "").unwrap();

        assert_eq!(PathBuf::from(file), root.join("raw/a.ts"));
        assert_eq!(fs::read_to_string(root.join("raw/a.ts")).unwrap(), "a");
        assert!(!root.join("src/a.ts").exists());
        assert!(root.join("app").is_dir());
    }

    #[test]
    fn never_moves_over_what_exists() {
        let (_dir, root) = project();
        fs::write(root.join("raw/a.ts"), "keep").unwrap();
        fs::create_dir(root.join("raw/app")).unwrap();

        let taken = |place: &str| Failure::NameTakenIn {
            name: "a.ts".to_owned(),
            place: place.to_owned(),
        };
        assert_eq!(move_in(&root, "src/a.ts", "raw").unwrap_err(), taken("raw"));
        assert!(move_in(&root, "src/app", "raw").is_err());
        assert_eq!(fs::read_to_string(root.join("raw/a.ts")).unwrap(), "keep");
        assert_eq!(fs::read_to_string(root.join("src/a.ts")).unwrap(), "a");
        assert_eq!(move_in(&root, "src/a.ts", "src").unwrap_err(), taken("src"));
    }

    #[cfg(unix)]
    #[test]
    fn never_moves_over_a_broken_link() {
        let (_dir, root) = project();
        std::os::unix::fs::symlink("nowhere", root.join("raw/a.ts")).unwrap();

        assert!(move_in(&root, "src/a.ts", "raw").is_err());
        assert!(root.join("src/a.ts").is_file());
        assert_eq!(fs::read_link(root.join("raw/a.ts")).unwrap(), Path::new("nowhere"));
    }

    #[test]
    fn stays_inside_the_project_and_away_from_git() {
        let (dir, root) = project();
        fs::create_dir_all(root.join(".git/hooks")).unwrap();
        fs::write(root.join(".git/config"), "git").unwrap();
        fs::write(dir.0.join("outside.ts"), "out").unwrap();

        assert!(move_in(&root, "src/a.ts", "..").is_err());
        assert!(move_in(&root, "../outside.ts", "raw").is_err());
        assert!(move_in(&root, ".git/config", "raw").is_err());
        assert!(move_in(&root, ".git", "raw").is_err());
        assert!(move_in(&root, "src/a.ts", ".git/hooks").is_err());
        assert!(move_in(&root, "", "raw").is_err());
        assert!(move_entry(root.clone(), root.clone(), root.join("raw")).is_err());
        assert!(root.join("src/a.ts").is_file());
        assert!(dir.0.join("outside.ts").is_file());
    }

    #[cfg(unix)]
    #[test]
    fn does_not_leave_the_project_through_a_link() {
        let (dir, root) = project();
        fs::create_dir(dir.0.join("elsewhere")).unwrap();
        fs::write(dir.0.join("elsewhere/b.ts"), "b").unwrap();
        std::os::unix::fs::symlink(dir.0.join("elsewhere"), root.join("link")).unwrap();

        assert!(move_in(&root, "src/a.ts", "link").is_err());
        assert!(move_in(&root, "link/b.ts", "raw").is_err());
        assert!(dir.0.join("elsewhere/b.ts").is_file());
    }

    #[test]
    fn does_not_move_a_folder_into_itself() {
        let (_dir, root) = project();

        assert!(move_in(&root, "src", "src").is_err());
        assert!(move_in(&root, "src", "src/app").is_err());
        assert!(root.join("src/app").is_dir());
    }

    #[cfg(unix)]
    #[test]
    fn moves_the_link_and_not_what_it_points_to() {
        let (_dir, root) = project();
        std::os::unix::fs::symlink(root.join("src"), root.join("shortcut")).unwrap();

        move_in(&root, "shortcut", "raw").unwrap();

        assert!(root.join("raw/shortcut").symlink_metadata().unwrap().is_symlink());
        assert!(root.join("src/a.ts").is_file());
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn does_not_copy_to_another_disk() {
        use std::os::unix::fs::MetadataExt;

        let (dir, root) = project();
        let memory = Path::new("/dev/shm");
        let same_disk = memory
            .metadata()
            .is_ok_and(|shm| shm.dev() == fs::metadata(&dir.0).unwrap().dev());
        if !memory.is_dir() || same_disk {
            return;
        }
        let target = memory.join(format!("nitu-test-{}.ts", std::process::id()));

        let error = rename_without_replacing(&root.join("src/a.ts"), &target).unwrap_err();

        assert_eq!(error.kind(), io::ErrorKind::CrossesDevices);
        assert_eq!(
            describe_move(error, "a.ts", "raw"),
            Failure::MoveAcrossDisks {
                name: "a.ts".to_owned()
            }
        );
        assert!(root.join("src/a.ts").is_file());
        assert!(!target.exists());
    }
}
