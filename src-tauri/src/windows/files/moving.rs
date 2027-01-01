use std::fs::{self, OpenOptions};
use std::io;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::fs::OpenOptionsExt;
use std::path::Path;
use std::thread;
use std::time::Duration;

const ACCESS_DENIED: i32 = 5;
const SHARING_VIOLATION: i32 = 32;
const LOCK_VIOLATION: i32 = 33;
const DELETE_ACCESS: u32 = 0x0001_0000;
const SHARE_ALL: u32 = 0x7;
const BACKUP_SEMANTICS: u32 = 0x0200_0000;
const OPEN_REPARSE_POINT: u32 = 0x0020_0000;
const WAITS_MS: [u64; 5] = [20, 50, 100, 200, 400];

pub fn is_held(path: &Path, error: &io::Error) -> bool {
    match error.raw_os_error() {
        Some(SHARING_VIOLATION | LOCK_VIOLATION) => true,
        Some(ACCESS_DENIED) => path.is_dir() && holds_something(path),
        _ => false,
    }
}

fn holds_something(folder: &Path) -> bool {
    let opened = OpenOptions::new()
        .access_mode(DELETE_ACCESS)
        .share_mode(SHARE_ALL)
        .custom_flags(BACKUP_SEMANTICS | OPEN_REPARSE_POINT)
        .open(folder);
    match opened {
        Ok(_) => true,
        Err(error) => error.raw_os_error() == Some(SHARING_VIOLATION),
    }
}

pub fn rename_retrying(from: &Path, to: &Path) -> io::Result<()> {
    for wait in WAITS_MS {
        match fs::rename(from, to) {
            Err(error)
                if matches!(
                    error.raw_os_error(),
                    Some(ACCESS_DENIED | SHARING_VIOLATION | LOCK_VIOLATION)
                ) =>
            {
                thread::sleep(Duration::from_millis(wait));
            }
            done => return done,
        }
    }
    fs::rename(from, to)
}

pub fn rename_without_replacing(from: &Path, to: &Path) -> io::Result<()> {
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
    if from == to {
        return Err(io::ErrorKind::AlreadyExists.into());
    }
    let (old, new) = (wide(from), wide(to));
    if unsafe { MoveFileExW(old.as_ptr(), new.as_ptr(), 0) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::io::Read;
    use std::process::{Command, Stdio};

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn hold(path: &Path) -> fs::File {
        OpenOptions::new().read(true).share_mode(0x3).open(path).unwrap()
    }

    #[test]
    fn waits_for_whoever_holds_a_file_for_an_instant() {
        let dir = TemporaryDir::new();
        let (from, to) = (dir.0.join("new"), dir.0.join("data.json"));
        fs::write(&from, "new").unwrap();
        fs::write(&to, "old").unwrap();
        let held = hold(&to);
        let release = thread::spawn(move || {
            thread::sleep(Duration::from_millis(100));
            drop(held);
        });

        rename_retrying(&from, &to).unwrap();

        release.join().unwrap();
        assert_eq!(fs::read_to_string(&to).unwrap(), "new");
    }

    #[test]
    fn gives_up_when_the_file_is_not_released() {
        let dir = TemporaryDir::new();
        let (from, to) = (dir.0.join("new"), dir.0.join("data.json"));
        fs::write(&from, "new").unwrap();
        fs::write(&to, "old").unwrap();
        let held = hold(&to);

        assert!(rename_retrying(&from, &to).is_err());

        drop(held);
        assert_eq!(fs::read_to_string(&to).unwrap(), "old");
    }

    #[test]
    fn knows_a_folder_with_an_open_file_or_a_program_inside() {
        let dir = TemporaryDir::new();
        let folder = dir.0.join("busy");
        let moved = dir.0.join("moved");
        fs::create_dir(&folder).unwrap();
        fs::write(folder.join("a.txt"), "a").unwrap();
        let refused = || {
            let error = fs::rename(&folder, &moved).unwrap_err();
            assert!(is_held(&folder, &error), "{error:?}");
        };

        let held = hold(&folder.join("a.txt"));
        refused();
        drop(held);

        let mut program = Command::new("cmd")
            .args(["/d", "/c", "echo ready&& set /p nitu="])
            .current_dir(&folder)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let started = program.stdout.as_mut().unwrap().read(&mut [0]).unwrap();
        assert_eq!(started, 1);
        refused();
        program.kill().unwrap();
        program.wait().unwrap();
    }

    #[test]
    fn does_not_copy_to_another_drive() {
        let dir = TemporaryDir::new();
        let file = dir.0.join("a.ts");
        fs::write(&file, "a").unwrap();
        let own = dir.0.to_string_lossy().chars().next().unwrap().to_ascii_uppercase();
        let Some(other) = ('C'..='Z')
            .filter(|&letter| letter != own)
            .map(|letter| format!("{letter}:\\"))
            .find(|drive| Path::new(drive).is_dir())
        else {
            return;
        };
        let target = Path::new(&other).join(format!("nitu-test-{}.ts", std::process::id()));

        let error = rename_without_replacing(&file, &target).unwrap_err();

        if error.kind() == io::ErrorKind::ReadOnlyFilesystem {
            return;
        }
        assert_eq!(error.kind(), io::ErrorKind::CrossesDevices);
        assert!(file.is_file() && !target.exists());
    }
}
