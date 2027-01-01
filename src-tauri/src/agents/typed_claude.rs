use std::fs;
use std::io;
use std::path::Path;

use tauri::ipc::Channel;

use crate::agents::agent_hooks::{HookEvent, Hooks};
use crate::system::environment;

const SETTINGS: &str = "NITU_CLAUDE_SETTINGS";
const START: &str = "NITU_CLAUDE_START";
const BASH_FUNCTION: &str = "BASH_FUNC_claude%%";
const DATA_DIRS: &str = "XDG_DATA_DIRS";
const OWN_DATA_DIRS: &str = "NITU_XDG_DATA_DIRS";
const USUAL_DATA_DIRS: &str = "/usr/local/share:/usr/share";
const ZSH_FOLDER: &str = "ZDOTDIR";
const OWN_ZSH_FOLDER: &str = "NITU_ZDOTDIR";

const POSIX_BODY: &str = r#"
    local nitu_arg
    for nitu_arg in "$@"; do
        case $nitu_arg in
            --settings|--settings=*) command claude "$@"; return ;;
        esac
    done
    if [ -z "${CLAUDECODE-}" ] && [ -r "${NITU_CLAUDE_SETTINGS-}" ]; then
        command claude --settings "$NITU_CLAUDE_SETTINGS" "$@"
    else
        command claude "$@"
    fi
"#;

const FISH: &str = r#"if set -q NITU_XDG_DATA_DIRS
    set -gx XDG_DATA_DIRS "$NITU_XDG_DATA_DIRS"
    set -e NITU_XDG_DATA_DIRS
else
    set -e XDG_DATA_DIRS
end

if status is-interactive; and not functions -q claude
    function claude --wraps claude
        if test -z "$CLAUDECODE"; and test -r "$NITU_CLAUDE_SETTINGS"; and not string match -qr -- '^--settings($|=)' "" $argv
            command claude --settings "$NITU_CLAUDE_SETTINGS" $argv
        else
            command claude $argv
        end
    end
end
"#;

const ZSH_START: &str = r#"if (( ${+NITU_ZDOTDIR} )); then
    export ZDOTDIR="$NITU_ZDOTDIR"
    unset NITU_ZDOTDIR
else
    unset ZDOTDIR
fi
[[ -r "${ZDOTDIR:-$HOME}/.zshenv" ]] && 'builtin' 'source' "${ZDOTDIR:-$HOME}/.zshenv"
if [[ -o interactive ]] && (( ! ${+functions[claude]} )); then
    function claude {"#;

const ZSH_END: &str = "    }\nfi\n";

#[derive(Debug, Default, PartialEq)]
pub struct Typed {
    pub env: Vec<(String, String)>,
    pub args: Vec<String>,
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum Shell {
    Fish,
    Bash,
    Zsh,
    Powershell,
    CommandPrompt,
}

fn shell_of(program: &str, windows: bool) -> Option<Shell> {
    let name = program.rsplit(['/', '\\']).next()?.to_ascii_lowercase();
    let name = if windows { name.strip_suffix(".exe").unwrap_or(&name) } else { &name };
    match (name, windows) {
        ("fish", false) => Some(Shell::Fish),
        ("bash", false) => Some(Shell::Bash),
        ("zsh", false) => Some(Shell::Zsh),
        ("pwsh" | "powershell", true) => Some(Shell::Powershell),
        ("cmd", true) => Some(Shell::CommandPrompt),
        _ => None,
    }
}

pub fn prepare(
    hooks: &Hooks,
    data: &Path,
    program: &str,
    events: Channel<HookEvent>,
) -> Option<(Typed, u32)> {
    let shell = shell_of(program, cfg!(windows))?;
    let (settings, folder, launch) = hooks
        .prepare_typed(data, events)
        .inspect_err(|error| eprintln!("Could not follow a typed Claude: {error}"))
        .ok()?;
    match opening(shell, &settings, &folder, environment::var) {
        Ok(typed) => Some((typed, launch)),
        Err(error) => {
            eprintln!("Could not follow a typed Claude: {error}");
            hooks.forget(launch);
            None
        }
    }
}

fn opening(
    shell: Shell,
    settings: &Path,
    folder: &Path,
    variable: impl Fn(&str) -> Option<String>,
) -> io::Result<Typed> {
    let pair = |name: &str, value: String| (name.to_owned(), value);
    let mut env = vec![pair(SETTINGS, settings.display().to_string())];
    match shell {
        Shell::Fish => {
            write(&folder.join("fish/vendor_conf.d/nitu-claude.fish"), FISH)?;
            let own = variable(DATA_DIRS).filter(|value| !value.is_empty());
            let others = own.as_deref().unwrap_or(USUAL_DATA_DIRS);
            env.push(pair(DATA_DIRS, format!("{}:{others}", folder.display())));
            env.extend(own.map(|value| pair(OWN_DATA_DIRS, value)));
        }
        Shell::Bash => env.push(pair(BASH_FUNCTION, format!("() {{{POSIX_BODY}}}"))),
        Shell::Zsh => {
            let zsh = folder.join("zsh");
            write(&zsh.join(".zshenv"), &format!("{ZSH_START}{POSIX_BODY}{ZSH_END}"))?;
            env.push(pair(ZSH_FOLDER, zsh.display().to_string()));
            env.extend(variable(ZSH_FOLDER).map(|value| pair(OWN_ZSH_FOLDER, value)));
        }
        Shell::Powershell => {}
        Shell::CommandPrompt => return Ok(command_prompt(settings)),
    }
    Ok(Typed {
        env,
        args: Vec::new(),
    })
}

pub fn command_prompt(settings: &Path) -> Typed {
    let start = format!("doskey claude=claude --settings \"{}\" $*", settings.display());
    Typed {
        env: vec![(START.to_owned(), start)],
        args: vec!["/k".to_owned(), format!("%{START}%")],
    }
}

fn write(path: &Path, text: &str) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    fs::write(path, text)
}

pub fn inherited(is_set: impl Fn(&str) -> bool) -> &'static [&'static str] {
    if is_set(SETTINGS) || is_set(START) {
        &[SETTINGS, START, BASH_FUNCTION]
    } else {
        &[]
    }
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn value<'a>(typed: &'a Typed, name: &str) -> Option<&'a str> {
        typed.env.iter().find(|(key, _)| key == name).map(|(_, value)| value.as_str())
    }

    #[test]
    fn knows_the_shells_of_each_system() {
        assert_eq!(shell_of("/usr/bin/fish", false), Some(Shell::Fish));
        assert_eq!(shell_of("/bin/bash", false), Some(Shell::Bash));
        assert_eq!(shell_of("/bin/zsh", false), Some(Shell::Zsh));
        assert_eq!(shell_of(r"C:\Program Files\PowerShell\7\pwsh.EXE", true), Some(Shell::Powershell));
        assert_eq!(shell_of("powershell.exe", true), Some(Shell::Powershell));
        assert_eq!(shell_of(r"C:\Windows\System32\cmd.exe", true), Some(Shell::CommandPrompt));
        for other in ["/bin/sh", "/usr/bin/nu", "/usr/bin/pwsh"] {
            assert_eq!(shell_of(other, false), None);
        }
        assert_eq!(shell_of(r"C:\Git\bin\bash.exe", true), None);
    }

    #[test]
    fn keeps_the_folders_of_the_person_for_fish_and_zsh() {
        let dir = TemporaryDir::new();
        let settings = dir.0.join("claude-1.json");
        let mine = |name: &str| Some(format!("/mine/{name}"));

        let fish = opening(Shell::Fish, &settings, &dir.0, mine).unwrap();
        let bare = opening(Shell::Fish, &settings, &dir.0, |_| None).unwrap();
        let zsh = opening(Shell::Zsh, &settings, &dir.0, mine).unwrap();

        let share = dir.0.display();
        assert_eq!(value(&fish, DATA_DIRS), Some(format!("{share}:/mine/XDG_DATA_DIRS").as_str()));
        assert_eq!(value(&fish, OWN_DATA_DIRS), Some("/mine/XDG_DATA_DIRS"));
        assert_eq!(value(&bare, DATA_DIRS), Some(format!("{share}:{USUAL_DATA_DIRS}").as_str()));
        assert_eq!(value(&bare, OWN_DATA_DIRS), None);
        assert_eq!(value(&zsh, OWN_ZSH_FOLDER), Some("/mine/ZDOTDIR"));
        assert!(dir.0.join("fish/vendor_conf.d/nitu-claude.fish").is_file());
        assert!(dir.0.join("zsh/.zshenv").is_file());
    }

    #[test]
    fn gives_the_command_prompt_a_macro_with_the_path_in_quotes() {
        let typed = command_prompt(Path::new(r"C:\Users\Ana & Luis\claude-1.json"));

        assert_eq!(typed.args, ["/k", "%NITU_CLAUDE_START%"]);
        assert_eq!(
            value(&typed, START),
            Some(r#"doskey claude=claude --settings "C:\Users\Ana & Luis\claude-1.json" $*"#)
        );
    }

    #[test]
    fn drops_what_another_nitu_left_in_its_terminal() {
        assert_eq!(inherited(|_| false), [""; 0]);
        assert!(inherited(|name| name == SETTINGS).contains(&BASH_FUNCTION));
    }

    #[cfg(unix)]
    #[test]
    fn each_shell_adds_the_settings_to_a_claude_typed_by_hand() {
        use std::os::unix::fs::PermissionsExt;

        let shells: [(Shell, &str); 3] =
            [(Shell::Fish, "fish"), (Shell::Bash, "bash"), (Shell::Zsh, "zsh")];
        for (shell, name) in shells {
            if cfg!(target_os = "macos") && shell == Shell::Bash {
                continue;
            }
            let Some(program) = ["/bin", "/usr/bin", "/opt/homebrew/bin"]
                .iter()
                .map(|folder| PathBuf::from(folder).join(name))
                .find(|file| file.is_file())
            else {
                continue;
            };
            let dir = TemporaryDir::new();
            let [home, bin, hooks] = ["home", "my bin", "my hooks"].map(|part| dir.0.join(part));
            fs::create_dir_all(&home).unwrap();
            fs::create_dir_all(&bin).unwrap();
            fs::create_dir_all(&hooks).unwrap();
            let claude = bin.join("claude");
            fs::write(&claude, "#!/bin/sh\nfor a in \"$@\"; do printf '[%s]' \"$a\"; done\necho\n").unwrap();
            fs::set_permissions(&claude, fs::Permissions::from_mode(0o755)).unwrap();
            let settings = hooks.join("claude-1.json");
            fs::write(&settings, "{}").unwrap();
            let rc = format!("PATH='/nowhere':$PATH; export PATH=\"{}:$PATH\"\n", bin.display());
            fs::write(home.join(".zshrc"), &rc).unwrap();
            fs::write(home.join(".bashrc"), &rc).unwrap();
            fs::create_dir_all(home.join(".config/fish")).unwrap();
            fs::write(
                home.join(".config/fish/config.fish"),
                format!("set -gx PATH '{}' $PATH\n", bin.display()),
            )
            .unwrap();
            let typed = opening(shell, &settings, &hooks, |_| None).unwrap();
            let run = |line: &str, extra: &[(&str, &str)]| {
                let output = std::process::Command::new(&program)
                    .args(["-i", "-c", line])
                    .env_clear()
                    .env("HOME", &home)
                    .env("PATH", "/usr/bin:/bin")
                    .envs(typed.env.iter().cloned())
                    .envs(extra.iter().copied())
                    .output()
                    .unwrap();
                String::from_utf8_lossy(&output.stdout).trim().to_owned()
            };
            let path = settings.display();

            assert_eq!(run("claude 'a b' '\"q\"'", &[]), format!("[--settings][{path}][a b][\"q\"]"), "{name}");
            assert_eq!(run("claude", &[]), format!("[--settings][{path}]"), "{name}");
            assert_eq!(run("claude --settings mine.json", &[]), "[--settings][mine.json]", "{name}");
            assert_eq!(run("claude --settings=x", &[]), "[--settings=x]", "{name}");
            assert_eq!(run("claude y", &[("CLAUDECODE", "1")]), "[y]", "{name}");
            fs::remove_file(&settings).unwrap();
            assert_eq!(run("claude z", &[]), "[z]", "{name}");
        }
    }
}
