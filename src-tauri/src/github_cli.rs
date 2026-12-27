use std::io::{self, Read, Write};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::mpsc::{Receiver, channel};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use serde_json::{Value, json};

use crate::programs;
use crate::type_errors::{in_own_group, kill_tree, lock};

const PROGRAM: &str = "gh";
const HOST: &str = "github.com";
const PROJECT_SCOPE: &str = "project";
const TIMEOUT: Duration = Duration::from_secs(30);
const WAIT_STEP: Duration = Duration::from_millis(25);
const MAX_DETAIL: usize = 300;
const TOKEN_MARKS: [&str; 6] = ["ghp_", "gho_", "ghu_", "ghs_", "ghr_", "github_pat_"];
const NETWORK_MARKS: [&str; 8] = [
    "error connecting to",
    "dial tcp",
    "proxyconnect",
    "no such host",
    "connection refused",
    "network is unreachable",
    "tls handshake",
    "i/o timeout",
];

const OFFLINE: &str = "No se puede conectar con GitHub. Comprueba la conexión.";
const TIMED_OUT: &str = "GitHub no ha respondido a tiempo.";
const RATE_LIMITED: &str =
    "Se ha agotado el límite de consultas de GitHub. Vuelve a intentarlo más tarde.";
const UNAVAILABLE: &str = "GitHub no está disponible ahora mismo. Vuelve a intentarlo más tarde.";
const OLD_VERSION: &str = "Tu versión de gh es antigua. Actualízala para ver las issues.";
const UNREADABLE: &str = "gh ha dado una respuesta que no se entiende.";

#[derive(Debug, PartialEq)]
pub enum Failure {
    NoSession,
    NoScope,
    NotFound(Vec<String>),
    Message(String),
}

#[derive(Debug)]
pub struct Output {
    pub success: bool,
    pub code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug)]
pub enum RunError {
    Missing,
    Timeout,
    Io(io::Error),
}

impl Failure {
    pub fn leaves_doubt(&self) -> bool {
        matches!(self, Failure::Message(message) if [OFFLINE, TIMED_OUT, UNAVAILABLE].contains(&message.as_str()))
    }
}

impl From<RunError> for Failure {
    fn from(error: RunError) -> Self {
        Failure::Message(match error {
            RunError::Missing => "No se encuentra gh.".to_owned(),
            RunError::Timeout => TIMED_OUT.to_owned(),
            RunError::Io(error) => format!("No se ha podido ejecutar gh: {error}"),
        })
    }
}

#[derive(Clone)]
pub struct Gh {
    pub(crate) program: PathBuf,
    pub(crate) prefix: Vec<String>,
    pub(crate) path: String,
    pub(crate) timeout: Duration,
}

#[derive(Clone, Default)]
pub struct GithubCli(Arc<Mutex<Option<Option<Gh>>>>);

impl GithubCli {
    pub fn find(&self, search_again: bool) -> Option<Gh> {
        let mut found = lock(&self.0);
        let search = match &*found {
            Some(Some(gh)) => !gh.program.is_file(),
            Some(None) => search_again,
            None => true,
        };
        if search {
            let path = programs::user_path();
            *found = Some(programs::find(PROGRAM, &path).map(|program| Gh {
                program,
                prefix: Vec::new(),
                path,
                timeout: TIMEOUT,
            }));
        }
        found.clone().flatten()
    }
}

impl Gh {
    pub fn run(&self, args: &[&str], input: Option<&str>) -> Result<Output, RunError> {
        let args = self
            .prefix
            .iter()
            .cloned()
            .chain(args.iter().map(|&arg| arg.to_owned()))
            .collect();
        let (program, args) = programs::command_line(&self.program, args);
        let mut command = Command::new(program);
        command
            .args(args)
            .current_dir(std::env::temp_dir())
            .env("PATH", &self.path)
            .env("GH_PROMPT_DISABLED", "1")
            .env("GH_NO_UPDATE_NOTIFIER", "1")
            .env("NO_COLOR", "1")
            .env_remove("GH_DEBUG")
            .env_remove("DEBUG")
            .stdin(if input.is_some() { Stdio::piped() } else { Stdio::null() })
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        in_own_group(&mut command);
        let deadline = Instant::now() + self.timeout;
        let mut child = command.spawn().map_err(|error| match error.kind() {
            io::ErrorKind::NotFound => RunError::Missing,
            _ => RunError::Io(error),
        })?;
        if let (Some(mut stdin), Some(input)) = (child.stdin.take(), input) {
            let input = input.to_owned();
            thread::spawn(move || {
                let _ = stdin.write_all(input.as_bytes());
            });
        }
        let stdout = read_in_background(child.stdout.take());
        let stderr = read_in_background(child.stderr.take());
        let status = loop {
            match child.try_wait() {
                Ok(Some(status)) => break status,
                Ok(None) if Instant::now() < deadline => thread::sleep(WAIT_STEP),
                Ok(None) => {
                    kill_tree(child);
                    return Err(RunError::Timeout);
                }
                Err(error) => {
                    kill_tree(child);
                    return Err(RunError::Io(error));
                }
            }
        };
        let left = |deadline: Instant| deadline.saturating_duration_since(Instant::now());
        let (Ok(stdout), Ok(stderr)) = (
            stdout.recv_timeout(left(deadline)),
            stderr.recv_timeout(left(deadline)),
        ) else {
            kill_tree(child);
            return Err(RunError::Timeout);
        };
        Ok(Output {
            success: status.success(),
            code: status.code(),
            stdout,
            stderr,
        })
    }

    pub fn session(&self) -> Result<(), Failure> {
        let output = self.run(
            &["auth", "status", "--json", "hosts", "--hostname", HOST],
            None,
        )?;
        let Ok(status) = serde_json::from_str::<Value>(&output.stdout) else {
            return Err(failed(&output));
        };
        let Some(account) = status["hosts"][HOST]
            .as_array()
            .and_then(|accounts| accounts.iter().find(|account| account["active"] == true))
        else {
            return Err(Failure::NoSession);
        };
        match account["state"].as_str() {
            Some("success") => {}
            Some("timeout") => return Err(Failure::Message(TIMED_OUT.to_owned())),
            _ => {
                let error = account["error"].as_str().unwrap_or_default();
                return Err(classify(error, None));
            }
        }
        let scopes: Vec<&str> = account["scopes"]
            .as_str()
            .unwrap_or_default()
            .split(',')
            .map(str::trim)
            .filter(|scope| !scope.is_empty())
            .collect();
        if scopes.is_empty() || scopes.contains(&PROJECT_SCOPE) {
            Ok(())
        } else {
            Err(Failure::NoScope)
        }
    }

    pub fn post(&self, path: &str, body: Value) -> Result<(), Failure> {
        let output = self.run(
            &["api", "--method", "POST", "--hostname", HOST, path, "--input", "-"],
            Some(&body.to_string()),
        )?;
        if output.success {
            Ok(())
        } else {
            Err(failed(&output))
        }
    }

    pub fn graphql(&self, query: &str, variables: Value) -> Result<Value, Failure> {
        let body = json!({ "query": query, "variables": variables }).to_string();
        let output = self.run(
            &["api", "graphql", "--hostname", HOST, "--input", "-"],
            Some(&body),
        )?;
        let answer = serde_json::from_str::<Value>(&output.stdout).ok();
        if let Some(errors) = answer
            .as_ref()
            .and_then(|answer| answer["errors"].as_array())
            .filter(|errors| !errors.is_empty())
        {
            return Err(graphql_failure(errors));
        }
        match answer {
            Some(mut answer) if output.success && answer["data"].is_object() => {
                Ok(answer["data"].take())
            }
            _ => Err(failed(&output)),
        }
    }
}

fn graphql_failure(errors: &[Value]) -> Failure {
    let kind = |error: &Value| error["type"].as_str().unwrap_or_default().to_owned();
    if errors.iter().any(|error| kind(error) == "INSUFFICIENT_SCOPES") {
        return Failure::NoScope;
    }
    if errors.iter().any(|error| kind(error).starts_with("RATE_LIMIT")) {
        return Failure::Message(RATE_LIMITED.to_owned());
    }
    if errors.iter().all(|error| kind(error) == "NOT_FOUND") {
        return Failure::NotFound(
            errors
                .iter()
                .filter_map(|error| error["path"][0].as_str().map(str::to_owned))
                .collect(),
        );
    }
    classify(errors[0]["message"].as_str().unwrap_or_default(), None)
}

fn failed(output: &Output) -> Failure {
    classify(&output.stderr, output.code)
}

fn classify(text: &str, code: Option<i32>) -> Failure {
    let lower = text.to_lowercase();
    let has = |mark: &str| lower.contains(mark);
    if code == Some(4) || has("http 401") || has("401 unauthorized") || has("bad credentials") {
        Failure::NoSession
    } else if has("rate limit") {
        Failure::Message(RATE_LIMITED.to_owned())
    } else if NETWORK_MARKS.iter().any(|&mark| has(mark)) {
        Failure::Message(OFFLINE.to_owned())
    } else if has("http 502") || has("http 503") || has("http 504") {
        Failure::Message(UNAVAILABLE.to_owned())
    } else if has("unknown flag") {
        Failure::Message(OLD_VERSION.to_owned())
    } else {
        Failure::Message(detail(text))
    }
}

fn detail(text: &str) -> String {
    let line = text
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .unwrap_or_default();
    let line = line.strip_prefix("gh: ").unwrap_or(line);
    let clean: String = line
        .split_whitespace()
        .map(|word| {
            if TOKEN_MARKS.iter().any(|mark| word.contains(mark)) {
                "***"
            } else {
                word
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(MAX_DETAIL)
        .collect();
    if clean.is_empty() {
        UNREADABLE.to_owned()
    } else {
        format!("GitHub ha respondido con un error: {clean}")
    }
}

fn read_in_background(pipe: Option<impl Read + Send + 'static>) -> Receiver<String> {
    let (send, receive) = channel();
    thread::spawn(move || {
        let mut bytes = Vec::new();
        if let Some(mut pipe) = pipe {
            let _ = pipe.read_to_end(&mut bytes);
        }
        let _ = send.send(String::from_utf8_lossy(&bytes).into_owned());
    });
    receive
}

#[cfg(all(test, unix))]
pub(crate) mod tests {
    use std::fs;
    use std::path::Path;

    use super::*;
    use crate::temporary_dir::TemporaryDir;

    pub(crate) fn fake_gh(dir: &Path, script: &str) -> Gh {
        let file = dir.join("gh.sh");
        fs::write(&file, script).unwrap();
        Gh {
            program: PathBuf::from("/bin/sh"),
            prefix: vec![file.display().to_string()],
            path: std::env::var("PATH").unwrap_or_default(),
            timeout: Duration::from_secs(10),
        }
    }

    fn auth(account: &str) -> Result<(), Failure> {
        let dir = TemporaryDir::new();
        fake_gh(
            &dir.0,
            &format!("cat <<'END'\n{{\"hosts\":{{\"github.com\":[{account}]}}}}\nEND\n"),
        )
        .session()
    }

    #[test]
    fn runs_with_its_arguments_its_input_and_without_questions() {
        let dir = TemporaryDir::new();
        let gh = fake_gh(&dir.0, "echo \"$GH_PROMPT_DISABLED $1 $2\"; cat\n");

        let output = gh.run(&["a b", "$(false)"], Some("body")).unwrap();

        assert!(output.success);
        assert_eq!(output.stdout, "1 a b $(false)\nbody");
    }

    #[test]
    fn gives_the_data_of_a_good_answer_and_the_message_of_a_failure() {
        let dir = TemporaryDir::new();
        let good = fake_gh(&dir.0, "echo '{\"data\":{\"ok\":true}}'\n");
        assert_eq!(good.graphql("{ok}", json!({})).unwrap(), json!({ "ok": true }));

        let bad = fake_gh(&dir.0, "echo 'gh: Something broke ghp_secret123' >&2; exit 1\n");
        assert_eq!(
            bad.graphql("{ok}", json!({})),
            Err(Failure::Message(
                "GitHub ha respondido con un error: Something broke ***".to_owned()
            ))
        );
    }

    #[test]
    fn tells_apart_the_failures_of_github() {
        let dir = TemporaryDir::new();
        let answer = |script: &str| fake_gh(&dir.0, script).graphql("{ok}", json!({}));
        let errors = |kind: &str| {
            answer(&format!(
                "echo '{{\"errors\":[{{\"type\":\"{kind}\",\"path\":[\"node\"],\"message\":\"no\"}}]}}'; exit 1\n"
            ))
        };

        assert_eq!(errors("INSUFFICIENT_SCOPES"), Err(Failure::NoScope));
        assert_eq!(errors("RATE_LIMITED"), Err(Failure::Message(RATE_LIMITED.to_owned())));
        assert_eq!(errors("NOT_FOUND"), Err(Failure::NotFound(vec!["node".to_owned()])));
        assert_eq!(
            answer("echo 'Post \"x\": dial tcp: lookup api.github.com: no such host' >&2; exit 1\n"),
            Err(Failure::Message(OFFLINE.to_owned()))
        );
        assert_eq!(
            answer("echo 'gh: API rate limit exceeded (HTTP 403)' >&2; exit 1\n"),
            Err(Failure::Message(RATE_LIMITED.to_owned()))
        );
        assert_eq!(answer("echo 'log in' >&2; exit 4\n"), Err(Failure::NoSession));
        assert_eq!(answer("echo 'gh: Bad credentials (HTTP 401)' >&2; exit 1\n"), Err(Failure::NoSession));
    }

    #[test]
    fn says_when_the_program_is_missing() {
        let gh = Gh {
            program: PathBuf::from("/nitu-missing-gh"),
            prefix: Vec::new(),
            path: String::new(),
            timeout: Duration::from_secs(1),
        };

        assert!(matches!(gh.run(&[], None), Err(RunError::Missing)));
    }

    #[test]
    fn kills_the_program_and_its_children_when_time_is_up() {
        let dir = TemporaryDir::new();
        let mark = dir.0.join("alive");
        let mut gh = fake_gh(
            &dir.0,
            &format!("(sleep 1; echo x > '{}') & sleep 5\n", mark.display()),
        );
        gh.timeout = Duration::from_millis(200);
        let started = Instant::now();

        assert!(matches!(gh.run(&[], None), Err(RunError::Timeout)));
        assert!(started.elapsed() < Duration::from_secs(3));
        thread::sleep(Duration::from_millis(1500));
        assert!(!mark.exists());
    }

    #[test]
    fn counts_only_the_active_account_and_its_permission() {
        let ok = r#"{"active":true,"state":"success","scopes":"gist, project, repo"}"#;
        let other = r#"{"active":false,"state":"success","scopes":"project"}"#;

        assert_eq!(auth(ok), Ok(()));
        assert_eq!(auth(""), Err(Failure::NoSession));
        assert_eq!(auth(other), Err(Failure::NoSession));
        assert_eq!(
            auth(&format!(r#"{other},{{"active":true,"state":"success","scopes":"repo, read:project"}}"#)),
            Err(Failure::NoScope)
        );
        assert_eq!(auth(r#"{"active":true,"state":"success","scopes":""}"#), Ok(()));
        assert_eq!(auth(r#"{"active":true,"state":"success"}"#), Ok(()));
        assert_eq!(
            auth(r#"{"active":true,"state":"error","error":"non-200 OK status code: 401 Unauthorized"}"#),
            Err(Failure::NoSession)
        );
        assert_eq!(
            auth(r#"{"active":true,"state":"error","error":"Get x: dial tcp: connection refused"}"#),
            Err(Failure::Message(OFFLINE.to_owned()))
        );
        assert_eq!(
            auth(r#"{"active":true,"state":"timeout"}"#),
            Err(Failure::Message(TIMED_OUT.to_owned()))
        );
    }
}
