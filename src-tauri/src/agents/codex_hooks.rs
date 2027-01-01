use crate::windows::agents::hook_commands;

const EVENTS: [(&str, u8); 6] = [
    ("UserPromptSubmit", 5),
    ("PreToolUse", 5),
    ("PostToolUse", 5),
    ("PermissionRequest", 5),
    ("Stop", 5),
    ("Interrupt", 3),
];
pub const COMMAND: &str = r#""$NITU_HOOK_PROGRAM" --nitu-hook"#;

pub fn args() -> Vec<String> {
    let windows = hook_commands::codex();
    let other = if cfg!(windows) { &windows } else { COMMAND };
    EVENTS
        .iter()
        .flat_map(|(event, timeout)| {
            let definition = format!(
                "hooks.{event}=[{{hooks=[{{type='command',command='{other}',commandWindows='{windows}',timeout={timeout}}}]}}]"
            );
            ["-c".into(), definition]
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::agents::hook_messenger;

    #[test]
    fn calls_the_messenger_with_what_the_terminal_of_nitu_says() {
        assert!(COMMAND.contains(hook_messenger::PROGRAM));
        assert!(COMMAND.ends_with(hook_messenger::ARGUMENT));
        assert!(hook_commands::powershell().contains(hook_messenger::PROGRAM));
        assert!(!cfg!(windows) || args().iter().all(|arg| !arg.contains(['"', '%'])));
        assert_eq!(args().len(), EVENTS.len() * 2);
    }
}
