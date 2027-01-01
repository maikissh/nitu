use crate::agents::hook_messenger::{ADDRESS, AGENT, ARGUMENT, AUTH, PROGRAM};

const BASE64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

pub fn codex() -> String {
    encoded(&powershell())
}

pub fn powershell() -> String {
    format!("if ($env:{PROGRAM}) {{ & $env:{PROGRAM} {ARGUMENT} | Out-Null }}; exit 0")
}

pub fn powershell_for_owner(agent: &str, reply: Option<&str>) -> String {
    let value = |name: &str| format!("(Get-Item Env:{name} -ErrorAction Ignore).Value");
    let (program, owner) = (value(PROGRAM), value(AGENT));
    let send = format!(
        "if ((Test-Path Env:{PROGRAM}) -and {owner} -eq '{agent}') {{ & {program} {ARGUMENT} | Out-Null }}"
    );
    let answer = reply.map(|reply| format!("Write-Output '{reply}'; ")).unwrap_or_default();
    format!("{send}; {answer}exit 0")
}

pub fn powershell_with_copies(prefix: &str) -> String {
    format!(
        "if ($env:{prefix}{PROGRAM}) {{ $env:{ADDRESS} = $env:{prefix}{ADDRESS}; $env:{AUTH} = $env:{prefix}{AUTH}; & $env:{prefix}{PROGRAM} {ARGUMENT} | Out-Null }}; exit 0"
    )
}

pub fn cmd_for_owner(agent: &str, reply: Option<&str>) -> String {
    let send = format!(r#"(if defined {PROGRAM} if "%{AGENT}%"=="{agent}" "%{PROGRAM}%" {ARGUMENT} >nul)"#);
    let answer = reply.map_or("ver >nul".into(), |reply| format!("echo {reply}"));
    format!("{send} & {answer}")
}

pub fn unquoted_for_owner(agent: &str, reply: Option<&str>) -> String {
    let command = encoded(&powershell_for_owner(agent, reply));
    format!("{command} & rem {ARGUMENT}")
}

fn encoded(script: &str) -> String {
    let script = format!("$ProgressPreference = 'SilentlyContinue'; {script}");
    let bytes: Vec<u8> = script.encode_utf16().flat_map(u16::to_le_bytes).collect();
    format!("powershell -NoProfile -EncodedCommand {}", base64(&bytes))
}

fn base64(bytes: &[u8]) -> String {
    let mut text = String::new();
    for chunk in bytes.chunks(3) {
        let mut group = [0; 4];
        group[1..=chunk.len()].copy_from_slice(chunk);
        let group = u32::from_be_bytes(group);
        for index in 0..4 {
            let digit = (group >> (18 - 6 * index)) & 63;
            text.push(if index <= chunk.len() { BASE64[digit as usize].into() } else { '=' });
        }
    }
    text
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn answers_after_calling_the_messenger_only_for_its_owner() {
        assert_eq!(
            powershell_for_owner("grok", Some("{}")),
            "if ((Test-Path Env:NITU_HOOK_PROGRAM) -and (Get-Item Env:NITU_HOOK_AGENT -ErrorAction Ignore).Value -eq 'grok') { & (Get-Item Env:NITU_HOOK_PROGRAM -ErrorAction Ignore).Value --nitu-hook | Out-Null }; Write-Output '{}'; exit 0"
        );
        assert_eq!(
            cmd_for_owner("zcode", None),
            r#"(if defined NITU_HOOK_PROGRAM if "%NITU_HOOK_AGENT%"=="zcode" "%NITU_HOOK_PROGRAM%" --nitu-hook >nul) & ver >nul"#
        );
        assert!(cmd_for_owner("antigravity", Some("{}")).ends_with(" & echo {}"));
    }

    #[test]
    fn writes_commands_that_no_console_has_to_unquote() {
        assert_eq!(base64(b"ab"), "YWI=");
        assert_eq!(base64(b"abcd"), "YWJjZA==");
        let commands = [codex(), unquoted_for_owner("antigravity", Some(r#"{"decision":"stop"}"#))];
        for command in commands {
            assert!(!command.contains(['"', '\'', '%', '$']), "{command}");
        }
        assert!(unquoted_for_owner("antigravity", None).ends_with(" & rem --nitu-hook"));
    }
}
