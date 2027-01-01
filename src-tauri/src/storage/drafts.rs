use std::fs::{self, DirBuilder};
use std::io;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use crate::storage::data_file::{data_dir, replace_file, set_aside};
use crate::system::failure::Failure;
use crate::files::text_file::fingerprint;

const FOLDER_NAME: &str = "drafts";

#[derive(Debug, PartialEq, Deserialize, Serialize)]
pub struct Draft {
    project: String,
    path: String,
    fingerprint: String,
    text: String,
}

#[derive(Debug, Default, PartialEq, Serialize)]
pub struct Drafts {
    drafts: Vec<Draft>,
    damaged: Vec<String>,
}

#[tauri::command(async)]
pub fn read_drafts(app: AppHandle) -> Result<Drafts, Failure> {
    read(&drafts_dir(&app)?).map_err(|error| Failure::ReadDraftsFailed {
        cause: Box::new(error.into()),
    })
}

#[tauri::command(async)]
pub fn write_draft(app: AppHandle, draft: Draft) -> Result<(), Failure> {
    write(&drafts_dir(&app)?, &draft).map_err(|error| Failure::WriteDraftFailed {
        cause: Box::new(error.into()),
    })
}

#[tauri::command(async)]
pub fn delete_draft(app: AppHandle, project: String, path: String) -> Result<(), Failure> {
    delete(&drafts_dir(&app)?, &project, &path).map_err(|error| Failure::DeleteDraftFailed {
        cause: Box::new(error.into()),
    })
}

fn drafts_dir(app: &AppHandle) -> Result<PathBuf, Failure> {
    Ok(data_dir(app)?.join(FOLDER_NAME))
}

fn file_name(project: &str, path: &str) -> String {
    format!("{}.json", fingerprint(format!("{project}\0{path}").as_bytes()))
}

fn read(dir: &Path) -> io::Result<Drafts> {
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Drafts::default()),
        Err(error) => return Err(error),
    };
    let mut names = Vec::new();
    for entry in entries {
        let name = entry?.file_name().to_string_lossy().into_owned();
        if name.ends_with(".json") && !name.contains(".damaged-") {
            names.push(name);
        }
    }
    names.sort();
    let mut result = Drafts::default();
    for name in names {
        let parsed = fs::read(dir.join(&name))
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok());
        match parsed {
            Some(draft) => result.drafts.push(draft),
            None => {
                let target = set_aside(dir, &name)?;
                result.damaged.push(target.to_string_lossy().into_owned());
            }
        }
    }
    Ok(result)
}

fn write(dir: &Path, draft: &Draft) -> io::Result<()> {
    create_private_dir(dir)?;
    let name = file_name(&draft.project, &draft.path);
    replace_file(dir, &name, &serde_json::to_vec(draft)?)
}

fn delete(dir: &Path, project: &str, path: &str) -> io::Result<()> {
    match fs::remove_file(dir.join(file_name(project, path))) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

fn create_private_dir(dir: &Path) -> io::Result<()> {
    let mut builder = DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(dir)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn draft(project: &str, path: &str, text: &str) -> Draft {
        Draft {
            project: project.to_owned(),
            path: path.to_owned(),
            fingerprint: "3-0000000000000001".to_owned(),
            text: text.to_owned(),
        }
    }

    #[test]
    fn keeps_one_file_for_each_project_and_path() {
        let dir = TemporaryDir::new();
        let outer = draft("/code", "/code/web/a.ts", "outer");
        let inner = draft("/code/web", "/code/web/a.ts", "inner");
        let windows = draft("C:\\code", "C:\\code\\a.ts", "\u{feff}año 👋\r\n");

        for item in [&outer, &inner, &windows] {
            write(&dir.0, item).unwrap();
        }

        let mut texts: Vec<_> = read(&dir.0).unwrap().drafts.into_iter().map(|d| d.text).collect();
        texts.sort();
        assert_eq!(texts, ["inner", "outer", "\u{feff}año 👋\r\n"]);
    }

    #[test]
    fn replaces_and_deletes_a_draft_without_touching_the_others() {
        let dir = TemporaryDir::new();
        write(&dir.0, &draft("/a", "/a/x", "first")).unwrap();
        write(&dir.0, &draft("/a", "/a/x", "second")).unwrap();
        write(&dir.0, &draft("/b", "/b/x", "other")).unwrap();
        assert_eq!(fs::read_dir(&dir.0).unwrap().count(), 2);

        delete(&dir.0, "/a", "/a/x").unwrap();
        delete(&dir.0, "/a", "/a/x").unwrap();

        assert_eq!(read(&dir.0).unwrap().drafts, [draft("/b", "/b/x", "other")]);
    }

    #[test]
    fn has_no_drafts_before_the_folder_exists() {
        let dir = TemporaryDir::new();

        assert_eq!(read(&dir.0.join("drafts")).unwrap(), Drafts::default());
        delete(&dir.0.join("drafts"), "/a", "/a/x").unwrap();
    }

    #[test]
    fn sets_a_damaged_draft_aside_once_and_keeps_its_contents() {
        let dir = TemporaryDir::new();
        fs::write(dir.0.join(file_name("/a", "/a/x")), "{ \"text\": ").unwrap();
        fs::write(dir.0.join("half.json.tmp"), "half").unwrap();

        let result = read(&dir.0).unwrap();

        assert!(result.drafts.is_empty());
        assert_eq!(fs::read_to_string(&result.damaged[0]).unwrap(), "{ \"text\": ");
        assert_eq!(read(&dir.0).unwrap(), Drafts::default());
    }

    #[cfg(unix)]
    #[test]
    fn keeps_the_drafts_folder_private() {
        use std::os::unix::fs::PermissionsExt;

        let dir = TemporaryDir::new();
        let folder = dir.0.join("data").join("drafts");

        write(&folder, &draft("/a", "/a/.env", "secret")).unwrap();

        assert_eq!(fs::metadata(folder).unwrap().permissions().mode() & 0o777, 0o700);
    }
}
