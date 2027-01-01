use std::path::{Path, PathBuf};

use portable_pty::CommandBuilder;

const SHELLS: [&str; 2] = ["pwsh.exe", "powershell.exe"];

const REPORT_FOLDER: &str = "\
$global:__nituPrompt = $function:prompt; \
function global:prompt { \
$nituOk = $?; \
$nituAt = $executionContext.SessionState.Path.CurrentLocation; \
$nituMark = ''; \
if ($nituAt.Provider.Name -eq 'FileSystem') { \
$nituMark = [string][char]27 + ']9;9;' + $nituAt.ProviderPath + [char]7 }; \
if (-not $nituOk) { Write-Error 'failed' -ErrorAction Ignore }; \
$nituMark + (& $global:__nituPrompt) }";

const TYPED_CLAUDE: &str = "\
if ($env:NITU_CLAUDE_SETTINGS \
-and -not (Get-Command claude -CommandType Function,Alias -ErrorAction Ignore) \
-and (Get-Command claude -CommandType Application,ExternalScript -ErrorAction Ignore)) { \
function global:claude { \
$nituClaude = @(Get-Command claude -CommandType Application,ExternalScript)[0]; \
$nituArgs = @($args); \
if (-not $env:CLAUDECODE -and -not ($nituArgs -match '^--settings($|=)') \
-and (Test-Path -LiteralPath $env:NITU_CLAUDE_SETTINGS)) { \
$nituArgs = @('--settings', $env:NITU_CLAUDE_SETTINGS) + $nituArgs }; \
if ($MyInvocation.ExpectingInput) { $input | & $nituClaude @nituArgs } \
else { & $nituClaude @nituArgs } } }";

const COMMAND_PROMPT: &str = r"System32\cmd.exe";
const PROMPT_VARIABLE: &str = "PROMPT";
const PROMPT_REPORT: &str = r"$E]9;9;$P$E\";
const DEFAULT_PROMPT: &str = "$P$G";

const MARK: &[u8] = b"\x1b]9;9;";
const MAX_MARK: usize = 64 * 1024;

pub fn find(path: &str) -> String {
    SHELLS
        .iter()
        .find_map(|name| {
            std::env::split_paths(path)
                .filter(|folder| folder.is_absolute())
                .map(|folder| folder.join(name))
                .find(|file| file.symlink_metadata().is_ok_and(|found| !found.is_dir()))
        })
        .map_or_else(|| SHELLS[1].to_owned(), |file| file.display().to_string())
}

pub fn arguments() -> [String; 3] {
    ["-NoExit".into(), "-Command".into(), format!("{REPORT_FOLDER}; {TYPED_CLAUDE}")]
}

pub fn command_prompt() -> (String, (String, String)) {
    let program = std::env::var_os("SystemRoot")
        .map(|root| PathBuf::from(root).join(COMMAND_PROMPT).display().to_string())
        .unwrap_or_else(|| "cmd.exe".to_owned());
    let environment = CommandBuilder::new(&program);
    let own = environment.get_env(PROMPT_VARIABLE).and_then(|prompt| prompt.to_str());
    (program, (PROMPT_VARIABLE.to_owned(), reporting_prompt(own)))
}

fn reporting_prompt(own: Option<&str>) -> String {
    let own = own.filter(|prompt| !prompt.is_empty()).unwrap_or(DEFAULT_PROMPT);
    format!("{PROMPT_REPORT}{own}")
}

#[derive(Default)]
pub struct FolderReader {
    pending: Vec<u8>,
    folder: Option<PathBuf>,
}

impl FolderReader {
    pub fn read(&mut self, bytes: &[u8]) {
        self.pending.extend_from_slice(bytes);
        let mut done = 0;
        while let Some(start) = position(&self.pending[done..], MARK) {
            let text = done + start + MARK.len();
            let Some(length) = self.pending[text..].iter().position(|&byte| byte == 7 || byte == 27)
            else {
                done += start;
                break;
            };
            let told = String::from_utf8_lossy(&self.pending[text..text + length]);
            let told = told.trim_matches('"');
            if Path::new(told).is_absolute() {
                self.folder = Some(told.into());
            }
            done = text + length;
        }
        if !self.pending[done..].starts_with(MARK) || self.pending.len() - done > MAX_MARK {
            done = done.max(self.pending.len().saturating_sub(MARK.len() - 1));
        }
        self.pending.drain(..done);
    }

    pub fn folder(&self) -> Option<&Path> {
        self.folder.as_deref()
    }
}

fn position(bytes: &[u8], wanted: &[u8]) -> Option<usize> {
    bytes.windows(wanted.len()).position(|window| window == wanted)
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::process::Command;

    use std::sync::mpsc::channel;
    use std::time::{Duration, Instant};

    use super::*;
    use crate::terminals::pty::{Launch, Terminals};
    use crate::system::temporary_dir::TemporaryDir;

    #[test]
    fn puts_the_folder_report_before_the_prompt_of_the_person() {
        assert_eq!(reporting_prompt(Some("$T $G")), r"$E]9;9;$P$E\$T $G");
        assert_eq!(reporting_prompt(None), r"$E]9;9;$P$E\$P$G");
        assert_eq!(reporting_prompt(Some("")), r"$E]9;9;$P$E\$P$G");
    }

    #[test]
    fn gives_the_command_prompt_of_the_system() {
        let (program, (name, prompt)) = command_prompt();

        assert!(Path::new(&program).is_file(), "{program}");
        assert!(program.to_lowercase().ends_with(r"\system32\cmd.exe"), "{program}");
        assert_eq!(name, "PROMPT");
        assert!(prompt.starts_with(PROMPT_REPORT), "{prompt}");
    }

    #[test]
    fn the_command_prompt_reports_its_folder_as_it_changes() {
        let dir = TemporaryDir::new();
        let folder = dir.0.join("mis cosas año & (x)");
        fs::create_dir(&folder).unwrap();
        let (program, prompt) = command_prompt();
        let launch = Launch {
            program: Some(program),
            args: vec!["/d".to_owned()],
            cwd: dir.0.clone(),
            env: vec![prompt],
            cols: 200,
            rows: 24,
        };
        let terminals = Terminals::default();
        let (sender, output) = channel();
        let id = terminals
            .spawn(launch, move |message| {
                let _ = sender.send(message);
            })
            .unwrap();
        terminals.write(id, b"\x1b[1;1R".to_vec()).unwrap();
        let told = |wanted: &Path| {
            let deadline = Instant::now() + Duration::from_secs(20);
            while terminals.state(id).folder.as_deref() != Some(wanted) {
                if Instant::now() > deadline {
                    return false;
                }
                let _ = output.recv_timeout(Duration::from_millis(50));
            }
            true
        };

        let first = told(&dir.0);
        let enter = format!("cd /d \"{}\"\r", folder.display());
        terminals.write(id, enter.into_bytes()).unwrap();
        let second = told(&folder);
        let last = terminals.state(id).folder;
        let _ = terminals.close(id);

        assert!(first && second, "{first} {second} {last:?}");
    }

    #[test]
    fn the_claude_typed_in_powershell_takes_the_settings_and_keeps_its_arguments() {
        let dir = TemporaryDir::new();
        let folder = dir.0.join("mis cosas año (x)");
        fs::create_dir(&folder).unwrap();
        fs::write(folder.join("claude.cmd"), "@echo off\r\necho [%~1][%~2][%~3][%~4]\r\n").unwrap();
        let settings = folder.join("claude 1.json");
        fs::write(&settings, "{}").unwrap();
        let path = std::env::join_paths([&folder]).unwrap();
        let run = |typed: &str| {
            let script = format!("{TYPED_CLAUDE}; {typed}");
            let output = Command::new("powershell.exe")
                .args(["-NoProfile", "-ExecutionPolicy", "Restricted", "-Command", &script])
                .env("PATH", &path)
                .env("NITU_CLAUDE_SETTINGS", &settings)
                .env_remove("CLAUDECODE")
                .output()
                .unwrap();
            assert!(output.status.success(), "{output:?}");
            String::from_utf8_lossy(&output.stdout).trim().to_owned()
        };

        let added = run("claude 'a b' c");
        let own = run("claude --settings mine.json x");

        assert!(added.starts_with("[--settings]["), "{added}");
        assert!(added.ends_with("claude 1.json][a b][c]"), "{added}");
        assert_eq!(own, "[--settings][mine.json][x][]");
    }

    #[test]
    fn the_command_prompt_defines_claude_as_a_macro() {
        let dir = TemporaryDir::new();
        let settings = dir.0.join("mis cosas & (x)").join("claude-1.json");
        let typed = crate::agents::typed_claude::command_prompt(&settings);
        let (program, _) = command_prompt();
        let launch = Launch {
            program: Some(program),
            args: [vec!["/d".to_owned()], typed.args].concat(),
            cwd: dir.0.clone(),
            env: typed.env,
            cols: 300,
            rows: 24,
        };
        let terminals = Terminals::default();
        let (sender, output) = channel();
        let id = terminals
            .spawn(launch, move |message| {
                let _ = sender.send(message);
            })
            .unwrap();
        terminals.write(id, b"\x1b[1;1R".to_vec()).unwrap();
        terminals.write(id, b"doskey /macros\r".to_vec()).unwrap();
        let wanted = "claude=claude --settings";
        let deadline = Instant::now() + Duration::from_secs(20);
        let mut told = String::new();
        while !told.contains(wanted) && Instant::now() < deadline {
            if let Ok(crate::terminals::pty::Output::Data(bytes)) = output.recv_timeout(Duration::from_millis(50)) {
                told.push_str(&String::from_utf8_lossy(&bytes));
            }
        }
        let _ = terminals.close(id);

        assert!(told.contains(wanted), "{told:?}");
    }

    #[test]
    fn prefers_the_new_powershell_and_gives_its_full_path() {
        let dir = TemporaryDir::new();
        let [old, new] = ["old", "new"].map(|name| dir.0.join(name));
        fs::create_dir_all(&old).unwrap();
        fs::create_dir_all(&new).unwrap();
        fs::write(old.join("powershell.exe"), "").unwrap();
        let path = std::env::join_paths([&old, &new]).unwrap().into_string().unwrap();

        assert_eq!(find(&path), old.join("powershell.exe").display().to_string());
        fs::write(new.join("pwsh.exe"), "").unwrap();
        assert_eq!(find(&path), new.join("pwsh.exe").display().to_string());
        assert_eq!(find(""), "powershell.exe");
    }

    #[test]
    fn reads_the_folder_from_output_that_arrives_in_pieces() {
        let output = "a\x1b]9;4;1;50\x07b\x1b]9;9;C:\\mis cosas\\año; 'x'\x07PS> ".as_bytes();
        let wanted = Path::new(r"C:\mis cosas\año; 'x'");

        for cut in 0..output.len() {
            let mut reader = FolderReader::default();
            reader.read(&output[..cut]);
            reader.read(&output[cut..]);

            assert_eq!(reader.folder(), Some(wanted), "cut at {cut}");
        }
    }

    #[test]
    fn keeps_the_last_folder_that_is_a_full_path() {
        let mut reader = FolderReader::default();

        reader.read(b"\x1b]9;9;\"C:\\a\"\x1b\\\x1b]9;9;C:\\b\x07");
        reader.read(b"\x1b]9;9;HKLM:\\\x07\x1b]9;9;relative\x07");

        assert_eq!(reader.folder(), Some(Path::new(r"C:\b")));
    }

    #[test]
    fn leaves_the_prompt_as_it_was_and_tells_it_whether_the_last_command_failed() {
        let script = format!(
            "function prompt {{ 'mine ' + $? + ' > ' }}; {REPORT_FOLDER}; \
             Set-Location HKLM:\\; [Console]::Write((prompt)); \
             Set-Location $env:SystemRoot; Get-Item nothing-here -ErrorAction SilentlyContinue; \
             [Console]::Write((prompt))"
        );

        let output = Command::new("powershell.exe")
            .args(["-NoProfile", "-ExecutionPolicy", "Restricted", "-Command", &script])
            .output()
            .unwrap();

        let root = std::env::var("SystemRoot").unwrap();
        let told = String::from_utf8_lossy(&output.stdout).to_lowercase();
        let wanted = format!("mine true > \x1b]9;9;{root}\x07mine false > ").to_lowercase();
        assert_eq!(told, wanted);
    }
}
