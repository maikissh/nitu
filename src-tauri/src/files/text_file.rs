use std::fs::{self, File, OpenOptions};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;

use crate::system::failure::Failure;

const MAX_FILE_BYTES: u64 = 10 * 1024 * 1024;
const BLOCK_BYTES: usize = 64 * 1024;
const FNV_OFFSET: u64 = 0xcbf2_9ce4_8422_2325;
const FNV_PRIME: u64 = 0x0000_0100_0000_01b3;

static WRITING: Mutex<()> = Mutex::new(());

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum FileContents {
    Text { text: String, fingerprint: String },
    Unreadable { reason: Reason },
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Reason {
    NotText,
    NotUtf8,
    TooLarge,
    Missing,
    Denied,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum SaveResult {
    Saved { fingerprint: String },
    Conflict,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum FileStamp {
    Found { modified: String, size: u64 },
    Missing,
    Unknown,
}

#[tauri::command(async)]
pub fn stat_files(paths: Vec<PathBuf>) -> Vec<FileStamp> {
    paths.iter().map(|path| stamp(path)).collect()
}

#[tauri::command(async)]
pub fn read_text_file(path: PathBuf) -> Result<FileContents, Failure> {
    read(&path).map_err(|error| Failure::ReadFileFailed {
        cause: Box::new(error.into()),
    })
}

#[tauri::command(async)]
pub fn save_text_file(path: PathBuf, text: String, expected: String) -> Result<SaveResult, Failure> {
    save(&path, &text, &expected).map_err(describe)
}

#[tauri::command(async)]
pub fn overwrite_text_file(path: PathBuf, text: String) -> Result<SaveResult, Failure> {
    overwrite(&path, &text).map_err(describe)
}

fn stamp(path: &Path) -> FileStamp {
    match fs::metadata(path).and_then(|metadata| Ok((metadata.modified()?, metadata.len()))) {
        Ok((modified, size)) => FileStamp::Found {
            modified: nanoseconds(modified),
            size,
        },
        Err(error) => match error.kind() {
            io::ErrorKind::NotFound | io::ErrorKind::NotADirectory => FileStamp::Missing,
            _ => FileStamp::Unknown,
        },
    }
}

fn nanoseconds(time: SystemTime) -> String {
    match time.duration_since(UNIX_EPOCH) {
        Ok(after) => after.as_nanos().to_string(),
        Err(before) => format!("-{}", before.duration().as_nanos()),
    }
}

fn read(path: &Path) -> io::Result<FileContents> {
    match read_bytes(path) {
        Ok(Ok(bytes)) => Ok(contents(bytes)),
        Ok(Err(reason)) => Ok(FileContents::Unreadable { reason }),
        Err(error) => match error.kind() {
            io::ErrorKind::NotFound | io::ErrorKind::NotADirectory => Ok(FileContents::Unreadable {
                reason: Reason::Missing,
            }),
            io::ErrorKind::PermissionDenied => Ok(FileContents::Unreadable {
                reason: Reason::Denied,
            }),
            _ => Err(error),
        },
    }
}

fn read_bytes(path: &Path) -> io::Result<Result<Vec<u8>, Reason>> {
    let metadata = fs::metadata(path)?;
    if !metadata.is_file() {
        return Ok(Err(Reason::NotText));
    }
    if metadata.len() > MAX_FILE_BYTES {
        return Ok(Err(Reason::TooLarge));
    }
    let mut bytes = Vec::new();
    File::open(path)?
        .take(MAX_FILE_BYTES + 1)
        .read_to_end(&mut bytes)?;
    if bytes.len() as u64 > MAX_FILE_BYTES {
        return Ok(Err(Reason::TooLarge));
    }
    Ok(Ok(bytes))
}

fn contents(bytes: Vec<u8>) -> FileContents {
    if bytes.contains(&0) {
        return FileContents::Unreadable {
            reason: Reason::NotText,
        };
    }
    let fingerprint = fingerprint(&bytes);
    match String::from_utf8(bytes) {
        Ok(text) => FileContents::Text { text, fingerprint },
        Err(_) => FileContents::Unreadable {
            reason: Reason::NotUtf8,
        },
    }
}

fn save(path: &Path, text: &str, expected: &str) -> io::Result<SaveResult> {
    let _writing = WRITING.lock().unwrap_or_else(PoisonError::into_inner);
    if fingerprint_on_disk(path)?.is_some_and(|current| current != expected) {
        return Ok(SaveResult::Conflict);
    }
    write(path, text)
}

fn overwrite(path: &Path, text: &str) -> io::Result<SaveResult> {
    let _writing = WRITING.lock().unwrap_or_else(PoisonError::into_inner);
    is_present(path)?;
    write(path, text)
}

fn is_present(path: &Path) -> io::Result<bool> {
    match fs::metadata(path) {
        Ok(metadata) if metadata.is_file() => Ok(true),
        Ok(_) => Err(Failure::NotAFile.into()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(error) => Err(error),
    }
}

fn write(path: &Path, text: &str) -> io::Result<SaveResult> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let mut file = OpenOptions::new().write(true).create(true).truncate(false).open(path)?;
    file.set_len(0)?;
    file.write_all(text.as_bytes())?;
    file.sync_all()?;
    Ok(SaveResult::Saved {
        fingerprint: fingerprint(text.as_bytes()),
    })
}

pub(crate) fn fingerprint(bytes: &[u8]) -> String {
    format_fingerprint(bytes.len() as u64, hash(FNV_OFFSET, bytes))
}

fn fingerprint_on_disk(path: &Path) -> io::Result<Option<String>> {
    if !is_present(path)? {
        return Ok(None);
    }
    let mut file = File::open(path)?;
    let mut block = vec![0; BLOCK_BYTES];
    let mut length = 0;
    let mut state = FNV_OFFSET;
    loop {
        match file.read(&mut block) {
            Ok(0) => return Ok(Some(format_fingerprint(length, state))),
            Ok(count) => {
                length += count as u64;
                state = hash(state, &block[..count]);
            }
            Err(error) if error.kind() == io::ErrorKind::Interrupted => {}
            Err(error) => return Err(error),
        }
    }
}

fn hash(state: u64, bytes: &[u8]) -> u64 {
    bytes.iter().fold(state, |state, byte| {
        (state ^ u64::from(*byte)).wrapping_mul(FNV_PRIME)
    })
}

fn format_fingerprint(length: u64, hash: u64) -> String {
    format!("{length}-{hash:016x}")
}

fn describe(error: io::Error) -> Failure {
    match error.kind() {
        io::ErrorKind::PermissionDenied => Failure::SaveDenied,
        io::ErrorKind::ReadOnlyFilesystem => Failure::DiskReadOnly,
        io::ErrorKind::StorageFull => Failure::DiskFull,
        _ => Failure::SaveFailed {
            cause: Box::new(error.into()),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn file(dir: &TemporaryDir, contents: &[u8]) -> PathBuf {
        let path = dir.0.join("notes.txt");
        fs::write(&path, contents).unwrap();
        path
    }

    fn opened(path: &Path) -> (String, String) {
        match read(path).unwrap() {
            FileContents::Text { text, fingerprint } => (text, fingerprint),
            other => panic!("{other:?}"),
        }
    }

    fn unreadable(path: &Path) -> Reason {
        match read(path).unwrap() {
            FileContents::Unreadable { reason } => reason,
            other => panic!("{other:?}"),
        }
    }

    fn saved(text: &str) -> SaveResult {
        SaveResult::Saved {
            fingerprint: fingerprint(text.as_bytes()),
        }
    }

    #[cfg(windows)]
    #[test]
    fn saves_a_hidden_file() {
        use std::os::windows::fs::OpenOptionsExt;

        let dir = TemporaryDir::new();
        let path = dir.0.join(".env");
        OpenOptions::new()
            .write(true)
            .create_new(true)
            .attributes(0x2)
            .open(&path)
            .unwrap()
            .write_all(b"a long first content")
            .unwrap();

        overwrite(&path, "b").unwrap();

        assert_eq!(fs::read_to_string(&path).unwrap(), "b");
    }

    #[test]
    fn gives_the_same_stamp_until_the_file_changes() {
        let dir = TemporaryDir::new();
        let path = file(&dir, b"one");
        let first = stamp(&path);
        assert!(matches!(first, FileStamp::Found { size: 3, .. }));
        assert_eq!(stamp(&path), first);

        let later = SystemTime::now() + std::time::Duration::from_secs(5);
        File::options()
            .write(true)
            .open(&path)
            .unwrap()
            .set_modified(later)
            .unwrap();
        assert_ne!(stamp(&path), first);

        fs::write(&path, "longer").unwrap();
        assert!(matches!(stamp(&path), FileStamp::Found { size: 6, .. }));
    }

    #[test]
    fn says_which_of_the_files_are_missing() {
        let dir = TemporaryDir::new();
        let path = file(&dir, b"");

        let found = stat_files(vec![path.clone(), dir.0.join("gone"), path.join("inside")]);

        assert!(matches!(found[0], FileStamp::Found { .. }));
        assert_eq!(found[1..], [FileStamp::Missing, FileStamp::Missing]);
    }

    #[cfg(unix)]
    #[test]
    fn does_not_take_a_denied_file_for_a_deleted_one() {
        use std::os::unix::fs::PermissionsExt;

        let dir = TemporaryDir::new();
        let path = file(&dir, b"old");
        fs::set_permissions(&dir.0, fs::Permissions::from_mode(0o000)).unwrap();

        let found = stamp(&path);
        fs::set_permissions(&dir.0, fs::Permissions::from_mode(0o700)).unwrap();

        assert_eq!(found, FileStamp::Unknown);
    }

    #[cfg(unix)]
    #[test]
    fn looks_at_the_target_of_a_link() {
        use std::os::unix::fs::symlink;

        let dir = TemporaryDir::new();
        let target = file(&dir, b"old");
        let link = dir.0.join("link");
        symlink(&target, &link).unwrap();
        assert_eq!(stamp(&link), stamp(&target));

        fs::write(&target, "newer").unwrap();
        assert!(matches!(stamp(&link), FileStamp::Found { size: 5, .. }));
        fs::remove_file(&target).unwrap();
        assert_eq!(stamp(&link), FileStamp::Missing);
    }

    #[test]
    fn keeps_the_fingerprint_stable_between_versions() {
        assert_eq!(fingerprint(b""), "0-cbf29ce484222325");
        assert_eq!(fingerprint(b"a"), "1-af63dc4c8601ec8c");
        assert_eq!(fingerprint(b"foobar"), "6-85944171f73967e8");
    }

    #[test]
    fn gives_the_same_fingerprint_to_a_file_of_several_blocks() {
        let dir = TemporaryDir::new();
        let bytes = b"abc".repeat(BLOCK_BYTES);
        let path = file(&dir, &bytes);

        assert_eq!(fingerprint_on_disk(&path).unwrap(), Some(fingerprint(&bytes)));
    }

    #[test]
    fn reads_the_text_and_the_fingerprint_of_its_bytes() {
        let dir = TemporaryDir::new();
        let path = file(&dir, "año 🙂\n".as_bytes());

        let (text, found) = opened(&path);

        assert_eq!(text, "año 🙂\n");
        assert_eq!(found, fingerprint("año 🙂\n".as_bytes()));
    }

    #[test]
    fn keeps_the_bom_and_the_line_endings_when_reading_and_saving() {
        let dir = TemporaryDir::new();
        let bytes = b"\xef\xbb\xbfone\r\ntwo\n";
        let path = file(&dir, bytes);

        let (text, found) = opened(&path);
        assert_eq!(text, "\u{feff}one\r\ntwo\n");

        assert_eq!(save(&path, &text, &found).unwrap(), saved(&text));
        assert_eq!(fs::read(&path).unwrap(), bytes);
    }

    #[test]
    fn does_not_show_a_file_that_is_not_text() {
        let dir = TemporaryDir::new();

        assert_eq!(unreadable(&file(&dir, b"PNG\0\xff")), Reason::NotText);
        assert_eq!(unreadable(&dir.0), Reason::NotText);
    }

    #[test]
    fn does_not_show_text_that_is_not_utf8() {
        let dir = TemporaryDir::new();

        assert_eq!(unreadable(&file(&dir, b"a\xf1o")), Reason::NotUtf8);
    }

    #[test]
    fn does_not_show_a_file_over_the_size_limit() {
        let dir = TemporaryDir::new();
        let path = file(&dir, &vec![b'a'; MAX_FILE_BYTES as usize]);
        assert_eq!(opened(&path).0.len() as u64, MAX_FILE_BYTES);

        fs::write(&path, vec![b'a'; MAX_FILE_BYTES as usize + 1]).unwrap();

        assert_eq!(unreadable(&path), Reason::TooLarge);
    }

    #[test]
    fn reports_a_file_that_does_not_exist() {
        let dir = TemporaryDir::new();

        assert_eq!(unreadable(&dir.0.join("missing")), Reason::Missing);
        assert_eq!(unreadable(&file(&dir, b"").join("inside")), Reason::Missing);
    }

    #[test]
    fn saves_when_the_file_is_still_the_one_that_was_read() {
        let dir = TemporaryDir::new();
        let path = file(&dir, b"a longer text");
        let (_, found) = opened(&path);

        let result = save(&path, "short", &found).unwrap();

        assert_eq!(result, saved("short"));
        assert_eq!(opened(&path), ("short".to_owned(), fingerprint(b"short")));
    }

    #[test]
    fn does_not_write_when_the_file_changed_on_disk() {
        let dir = TemporaryDir::new();
        let path = file(&dir, b"read");
        let (_, found) = opened(&path);
        fs::write(&path, "rest").unwrap();

        assert_eq!(save(&path, "mine", &found).unwrap(), SaveResult::Conflict);
        assert_eq!(fs::read_to_string(&path).unwrap(), "rest");
    }

    #[test]
    fn overwrites_a_changed_file_only_when_asked() {
        let dir = TemporaryDir::new();
        let path = file(&dir, b"theirs");

        assert_eq!(overwrite(&path, "mine").unwrap(), saved("mine"));
        assert_eq!(fs::read_to_string(&path).unwrap(), "mine");
    }

    #[test]
    fn creates_a_deleted_file_again_with_its_folder() {
        let dir = TemporaryDir::new();
        let path = dir.0.join("src").join("main.ts");

        assert_eq!(save(&path, "one", "old").unwrap(), saved("one"));
        fs::remove_file(&path).unwrap();
        assert_eq!(overwrite(&path, "two").unwrap(), saved("two"));

        assert_eq!(fs::read_to_string(&path).unwrap(), "two");
    }

    #[test]
    fn does_not_save_over_a_folder() {
        let dir = TemporaryDir::new();

        for result in [save(&dir.0, "text", "old"), overwrite(&dir.0, "text")] {
            assert_eq!(
                describe(result.unwrap_err()),
                Failure::SaveFailed {
                    cause: Box::new(Failure::NotAFile)
                }
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn writes_into_the_target_of_a_link() {
        use std::os::unix::fs::symlink;

        let dir = TemporaryDir::new();
        let target = file(&dir, b"old");
        let link = dir.0.join("link");
        symlink(&target, &link).unwrap();
        let (_, found) = opened(&link);

        save(&link, "new", &found).unwrap();

        assert!(fs::symlink_metadata(&link).unwrap().is_symlink());
        assert_eq!(fs::read_to_string(&target).unwrap(), "new");
    }

    #[cfg(unix)]
    #[test]
    fn keeps_the_permissions_of_the_file() {
        use std::os::unix::fs::PermissionsExt;

        let dir = TemporaryDir::new();
        let path = file(&dir, b"old");
        fs::set_permissions(&path, fs::Permissions::from_mode(0o751)).unwrap();
        let (_, found) = opened(&path);

        save(&path, "new", &found).unwrap();

        let mode = fs::metadata(&path).unwrap().permissions().mode();
        assert_eq!(mode & 0o777, 0o751);
    }

    #[cfg(unix)]
    #[test]
    fn reports_a_denied_file_and_does_not_write_a_read_only_one() {
        use std::os::unix::fs::PermissionsExt;

        let dir = TemporaryDir::new();
        let path = file(&dir, b"old");

        fs::set_permissions(&path, fs::Permissions::from_mode(0o000)).unwrap();
        assert_eq!(unreadable(&path), Reason::Denied);
        fs::set_permissions(&path, fs::Permissions::from_mode(0o444)).unwrap();
        let error = overwrite(&path, "new").unwrap_err();

        assert_eq!(describe(error), Failure::SaveDenied);
        assert_eq!(fs::read_to_string(&path).unwrap(), "old");
    }
}
