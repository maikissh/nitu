use tauri::{AppHandle, Manager};

use crate::agents::agent_hooks::Hooks;
use crate::language::language_packages::Installs;
use crate::language::language_server::LanguageServers;
use crate::terminals::pty::Terminals;
use crate::language::type_errors::TypeChecks;

pub fn close_everything(app: &AppHandle) {
    close(
        &app.state::<Terminals>(),
        &app.state::<Hooks>(),
        &app.state::<TypeChecks>(),
        &app.state::<LanguageServers>(),
        &app.state::<Installs>(),
    );
}

fn close(
    terminals: &Terminals,
    hooks: &Hooks,
    checks: &TypeChecks,
    servers: &LanguageServers,
    installs: &Installs,
) {
    hooks.mute();
    terminals.close_all();
    hooks.clean_up();
    checks.close();
    servers.close_all();
    installs.close();
}

#[cfg(all(test, any(target_os = "linux", target_os = "macos", windows)))]
mod tests {
    use std::path::Path;
    use std::sync::mpsc::{RecvTimeoutError, channel};
    use std::time::Duration;

    use tauri::ipc::Channel;

    use super::*;
    use crate::terminals::pty::{Launch, Output};
    use crate::system::temporary_dir::TemporaryDir;

    const WAIT: Duration = Duration::from_secs(10);

    #[test]
    fn ends_the_terminals_without_telling_and_removes_the_hooks() {
        let data = TemporaryDir::new();
        let terminals = Terminals::default();
        let hooks = Hooks::default();
        let (_, launch) = hooks
            .listen(&data.0, Path::new("nitu"), Channel::new(|_| Ok(())))
            .unwrap();
        let file = hooks.file(launch, "settings", "").unwrap();
        let (sender, output) = channel();
        let (program, args) = if cfg!(windows) {
            ("powershell.exe", ["-NoProfile", "-Command", "Write-Output open; Start-Sleep 60"])
        } else {
            ("/bin/bash", ["--norc", "-c", "echo open; sleep 60"])
        };
        let shell = Launch {
            program: Some(program.into()),
            args: args.map(str::to_owned).into(),
            cwd: data.0.clone(),
            env: Vec::new(),
            cols: 80,
            rows: 24,
        };
        let id = terminals
            .spawn(shell, move |message| {
                let _ = sender.send(message);
            })
            .unwrap();
        if cfg!(windows) {
            terminals.write(id, b"\x1b[1;1R".to_vec()).unwrap();
        }
        assert!(matches!(output.recv_timeout(WAIT), Ok(Output::Data(_))));

        close(
            &terminals,
            &hooks,
            &TypeChecks::default(),
            &LanguageServers::default(),
            &Installs::default(),
        );

        loop {
            match output.recv_timeout(WAIT) {
                Ok(Output::Data(_)) => {}
                Ok(Output::Exit(_)) => panic!("the window would close the tab"),
                Err(error) => {
                    assert_eq!(error, RecvTimeoutError::Disconnected);
                    break;
                }
            }
        }
        assert!(!file.exists());
        assert!(hooks.endpoint(launch).is_err());
    }
}
