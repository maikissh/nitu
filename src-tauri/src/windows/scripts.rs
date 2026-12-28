use std::path::Path;

pub fn shell_command_line(program: &Path, args: &[String]) -> Option<(String, Vec<String>)> {
    let script = program
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case("cmd"));
    if !script {
        return None;
    }
    let shell = std::env::var("ComSpec").unwrap_or_else(|_| "cmd.exe".into());
    let path = program.display().to_string();
    let mut all = vec!["/d".into(), "/c".into(), "call".into(), path];
    all.extend_from_slice(args);
    Some((shell, all))
}
