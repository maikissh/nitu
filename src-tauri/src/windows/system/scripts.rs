use std::path::Path;

use crate::system::failure::Failure;
use crate::system::programs::Line;

const VARIABLE: &str = "NITU_CMD_";
const MAX_LINE: usize = 8000;

pub fn is_script(program: &Path) -> bool {
    program
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case("cmd"))
}

pub fn shell_command_line(program: &Path, args: &[String]) -> Result<Line, Failure> {
    let shell = std::env::var("ComSpec").unwrap_or_else(|_| "cmd.exe".into());
    let mut line: Vec<String> = ["/d", "/v:off", "/c"].map(String::from).into();
    let mut env = Vec::new();
    let mut length = 0;
    let values = std::iter::once(program.display().to_string()).chain(args.iter().cloned());
    for (number, value) in values.enumerate() {
        let quoted = quoted(&value)?;
        length += quoted.encode_utf16().count() + 1;
        let name = format!("{VARIABLE}{number}");
        line.push(format!("%{name}%"));
        env.push((name, quoted));
    }
    if length > MAX_LINE {
        return Err(Failure::ArgumentsTooLong);
    }
    Ok(Line {
        program: shell,
        args: line,
        env,
    })
}

fn quoted(value: &str) -> Result<String, Failure> {
    if value.contains(['"', '\r', '\n', '\0']) {
        return Err(Failure::ArgumentNotSafe {
            argument: value.into(),
        });
    }
    let backslashes = value.len() - value.trim_end_matches('\\').len();
    Ok(format!("\"{value}{}\"", "\\".repeat(backslashes)))
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    #[test]
    fn takes_only_a_cmd_as_a_script() {
        assert!(is_script(Path::new(r"C:\my bin\codex.cmd")));
        assert!(is_script(Path::new(r"C:\bin\codex.CMD")));
        assert!(!is_script(Path::new(r"C:\bin\codex.exe")));
        assert!(!is_script(Path::new(r"C:\bin\codex")));
    }

    #[test]
    fn gives_every_argument_whole_to_the_program_behind_a_cmd() {
        let dir = TemporaryDir::new();
        let folder = dir.0.join("Ana & Luis (100%) ^ ñ");
        fs::create_dir_all(&folder).unwrap();
        fs::write(folder.join("echo.js"), "process.stdout.write(JSON.stringify(process.argv.slice(2)))").unwrap();
        let script = folder.join("agent.cmd");
        fs::write(&script, "@ECHO off\r\nnode \"%~dp0echo.js\" %*\r\n").unwrap();
        let args = [
            "a&b", "x|y", "c^d", "%PATH%", "100%", "<in>", "(e)", "two words", "", "!f!", r"C:\end\",
            "& echo hacked",
        ]
        .map(String::from);

        let line = shell_command_line(&script, &args).unwrap();
        let output = crate::system::environment::command(line.program)
            .args(line.args)
            .envs(line.env)
            .output()
            .unwrap();

        assert!(output.status.success(), "{output:?}");
        let received: Vec<String> = serde_json::from_slice(&output.stdout).unwrap();
        assert_eq!(received, args);
    }

    #[test]
    fn rejects_what_cmd_cannot_receive() {
        let script = Path::new(r"C:\bin\codex.cmd");
        for argument in ["say \"hi\"", "one\ntwo", "one\rtwo"] {
            assert!(matches!(
                shell_command_line(script, &[argument.to_owned()]),
                Err(Failure::ArgumentNotSafe { .. })
            ));
        }
        assert!(matches!(
            shell_command_line(script, &["a".repeat(9000)]),
            Err(Failure::ArgumentsTooLong)
        ));
    }
}
