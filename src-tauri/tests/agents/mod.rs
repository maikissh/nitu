use std::path::Path;
use std::process::Command;

pub fn simulator(home: &Path) -> Command {
    let mut command = Command::new("node");
    command.arg(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/agents/simulator.mjs"));
    for name in [
        "GEMINI_CLI_HOME",
        "GEMINI_CLI_SYSTEM_SETTINGS_PATH",
        "QWEN_HOME",
        "QWEN_CODE_SYSTEM_SETTINGS_PATH",
        "GROK_HOME",
        "KIMI_CODE_HOME",
        "OPENCODE_CONFIG_CONTENT",
        "XDG_CONFIG_HOME",
        "NODE_OPTIONS",
        "DISPLAY",
        "WAYLAND_DISPLAY",
    ] {
        command.env_remove(name);
    }
    command.env("HOME", home).env("SHELL", "/bin/sh");
    if cfg!(windows) {
        isolate_windows(&mut command, home);
    }
    command
}

fn isolate_windows(command: &mut Command, home: &Path) {
    let path = home.display().to_string();
    let (drive, rest) = path.split_at(path.find('\\').unwrap_or(0));
    let system = std::env::var("SystemRoot").unwrap();
    command
        .env("USERPROFILE", home)
        .env("HOMEDRIVE", drive)
        .env("HOMEPATH", rest)
        .env("APPDATA", home.join("AppData/Roaming"))
        .env("LOCALAPPDATA", home.join("AppData/Local"))
        .env("TEMP", home)
        .env("TMP", home)
        .env("PSModulePath", Path::new(&system).join("System32/WindowsPowerShell/v1.0/Modules"))
        .env("PSModuleAnalysisCachePath", home.join("ModuleAnalysisCache"));
}
