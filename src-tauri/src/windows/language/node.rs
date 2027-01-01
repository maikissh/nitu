use std::path::PathBuf;

use crate::system::environment;
use crate::windows::system::scripts::is_script;

pub fn real(node: PathBuf, path: &str) -> PathBuf {
    if !is_script(&node) {
        return node;
    }
    environment::command(&node)
        .env("PATH", path)
        .args(["-p", "process.execPath"])
        .output()
        .ok()
        .and_then(|output| String::from_utf8(output.stdout).ok())
        .map(|told| PathBuf::from(told.trim()))
        .filter(|told| told.is_absolute() && told.is_file())
        .unwrap_or(node)
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;
    use crate::language::type_errors::{LOW_MEMORY_FLAG, WEB_SCRIPT};

    const MOST: usize = 32_000;
    const LONGEST_PATH: usize = 260;

    fn written(argument: &str) -> usize {
        let quotes = argument.is_empty() || argument.contains([' ', '\t']);
        let mut length = if quotes { 2 } else { 0 };
        let mut backslashes = 0;
        for character in argument.chars() {
            if character == '"' {
                length += backslashes + 1;
            }
            backslashes = if character == '\\' { backslashes + 1 } else { 0 };
            length += character.len_utf16();
        }
        length + if quotes { backslashes } else { 0 }
    }

    #[test]
    fn counts_the_quotes_and_the_backslashes_that_are_added() {
        assert_eq!(written("a"), 1);
        assert_eq!(written(r#"say "x""#), 11);
        assert_eq!(written(r#"a\"b"#), 6);
        assert_eq!(written(r"end of \"), 11);
    }

    #[test]
    fn sends_the_web_script_within_what_windows_takes() {
        let arguments = [
            LOW_MEMORY_FLAG,
            "--input-type=module",
            "--eval",
            WEB_SCRIPT,
            "--",
            "--check",
        ];
        let paths = 2 * (LONGEST_PATH + 3);

        let length: usize = paths + arguments.map(|argument| written(argument) + 1).iter().sum::<usize>();

        assert!(length < MOST, "{length}");
    }

    #[test]
    fn finds_the_node_behind_a_cmd() {
        let dir = TemporaryDir::new();
        let shim = dir.0.join("mi node ñ").join("node.cmd");
        fs::create_dir_all(shim.parent().unwrap()).unwrap();
        fs::write(&shim, "@node %*\r\n").unwrap();

        let path = std::env::var("PATH").unwrap();
        let found = real(shim, &path);

        assert!(found.extension().is_some_and(|extension| extension.eq_ignore_ascii_case("exe")));
        assert_eq!(real(found.clone(), &path), found);
    }
}
