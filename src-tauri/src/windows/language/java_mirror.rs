use std::ffi::OsStr;
use std::fs;
use std::io;
use std::os::windows::fs::FileTypeExt;
use std::path::{Path, PathBuf};

use crate::windows::terminals::busy;
use crate::windows::files::links::junction;

const FOLDER: &str = "java";

pub fn root_folder(local: &Path, identifier: &str) -> PathBuf {
    local.join(format!("{identifier}.{FOLDER}"))
}

pub fn place(original: &Path, copy: &Path) -> io::Result<()> {
    let found = copy.symlink_metadata().ok();
    let Ok(source) = fs::metadata(original) else {
        return Ok(());
    };
    if source.is_dir() {
        match found {
            Some(found) if found.file_type().is_symlink() => return Ok(()),
            Some(_) => remove(copy)?,
            None => {}
        }
        return junction(original, copy);
    }
    if let Some(found) = found {
        let is_current = found.is_file()
            && found.len() == source.len()
            && found.modified().ok() == source.modified().ok();
        if is_current {
            return Ok(());
        }
        remove(copy)?;
    }
    match fs::copy(original, copy) {
        Err(error) if busy::is_busy(&error) => Ok(()),
        result => result.map(drop),
    }
}

pub fn prune(folder: &Path, copy: &Path, outputs: &[&str]) -> io::Result<()> {
    for entry in fs::read_dir(copy)?.flatten() {
        let name = entry.file_name();
        if !outputs.iter().any(|output| name == OsStr::new(output))
            && folder.join(&name).symlink_metadata().is_err()
        {
            remove(&entry.path())?;
        }
    }
    Ok(())
}

#[allow(clippy::permissions_set_readonly_false)]
pub fn remove(path: &Path) -> io::Result<()> {
    let found = path.symlink_metadata()?;
    let kind = found.file_type();
    if kind.is_symlink_dir() {
        fs::remove_dir(path)
    } else if kind.is_dir() {
        fs::remove_dir_all(path)
    } else {
        let mut permissions = found.permissions();
        if permissions.readonly() && !kind.is_symlink() {
            permissions.set_readonly(false);
            fs::set_permissions(path, permissions)?;
        }
        fs::remove_file(path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_the_junctions_out_of_the_folders_that_the_uninstaller_follows() {
        let local = Path::new(r"C:\Users\a\AppData\Local");

        let root = root_folder(local, "app.id");

        assert!(!root.starts_with(local.join("app.id")));
        assert_eq!(root, local.join("app.id.java"));
    }
}
