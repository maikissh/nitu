use serde_json::Value;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::ipc::{Channel, InvokeBody, InvokeResponseBody, Request};
use tauri::{AppHandle, Manager, State};

use crate::agents::agent_folder;
use crate::agents::agent_hooks::{HookEvent, Hooks};
use crate::agents::claude_usage;
use crate::system::failure::Failure;
use crate::agents::hook_messenger;
use crate::agents::launch_hooks::{self, Opening, Places};
use crate::system::programs;
use crate::terminals::pty::{self, Launch, Output, Terminals};
use crate::agents::typed_claude;
#[cfg(windows)]
use crate::windows::terminals::program_status::Question;

#[derive(Serialize)]
pub struct TerminalState {
    busy: Option<bool>,
    program: Option<String>,
    folder: Option<String>,
}

#[tauri::command(async)]
#[allow(clippy::too_many_arguments)]
pub fn open_terminal(
    app: AppHandle,
    terminals: State<'_, Terminals>,
    hooks: State<'_, Hooks>,
    cwd: String,
    cols: u16,
    rows: u16,
    output: Channel<InvokeResponseBody>,
    shell: Option<String>,
    events: Channel<HookEvent>,
) -> Result<u32, Failure> {
    let (program, mut env) = chosen_shell(shell.as_deref());
    let typed = app.path().app_data_dir().ok().and_then(|data| {
        let shell = program.clone().unwrap_or_else(pty::user_shell);
        typed_claude::prepare(&hooks, &data, &shell, events)
    });
    let (args, launch_number) = match typed {
        Some((typed, number)) => {
            env.extend(typed.env);
            (typed.args, Some(number))
        }
        None => (Vec::new(), None),
    };
    let launch = Launch {
        program,
        args,
        cwd: PathBuf::from(cwd),
        env,
        cols,
        rows,
    };
    let server = hooks.inner().clone();
    let opened = terminals.spawn(launch, move |message| {
        if let (Output::Exit(_), Some(number)) = (&message, launch_number) {
            server.forget(number);
        }
        send(&output, message);
    });
    if let (Err(_), Some(number)) = (&opened, launch_number) {
        hooks.forget(number);
    }
    opened
}

fn chosen_shell(shell: Option<&str>) -> (Option<String>, Vec<(String, String)>) {
    #[cfg(windows)]
    if shell == Some("cmd") {
        let (program, prompt) = crate::windows::terminals::shell::command_prompt();
        return (Some(program), vec![prompt]);
    }
    #[cfg(not(windows))]
    let _ = shell;
    (None, Vec::new())
}

#[tauri::command(async)]
#[allow(clippy::too_many_arguments)]
pub fn open_agent_terminal(
    app: AppHandle,
    terminals: State<'_, Terminals>,
    hooks: State<'_, Hooks>,
    programs: Vec<String>,
    args: Vec<String>,
    agent: String,
    cwd: String,
    cols: u16,
    rows: u16,
    output: Channel<InvokeResponseBody>,
    events: Channel<HookEvent>,
) -> Result<u32, Failure> {
    let mut names = launch_hooks::variables(&agent);
    names.push("PATH");
    let mut variables = programs::user_variables(&names);
    let path = variables.remove("PATH").unwrap_or_default();
    let found = programs::find_first(&programs, &path)
        .ok_or(Failure::ProgramsNotFound { programs })?;
    let failed = |error: std::io::Error| Failure::HooksFailed {
        cause: Box::new(error.into()),
    };
    let data = app.path().app_data_dir().map_err(Failure::system)?;
    let mut opening = Opening {
        args,
        env: vec![("PATH".into(), path)],
    };
    let launch_number = if agent == "claude" {
        let program = hook_messenger::program().map_err(failed)?;
        let (settings, env, number) = hooks
            .prepare(&data, &program, events, own_status_line(&app, &cwd))
            .map_err(failed)?;
        opening.env.extend(env);
        opening.args.push("--settings".into());
        opening.args.push(settings.display().to_string());
        Some(number)
    } else {
        let places = Places {
            data,
            home: app.path().home_dir().map_err(Failure::system)?,
            program: hook_messenger::program().map_err(failed)?,
            variables,
        };
        launch_hooks::prepare(&hooks, &agent, &places, events, &mut opening)
            .map_err(failed)?
    };
    let Opening { args, env } = opening;
    let mut env = env;
    let line = programs::command_line(&found, args).inspect_err(|_| {
        if let Some(number) = launch_number {
            hooks.forget(number);
        }
    })?;
    env.extend(line.env);
    let launch = Launch {
        program: Some(line.program),
        args: line.args,
        cwd: PathBuf::from(cwd),
        env,
        cols,
        rows,
    };
    let server = hooks.inner().clone();
    #[cfg(windows)]
    let mut question = Question::default();
    #[cfg(windows)]
    let answered = question.over();
    let opened = terminals.spawn(launch, move |message| {
        if let (Output::Exit(_), Some(number)) = (&message, launch_number) {
            server.forget(number);
        }
        #[cfg(windows)]
        question.watch(&message);
        send(&output, message);
    });
    #[cfg(windows)]
    if let (Ok(id), "claude") = (&opened, agent.as_str()) {
        Question::answer_ahead(answered, terminals.inner().clone(), *id);
    }
    if let (Err(_), Some(number)) = (&opened, launch_number) {
        hooks.forget(number);
    }
    opened
}

fn own_status_line(app: &AppHandle, cwd: &str) -> Option<Value> {
    let home = app.path().home_dir().ok()?;
    claude_usage::own_status_line(&home, Path::new(cwd))
}

#[tauri::command(async)]
pub fn remove_agent_setup(app: AppHandle, agent: String) -> Result<(), Failure> {
    let home = app.path().home_dir().map_err(Failure::system)?;
    let names: Vec<&str> = agent_folder::variable(&agent).into_iter().collect();
    agent_folder::uninstall(&agent, &home, &programs::user_variables(&names)).map_err(|error| {
        Failure::AgentAlertsNotRemoved {
            agent,
            cause: Box::new(error.into()),
        }
    })
}

#[tauri::command(async)]
pub fn find_programs(programs: Vec<String>) -> Vec<String> {
    let path = programs::user_path();
    programs
        .into_iter()
        .filter(|program| programs::find(program, &path).is_some())
        .collect()
}

fn send(output: &Channel<InvokeResponseBody>, message: Output) {
    let body = match message {
        Output::Data(bytes) => InvokeResponseBody::Raw(bytes),
        Output::Exit(code) => InvokeResponseBody::Json(format!("{{\"exitCode\":{code}}}")),
    };
    let _ = output.send(body);
}

#[tauri::command]
pub fn write_terminal(
    terminals: State<'_, Terminals>,
    request: Request<'_>,
) -> Result<(), Failure> {
    let id = request
        .headers()
        .get("terminal-id")
        .and_then(|value| value.to_str().ok()?.parse().ok())
        .ok_or(Failure::UnknownTerminal)?;
    let data = match request.body() {
        InvokeBody::Raw(bytes) => bytes.clone(),
        InvokeBody::Json(value) => serde_json::from_value(value.clone()).map_err(|error| {
            Failure::TerminalWriteFailed {
                cause: Box::new(Failure::system(error)),
            }
        })?,
    };
    terminals.write(id, data)
}

#[tauri::command]
pub fn resize_terminal(terminals: State<'_, Terminals>, id: u32, cols: u16, rows: u16) {
    terminals.resize(id, cols, rows);
}

#[tauri::command]
pub fn acknowledge_terminal(terminals: State<'_, Terminals>, id: u32, bytes: usize) {
    terminals.ack(id, bytes);
}

#[tauri::command(async)]
pub fn read_terminal_state(terminals: State<'_, Terminals>, id: u32) -> TerminalState {
    let state = terminals.state(id);
    TerminalState {
        busy: state.busy,
        program: state.program,
        folder: state
            .folder
            .and_then(|folder| folder.into_os_string().into_string().ok()),
    }
}

#[tauri::command]
pub async fn close_terminal(terminals: State<'_, Terminals>, id: u32) -> Result<(), Failure> {
    let terminals = terminals.inner().clone();
    tauri::async_runtime::spawn_blocking(move || terminals.close(id))
        .await
        .map_err(Failure::system)?
}

#[tauri::command]
pub fn windows_build() -> Option<u32> {
    #[cfg(windows)]
    return crate::windows::system::version::build();
    #[cfg(not(windows))]
    None
}

#[tauri::command]
pub fn shell_name() -> String {
    let shell = pty::user_shell();
    PathBuf::from(&shell)
        .file_stem()
        .and_then(|name| name.to_str())
        .map_or(shell.clone(), str::to_owned)
}

#[cfg(test)]
mod shell_tests {
    use super::chosen_shell;

    #[test]
    fn leaves_the_usual_shell_when_none_or_an_unknown_one_is_asked() {
        for shell in [None, Some("powershell"), Some("")] {
            assert_eq!(chosen_shell(shell), (None, Vec::new()));
        }
    }

    #[cfg(windows)]
    #[test]
    fn opens_the_command_prompt_with_its_report_when_cmd_is_asked() {
        let (program, env) = chosen_shell(Some("cmd"));

        assert!(program.is_some_and(|program| program.to_lowercase().ends_with("cmd.exe")));
        assert_eq!(env.len(), 1);
        assert_eq!(env[0].0, "PROMPT");
    }

    #[cfg(not(windows))]
    #[test]
    fn ignores_cmd_outside_windows() {
        assert_eq!(chosen_shell(Some("cmd")), (None, Vec::new()));
    }
}
