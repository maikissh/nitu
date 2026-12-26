use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};
use std::process::Command;

#[tauri::command(async)]
pub fn rename_entry(path: PathBuf, name: String) -> Result<String, String> {
    let name = name.trim();
    let mut parts = Path::new(name).components();
    let single = matches!(
        (parts.next(), parts.next()),
        (Some(Component::Normal(part)), None) if !part.eq_ignore_ascii_case(".git")
    );
    if !single || name.contains(['/', '\\']) {
        return Err("Escribe solo un nombre válido".to_owned());
    }
    let target = path.with_file_name(name);
    if target.symlink_metadata().is_ok() {
        return Err("Ya existe algo con ese nombre".to_owned());
    }
    fs::rename(&path, &target).map_err(|error| format!("No se ha podido renombrar: {error}"))?;
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command(async)]
pub fn move_entry(root: PathBuf, path: PathBuf, folder: PathBuf) -> Result<String, String> {
    let root = root
        .canonicalize()
        .map_err(|_| "No se encuentra el proyecto".to_owned())?;
    let (Some(name), Some(parent)) = (path.file_name(), path.parent()) else {
        return Err("Eso no se puede mover".to_owned());
    };
    let shown = name.to_string_lossy();
    let missing = || format!("«{shown}» ya no existe");
    let source = parent.canonicalize().map_err(|_| missing())?.join(name);
    let kind = source.symlink_metadata().map_err(|_| missing())?.file_type();
    let destination = folder
        .canonicalize()
        .ok()
        .filter(|destination| destination.is_dir())
        .ok_or("La carpeta de destino ya no existe")?;
    let inside = |entry: &Path| {
        entry
            .strip_prefix(&root)
            .map(Path::to_path_buf)
            .map_err(|_| "Solo se puede mover dentro del proyecto".to_owned())
    };
    let from = inside(&source)?;
    let into = inside(&destination)?;
    if from.as_os_str().is_empty() {
        return Err("La carpeta del proyecto no se puede mover".to_owned());
    }
    if is_of_git(&from) || is_of_git(&into) {
        return Err("Lo que hay en «.git» no se puede mover".to_owned());
    }
    if kind.is_dir() && destination.starts_with(&source) {
        return Err(format!("«{shown}» no se puede mover dentro de sí misma"));
    }
    rename_without_replacing(&source, &destination.join(name)).map_err(|error| {
        let place = if into.as_os_str().is_empty() {
            root.file_name().unwrap_or_default().to_string_lossy().into_owned()
        } else {
            into.to_string_lossy().into_owned()
        };
        describe_move(&error, &shown, &place)
    })?;
    Ok(folder.join(name).to_string_lossy().into_owned())
}

#[tauri::command(async)]
pub fn duplicate_entry(path: PathBuf) -> Result<String, String> {
    let target = free_copy_name(&path);
    copy(&path, &target).map_err(|error| format!("No se ha podido duplicar: {error}"))?;
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command(async)]
pub fn trash_entry(path: PathBuf) -> Result<(), String> {
    if cfg!(windows) {
        return Err("Eliminar todavía no está disponible en Windows".to_owned());
    }
    let status = Command::new("gio")
        .args(["trash", "--"])
        .arg(&path)
        .status()
        .map_err(|error| format!("No se ha podido usar la papelera: {error}"))?;
    if status.success() {
        Ok(())
    } else {
        Err("No se ha podido mover a la papelera".to_owned())
    }
}

#[tauri::command(async)]
pub fn open_containing_folder(path: PathBuf) -> Result<(), String> {
    let folder = path.parent().ok_or("No tiene carpeta contenedora")?;
    let program = if cfg!(windows) { "explorer" } else { "xdg-open" };
    let mut child = Command::new(program)
        .arg(folder)
        .spawn()
        .map_err(|error| format!("No se ha podido abrir la carpeta: {error}"))?;
    std::thread::spawn(move || child.wait());
    Ok(())
}

fn is_of_git(path: &Path) -> bool {
    path.components()
        .any(|part| part.as_os_str().eq_ignore_ascii_case(".git"))
}

fn describe_move(error: &io::Error, name: &str, place: &str) -> String {
    match error.kind() {
        io::ErrorKind::AlreadyExists | io::ErrorKind::DirectoryNotEmpty => {
            format!("Ya hay un «{name}» en {place}")
        }
        io::ErrorKind::CrossesDevices => {
            format!("«{name}» no se puede mover a otro disco")
        }
        io::ErrorKind::PermissionDenied => format!("No hay permiso para mover «{name}»"),
        _ => format!("No se ha podido mover «{name}»: {error}"),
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
    if result == 0 {
        return Ok(());
    }
    let error = io::Error::last_os_error();
    match error.kind() {
        io::ErrorKind::InvalidInput | io::ErrorKind::Unsupported => rename_after_checking(from, to),
        _ => Err(error),
    }
}

#[cfg(target_os = "linux")]
fn rename_after_checking(from: &Path, to: &Path) -> io::Result<()> {
    if to.symlink_metadata().is_ok() {
        return Err(io::ErrorKind::AlreadyExists.into());
    }
    fs::rename(from, to)
}

#[cfg(windows)]
fn rename_without_replacing(from: &Path, to: &Path) -> io::Result<()> {
    use std::os::windows::ffi::OsStrExt;

    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn MoveFileExW(old_path: *const u16, new_path: *const u16, flags: u32) -> i32;
    }

    let wide = |path: &Path| {
        path.as_os_str()
            .encode_wide()
            .chain(Some(0))
            .collect::<Vec<u16>>()
    };
    let (old, new) = (wide(from), wide(to));
    if unsafe { MoveFileExW(old.as_ptr(), new.as_ptr(), 0) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

fn free_copy_name(path: &Path) -> PathBuf {
    let stem = path.file_stem().unwrap_or_default().to_string_lossy();
    let extension = path
        .extension()
        .map(|extension| format!(".{}", extension.to_string_lossy()))
        .unwrap_or_default();
    (1..)
        .map(|number| {
            let suffix = if number == 1 {
                " copia".to_owned()
            } else {
                format!(" copia {number}")
            };
            path.with_file_name(format!("{stem}{suffix}{extension}"))
        })
        .find(|candidate| candidate.symlink_metadata().is_err())
        .expect("there is always a free name")
}

fn copy(from: &Path, to: &Path) -> io::Result<()> {
    let kind = from.symlink_metadata()?.file_type();
    if kind.is_symlink() {
        #[cfg(unix)]
        return std::os::unix::fs::symlink(fs::read_link(from)?, to);
        #[cfg(not(unix))]
        return Ok(());
    }
    if kind.is_dir() {
        fs::create_dir(to)?;
        for entry in fs::read_dir(from)? {
            let entry = entry?;
            copy(&entry.path(), &to.join(entry.file_name()))?;
        }
        return Ok(());
    }
    fs::copy(from, to).map(drop)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::temporary_dir::TemporaryDir;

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

        duplicate_entry(dir.0.join("src")).unwrap();
        duplicate_entry(dir.0.join("b.ts")).unwrap();
        duplicate_entry(dir.0.join("b.ts")).unwrap();

        assert!(dir.0.join("src copia/app/a.ts").is_file());
        assert!(dir.0.join("b copia.ts").is_file());
        assert!(dir.0.join("b copia 2.ts").is_file());
    }

    fn project() -> (TemporaryDir, PathBuf) {
        let dir = TemporaryDir::new();
        let root = dir.0.join("project");
        fs::create_dir_all(root.join("src/app")).unwrap();
        fs::create_dir_all(root.join("raw")).unwrap();
        fs::write(root.join("src/a.ts"), "a").unwrap();
        (dir, root)
    }

    fn move_in(root: &Path, path: &str, folder: &str) -> Result<String, String> {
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

        assert_eq!(move_in(&root, "src/a.ts", "raw").unwrap_err(), "Ya hay un «a.ts» en raw");
        assert!(move_in(&root, "src/app", "raw").is_err());
        assert_eq!(fs::read_to_string(root.join("raw/a.ts")).unwrap(), "keep");
        assert_eq!(fs::read_to_string(root.join("src/a.ts")).unwrap(), "a");
        assert!(move_in(&root, "src/a.ts", "src").is_err());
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
            describe_move(&error, "a.ts", "raw"),
            "«a.ts» no se puede mover a otro disco"
        );
        assert!(root.join("src/a.ts").is_file());
        assert!(!target.exists());
    }
}
