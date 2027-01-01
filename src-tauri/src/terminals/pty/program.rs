use super::*;

#[cfg(target_os = "linux")]
pub(super) fn command_line(pid: i32) -> Option<String> {
    let bytes = std::fs::read(format!("/proc/{pid}/cmdline")).ok()?;
    let line = String::from_utf8_lossy(&bytes)
        .split_terminator('\0')
        .collect::<Vec<_>>()
        .join(" ");
    shortened(line)
}

// De un proceso de otro usuario, como `sudo`, macOS solo dice el nombre.
#[cfg(target_os = "macos")]
pub(super) fn command_line(pid: i32) -> Option<String> {
    use crate::macos::processes;

    let id = u32::try_from(pid).ok()?;
    let arguments = processes::strings(id).map(|strings| {
        strings
            .arguments
            .iter()
            .map(|argument| String::from_utf8_lossy(argument))
            .collect::<Vec<_>>()
            .join(" ")
    });
    arguments
        .and_then(shortened)
        .or_else(|| processes::process(id).and_then(|process| shortened(process.name)))
}

#[cfg(any(target_os = "linux", target_os = "macos"))]
pub(super) fn shortened(line: String) -> Option<String> {
    (!line.is_empty()).then(|| line.chars().take(MAX_COMMAND_LENGTH).collect())
}
