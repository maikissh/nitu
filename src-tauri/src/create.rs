use std::fs::{self, OpenOptions};
use std::io::{self, ErrorKind};
use std::path::{Component, Path, PathBuf};

#[tauri::command(async)]
pub fn create_entry(folder: PathBuf, name: String, is_folder: bool) -> Result<String, String> {
    let path = target(&folder, &name)?;
    create(&path, is_folder).map_err(|error| describe(&error))?;
    Ok(path.to_string_lossy().into_owned())
}

fn target(folder: &Path, name: &str) -> Result<PathBuf, String> {
    let name = name.trim();
    let relative = Path::new(name);
    let valid = !name.is_empty()
        && relative.components().all(|part| match part {
            Component::Normal(part) => !part.eq_ignore_ascii_case(".git"),
            _ => false,
        });
    if !valid {
        return Err("Escribe un nombre válido, sin «..» ni rutas completas".to_owned());
    }
    if !folder.is_dir() {
        return Err("La carpeta no existe".to_owned());
    }
    Ok(folder.join(relative).components().collect())
}

fn create(path: &Path, is_folder: bool) -> io::Result<()> {
    if path.symlink_metadata().is_ok() {
        return Err(ErrorKind::AlreadyExists.into());
    }
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    if is_folder {
        fs::create_dir(path)
    } else {
        OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(path)
            .map(drop)
    }
}

fn describe(error: &io::Error) -> String {
    match error.kind() {
        ErrorKind::AlreadyExists => "Ya existe algo con ese nombre".to_owned(),
        ErrorKind::PermissionDenied => "No hay permiso para crear aquí".to_owned(),
        _ => format!("No se ha podido crear: {error}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::temporary_dir::TemporaryDir;

    #[test]
    fn creates_files_and_folders_with_their_parents() {
        let dir = TemporaryDir::new();

        create_entry(dir.0.clone(), " src/app/a.ts ".to_owned(), false).unwrap();
        create_entry(dir.0.clone(), "docs".to_owned(), true).unwrap();

        assert!(dir.0.join("src/app/a.ts").is_file());
        assert!(dir.0.join("docs").is_dir());
    }

    #[test]
    fn never_overwrites_what_exists() {
        let dir = TemporaryDir::new();
        fs::write(dir.0.join("a.txt"), "keep").unwrap();

        assert!(create_entry(dir.0.clone(), "a.txt".to_owned(), false).is_err());
        assert!(create_entry(dir.0.clone(), "a.txt".to_owned(), true).is_err());
        assert_eq!(fs::read_to_string(dir.0.join("a.txt")).unwrap(), "keep");
    }

    #[test]
    fn rejects_names_that_leave_the_folder_or_touch_git() {
        let dir = TemporaryDir::new();

        for name in ["", "  ", "..", "../a", "a/../../b", "/tmp/a", ".git/config", ".GIT"] {
            assert!(create_entry(dir.0.clone(), name.to_owned(), false).is_err(), "{name}");
        }
    }
}
