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
}
