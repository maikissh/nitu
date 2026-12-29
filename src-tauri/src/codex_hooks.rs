const EVENTS: [(&str, u8); 6] = [
    ("UserPromptSubmit", 5),
    ("PreToolUse", 5),
    ("PostToolUse", 5),
    ("PermissionRequest", 5),
    ("Stop", 5),
    ("Interrupt", 3),
];
pub const COMMAND: &str = r#""$NITU_HOOK_PROGRAM" --nitu-hook"#;
const WINDOWS_COMMAND: &str = r#""%NITU_HOOK_PROGRAM%" --nitu-hook"#;

pub fn args() -> Vec<String> {
    EVENTS
        .iter()
        .flat_map(|(event, timeout)| {
            let definition = format!(
                "hooks.{event}=[{{hooks=[{{type='command',command='{COMMAND}',commandWindows='{WINDOWS_COMMAND}',timeout={timeout}}}]}}]"
            );
            ["-c".into(), definition]
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::hook_messenger;

    #[test]
    fn calls_the_messenger_with_what_the_terminal_of_nitu_says() {
        assert!(COMMAND.contains(hook_messenger::PROGRAM));
        assert!(COMMAND.ends_with(hook_messenger::ARGUMENT));
        assert!(WINDOWS_COMMAND.contains(hook_messenger::PROGRAM));
        assert!(WINDOWS_COMMAND.ends_with(hook_messenger::ARGUMENT));
        assert_eq!(args().len(), EVENTS.len() * 2);
    }
}
