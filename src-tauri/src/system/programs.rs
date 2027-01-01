use std::collections::HashMap;
use std::path::{Path, PathBuf};

use crate::system::environment;
use crate::system::failure::Failure;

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

pub fn find_first(programs: &[String], path: &str) -> Option<PathBuf> {
    programs.iter().find_map(|program| find(program, path))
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

pub fn is_script(program: &Path) -> bool {
    #[cfg(windows)]
    return crate::windows::system::scripts::is_script(program);
    #[cfg(not(windows))]
    {
        let _ = program;
        false
    }
}

pub struct Line {
    pub program: String,
    pub args: Vec<String>,
    pub env: Vec<(String, String)>,
}

pub fn command_line(program: &Path, args: Vec<String>) -> Result<Line, Failure> {
    #[cfg(windows)]
    if is_script(program) {
        return crate::windows::system::scripts::shell_command_line(program, &args);
    }
    Ok(Line {
        program: program.display().to_string(),
        args,
        env: Vec::new(),
    })
}

pub fn user_path() -> String {
    user_variables(&["PATH"]).remove("PATH").unwrap_or_default()
}

pub fn user_variable(name: &str) -> Option<String> {
    user_variables(&[name]).remove(name)
}

pub fn user_variables(names: &[&str]) -> HashMap<String, String> {
    let mut shell = shell_variables(names);
    names
        .iter()
        .filter_map(|name| {
            let value = shell.remove(*name).or_else(|| environment::var(name))?;
            (!value.is_empty()).then(|| ((*name).to_owned(), value))
        })
        .collect()
}

#[cfg(unix)]
fn shell_variables(names: &[&str]) -> HashMap<String, String> {
    use std::io::{BufRead, BufReader};
    use std::os::unix::process::CommandExt;
    use std::process::Stdio;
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

    let mut command = crate::system::environment::command(crate::terminals::pty::user_shell());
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
    let Ok(mut child) = command.spawn() else {
        return HashMap::new();
    };
    let Some(output) = child.stdout.take() else {
        return HashMap::new();
    };
    let (found, values) = channel();
    let names: Vec<String> = names.iter().map(|name| (*name).to_owned()).collect();
    thread::spawn(move || {
        let mut inside = false;
        let mut values = HashMap::new();
        for line in BufReader::new(output).split(b'\n').map_while(Result::ok) {
            let line = String::from_utf8_lossy(&line);
            if line.ends_with(MARK) {
                if inside {
                    break;
                }
                inside = true;
            } else if inside
                && let Some((name, value)) = line.split_once('=')
                && names.iter().any(|wanted| wanted == name)
            {
                values.insert(name.to_owned(), value.to_owned());
            }
        }
        let _ = found.send(values);
    });
    let values = values.recv_timeout(TIMEOUT).unwrap_or_default();
    unsafe { kill(-child.id().cast_signed(), SIGKILL) };
    let _ = child.wait();
    values
}

#[cfg(not(unix))]
fn shell_variables(_names: &[&str]) -> HashMap<String, String> {
    HashMap::new()
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn file(path: &Path, mode: u32) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, "").unwrap();
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
        }
        #[cfg(not(unix))]
        let _ = mode;
    }

    #[cfg(unix)]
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
    fn takes_the_first_name_that_is_installed() {
        let dir = TemporaryDir::new();
        let installed = dir.0.join(format!("kimi-code{}", std::env::consts::EXE_SUFFIX));
        file(&installed, 0o755);
        let path = dir.0.display().to_string();
        let names = ["kimi", "kimi-code"].map(str::to_owned);

        assert_eq!(find_first(&names, &path), Some(installed));
        assert_eq!(find_first(&names[..1], &path), None);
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

    #[cfg(windows)]
    #[test]
    fn finds_exe_and_cmd_programs_and_not_a_name_without_extension() {
        let dir = TemporaryDir::new();
        let [first, second] = ["first", "my bin"].map(|name| dir.0.join(name));
        file(&first.join("claude"), 0o755);
        file(&second.join("claude.exe"), 0o755);
        file(&second.join("claude.cmd"), 0o755);
        file(&second.join("codex.cmd"), 0o755);
        let path = format!("relative;;{};{}", first.display(), second.display());

        assert_eq!(find("claude", &path), Some(second.join("claude.exe")));
        assert_eq!(find("codex", &path), Some(second.join("codex.cmd")));
        assert_eq!(find("opencode", &path), None);
    }

    #[cfg(windows)]
    #[test]
    fn runs_a_cmd_with_spaces_in_its_path_and_its_arguments() {
        let dir = TemporaryDir::new();
        let script = dir.0.join("my bin").join("my agent.cmd");
        file(&script, 0o755);
        fs::write(&script, "@echo off\r\necho [%~1][%~2]\r\n").unwrap();

        let line = command_line(&script, vec!["a b".to_owned(), "c".to_owned()]).unwrap();
        let output = crate::system::environment::command(line.program)
            .args(line.args)
            .envs(line.env)
            .output()
            .unwrap();

        assert!(output.status.success());
        assert_eq!(String::from_utf8_lossy(&output.stdout), "[a b][c]\r\n");
    }
}
