use std::path::{Path, PathBuf};

pub fn find(program: &str, path: &str) -> Option<PathBuf> {
    if program.is_empty() || program.contains(['/', '\\']) {
        return None;
    }
    let names = if cfg!(windows) {
        vec![format!("{program}.exe"), format!("{program}.cmd")]
    } else {
        vec![program.to_owned()]
    };
    std::env::split_paths(path)
        .filter(|folder| folder.is_absolute())
        .flat_map(|folder| names.iter().map(move |name| folder.join(name)))
        .find(|file| is_executable(file))
}

#[cfg(unix)]
fn is_executable(path: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;
    path.metadata()
        .is_ok_and(|meta| meta.is_file() && meta.permissions().mode() & 0o111 != 0)
}

#[cfg(not(unix))]
fn is_executable(path: &Path) -> bool {
    path.is_file()
}

pub fn command_line(program: &Path, args: Vec<String>) -> (String, Vec<String>) {
    let path = program.display().to_string();
    let script = program
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case("cmd"));
    if !(cfg!(windows) && script) {
        return (path, args);
    }
    let shell = std::env::var("ComSpec").unwrap_or_else(|_| "cmd.exe".into());
    let mut all = vec!["/d".into(), "/c".into(), "call".into(), path];
    all.extend(args);
    (shell, all)
}

pub fn user_path() -> String {
    user_variable("PATH").unwrap_or_default()
}

pub fn user_variable(name: &str) -> Option<String> {
    shell_variable(name)
        .or_else(|| std::env::var(name).ok())
        .filter(|value| !value.is_empty())
}

#[cfg(unix)]
fn shell_variable(name: &str) -> Option<String> {
    use std::io::{BufRead, BufReader};
    use std::os::unix::process::CommandExt;
    use std::process::{Command, Stdio};
    use std::sync::mpsc::channel;
    use std::thread;
    use std::time::Duration;

    const TIMEOUT: Duration = Duration::from_secs(3);
    const MARK: &str = "__NITU_ENV__";
    const SIGKILL: i32 = 9;

    unsafe extern "C" {
        fn setsid() -> i32;
        fn kill(pid: i32, signal: i32) -> i32;
    }

    let mut command = Command::new(crate::pty::user_shell());
    command
        .args(["-i", "-l", "-c"])
        .arg(format!("echo {MARK}; command env; echo {MARK}"))
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    unsafe {
        command.pre_exec(|| {
            setsid();
            Ok(())
        });
    }
    let mut child = command.spawn().ok()?;
    let output = child.stdout.take()?;
    let (found, value) = channel();
    let prefix = format!("{name}=");
    thread::spawn(move || {
        let mut inside = false;
        let mut value = None;
        for line in BufReader::new(output).split(b'\n').map_while(Result::ok) {
            let line = String::from_utf8_lossy(&line);
            if line.ends_with(MARK) {
                if inside {
                    break;
                }
                inside = true;
            } else if inside && let Some(found) = line.strip_prefix(&prefix) {
                value = Some(found.to_owned());
            }
        }
        let _ = found.send(value);
    });
    let value = value.recv_timeout(TIMEOUT).ok().flatten();
    unsafe { kill(-child.id().cast_signed(), SIGKILL) };
    let _ = child.wait();
    value.filter(|value| !value.is_empty())
}

#[cfg(not(unix))]
fn shell_variable(_name: &str) -> Option<String> {
    None
}

#[cfg(all(test, unix))]
mod tests {
    use std::fs;
    use std::os::unix::fs::PermissionsExt;

    use super::*;
    use crate::temporary_dir::TemporaryDir;

    fn file(path: &Path, mode: u32) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, "").unwrap();
        fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
    }

    #[test]
    fn finds_the_first_executable_in_the_full_folders_of_the_path() {
        let dir = TemporaryDir::new();
        let [first, second, third] = ["first", "my bin", "third"].map(|name| dir.0.join(name));
        file(&first.join("claude"), 0o644);
        file(&second.join("claude"), 0o755);
        file(&third.join("claude"), 0o755);
        fs::create_dir_all(first.join("opencode")).unwrap();
        let path = format!("relative::{}:{}:{}", first.display(), second.display(), third.display());

        assert_eq!(find("claude", &path), Some(second.join("claude")));
        assert_eq!(find("opencode", &path), None);
        assert_eq!(find("codex", &path), None);
    }

    #[test]
    fn does_not_search_for_a_path_or_an_empty_name() {
        let dir = TemporaryDir::new();
        file(&dir.0.join("bin").join("claude"), 0o755);
        let path = dir.0.display().to_string();

        for program in ["", "bin/claude", "bin\\claude", "/bin/sh"] {
            assert_eq!(find(program, &path), None);
        }
    }
}
