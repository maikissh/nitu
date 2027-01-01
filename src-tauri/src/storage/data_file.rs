use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Manager};

use crate::system::failure::Failure;

const FILE_NAME: &str = "data.json";

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum DataFile {
    Missing,
    Found { data: Value },
    Damaged,
}

#[tauri::command(async)]
pub fn read_data_file(app: AppHandle) -> Result<DataFile, Failure> {
    read(&data_dir(&app)?).map_err(|error| Failure::ReadDataFailed {
        cause: Box::new(error.into()),
    })
}

#[tauri::command(async)]
pub fn write_data_file(app: AppHandle, data: Value) -> Result<(), Failure> {
    write(&data_dir(&app)?, &data).map_err(|error| Failure::WriteDataFailed {
        cause: Box::new(error.into()),
    })
}

#[tauri::command(async)]
pub fn set_aside_data_file(app: AppHandle) -> Result<String, Failure> {
    set_aside(&data_dir(&app)?, FILE_NAME)
        .map(|path| path.to_string_lossy().into_owned())
        .map_err(|error| Failure::SetAsideDataFailed {
            cause: Box::new(error.into()),
        })
}

#[tauri::command(async)]
pub fn has_set_aside_data(app: AppHandle) -> Result<bool, Failure> {
    has_copy(&data_dir(&app)?).map_err(|error| Failure::CheckDataFolderFailed {
        cause: Box::new(error.into()),
    })
}

#[tauri::command(async)]
pub fn copy_data_file_aside(app: AppHandle) -> Result<(), Failure> {
    copy_aside(&data_dir(&app)?).map_err(|error| Failure::CopyDataFailed {
        cause: Box::new(error.into()),
    })
}

pub(crate) fn data_dir(app: &AppHandle) -> Result<PathBuf, Failure> {
    app.path()
        .app_data_dir()
        .map_err(|error| Failure::DataFolderMissing {
            cause: Box::new(Failure::system(error)),
        })
}

pub(crate) fn chose_own_title_bar(dir: &Path) -> bool {
    matches!(read(dir), Ok(DataFile::Found { data }) if data["titleBar"] == "nitu")
}

fn read(dir: &Path) -> io::Result<DataFile> {
    match fs::read(dir.join(FILE_NAME)) {
        Ok(bytes) => Ok(serde_json::from_slice(&bytes)
            .map_or(DataFile::Damaged, |data| DataFile::Found { data })),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(DataFile::Missing),
        Err(error) => Err(error),
    }
}

fn write(dir: &Path, data: &Value) -> io::Result<()> {
    replace_file(dir, FILE_NAME, &serde_json::to_vec_pretty(data)?)
}

pub(crate) fn replace_file(dir: &Path, name: &str, bytes: &[u8]) -> io::Result<()> {
    fs::create_dir_all(dir)?;
    let temporary = dir.join(format!("{name}.tmp"));
    let replaced = write_synced(&temporary, bytes)
        .and_then(|()| rename_file(&temporary, &dir.join(name)));
    if replaced.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    replaced
}

fn write_synced(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut file = File::create(path)?;
    file.write_all(bytes)?;
    file.sync_all()
}

fn has_copy(dir: &Path) -> io::Result<bool> {
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(false),
        Err(error) => return Err(error),
    };
    for entry in entries {
        if entry?.file_name().to_string_lossy().starts_with("data.damaged-") {
            return Ok(true);
        }
    }
    Ok(false)
}

fn copy_aside(dir: &Path) -> io::Result<()> {
    fs::create_dir_all(dir)?;
    let target = backup_path(dir, FILE_NAME)?;
    match fs::copy(dir.join(FILE_NAME), &target) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => write_synced(&target, b""),
        copied => copied.map(|_| ()),
    }
}

pub(crate) fn set_aside(dir: &Path, name: &str) -> io::Result<PathBuf> {
    let target = backup_path(dir, name)?;
    rename_file(&dir.join(name), &target)?;
    Ok(target)
}

pub(crate) fn rename_file(from: &Path, to: &Path) -> io::Result<()> {
    #[cfg(windows)]
    return crate::windows::files::moving::rename_retrying(from, to);
    #[cfg(not(windows))]
    fs::rename(from, to)
}

fn backup_path(dir: &Path, name: &str) -> io::Result<PathBuf> {
    let time = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis());
    let stem = name.strip_suffix(".json").unwrap_or(name);
    let mut target = dir.join(format!("{stem}.damaged-{time}.json"));
    let mut copy = 1;
    while target.try_exists()? {
        copy += 1;
        target = dir.join(format!("{stem}.damaged-{time}-{copy}.json"));
    }
    Ok(target)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    #[test]
    fn only_a_stored_choice_asks_for_the_title_bar_of_nitu() {
        let dir = TemporaryDir::new();
        assert!(!chose_own_title_bar(&dir.0));

        write(&dir.0, &json!({ "version": 1 })).unwrap();
        assert!(!chose_own_title_bar(&dir.0));

        write(&dir.0, &json!({ "titleBar": "nitu" })).unwrap();
        assert!(chose_own_title_bar(&dir.0));
    }

    #[test]
    fn replaces_the_saved_data_and_leaves_no_temporary_file() {
        let dir = TemporaryDir::new();

        write(&dir.0, &json!({ "theme": "dark" })).unwrap();
        write(&dir.0, &json!({ "theme": "light" })).unwrap();

        let data = json!({ "theme": "light" });
        assert_eq!(read(&dir.0).unwrap(), DataFile::Found { data });
        assert_eq!(fs::read_dir(&dir.0).unwrap().count(), 1);
    }

    #[test]
    fn keeps_the_saved_data_when_the_replacement_cannot_be_written() {
        let dir = TemporaryDir::new();
        write(&dir.0, &json!({ "theme": "dark" })).unwrap();
        fs::create_dir(dir.0.join("data.json.tmp")).unwrap();

        assert!(write(&dir.0, &json!({ "theme": "light" })).is_err());

        let data = json!({ "theme": "dark" });
        assert_eq!(read(&dir.0).unwrap(), DataFile::Found { data });
    }

    #[test]
    fn reports_damaged_data() {
        let dir = TemporaryDir::new();

        for contents in [&b"{ \"theme\": "[..], b"", b"\"\xff\""] {
            fs::write(dir.0.join(FILE_NAME), contents).unwrap();
            assert_eq!(read(&dir.0).unwrap(), DataFile::Damaged);
        }
    }

    #[test]
    fn sets_damaged_data_aside_without_overwriting_an_earlier_copy() {
        let dir = TemporaryDir::new();
        fs::write(dir.0.join(FILE_NAME), "first").unwrap();
        let first = set_aside(&dir.0, FILE_NAME).unwrap();
        fs::write(dir.0.join(FILE_NAME), "second").unwrap();
        let second = set_aside(&dir.0, FILE_NAME).unwrap();

        assert_ne!(first, second);
        assert_eq!(fs::read_to_string(first).unwrap(), "first");
        assert_eq!(fs::read_to_string(second).unwrap(), "second");
        assert_eq!(read(&dir.0).unwrap(), DataFile::Missing);
    }

    #[test]
    fn remembers_that_data_was_set_aside_or_copied() {
        let dir = TemporaryDir::new();
        assert!(!has_copy(&dir.0.join("missing")).unwrap());
        write(&dir.0, &json!({ "version": 1 })).unwrap();
        assert!(!has_copy(&dir.0).unwrap());

        copy_aside(&dir.0).unwrap();

        assert!(has_copy(&dir.0).unwrap());
        let data = json!({ "version": 1 });
        assert_eq!(read(&dir.0).unwrap(), DataFile::Found { data });
        assert_eq!(fs::read_dir(&dir.0).unwrap().count(), 2);
    }

    #[test]
    fn leaves_the_mark_when_there_is_no_data_to_copy() {
        let dir = TemporaryDir::new();

        copy_aside(&dir.0.join("data")).unwrap();

        assert!(has_copy(&dir.0.join("data")).unwrap());
        assert_eq!(read(&dir.0.join("data")).unwrap(), DataFile::Missing);
    }

    #[test]
    fn creates_the_data_folder_when_it_does_not_exist() {
        let dir = TemporaryDir::new();
        let missing = dir.0.join("one").join("two");

        assert_eq!(read(&missing).unwrap(), DataFile::Missing);
        write(&missing, &json!({ "version": 1 })).unwrap();

        let data = json!({ "version": 1 });
        assert_eq!(read(&missing).unwrap(), DataFile::Found { data });
    }

    #[test]
    fn fails_when_the_data_cannot_be_read() {
        let dir = TemporaryDir::new();
        fs::create_dir(dir.0.join(FILE_NAME)).unwrap();

        assert!(read(&dir.0).is_err());
    }
}
