use std::collections::VecDeque;
use std::collections::hash_map::DefaultHasher;
use std::ffi::OsStr;
use std::fs;
use std::hash::{Hash, Hasher};
use std::io::{self, Read};
use std::path::{Component, Path, PathBuf};
use std::process::{Child, Command, ExitStatus, Stdio};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

use ignore::gitignore::gitconfig_excludes_path;
use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Manager, State};

use crate::programs;
use crate::search;

const TSCONFIG: &str = "tsconfig.json";
const JSCONFIG: &str = "jsconfig.json";
const DEPENDENCIES: &str = "node_modules";
const ERROR_MARK: &str = "): error TS";
const WAIT_STEP: Duration = Duration::from_millis(25);
pub(crate) const LOW_MEMORY_FLAG: &str = "--max-semi-space-size=1";

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum TypeSetup {
    Ready {
        configs: Vec<String>,
        missing: Vec<String>,
    },
    NoConfig,
    NoTypescript {
        missing: Vec<String>,
    },
    NoNode,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct CodeError {
    path: String,
    line: u32,
    column: u32,
    code: String,
    message: String,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum TypeCheck {
    Ok { errors: Vec<CodeError> },
    Cancelled,
}

pub(crate) struct Installation {
    pub(crate) folder: PathBuf,
}

#[derive(Default)]
struct Running {
    cancelled: u64,
    child: Option<(u64, Child)>,
}

#[derive(Default)]
struct Shared {
    turn: Mutex<()>,
    running: Mutex<Running>,
    user_path: Mutex<Option<String>>,
}

#[derive(Clone, Default)]
pub struct TypeChecks(Arc<Shared>);

impl TypeChecks {
    pub(crate) fn node(&self) -> Option<(PathBuf, String)> {
        let kept = lock(&self.0.user_path).clone();
        if let Some(path) = kept
            && let Some(node) = programs::find("node", &path)
        {
            return Some((node, path));
        }
        let path = programs::user_path();
        *lock(&self.0.user_path) = Some(path.clone());
        programs::find("node", &path).map(|node| (node, path))
    }

    fn run(&self, id: u64, command: &mut Command) -> io::Result<Option<(ExitStatus, String)>> {
        let _turn = lock(&self.0.turn);
        let (output, errors) = {
            let mut running = lock(&self.0.running);
            if id <= running.cancelled {
                return Ok(None);
            }
            command
                .stdin(Stdio::null())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped());
            in_own_group(command);
            let mut child = command.spawn()?;
            let pipes = (child.stdout.take(), child.stderr.take());
            running.child = Some((id, child));
            pipes
        };
        let output = read_in_background(output);
        let errors = read_in_background(errors);
        let status = loop {
            {
                let mut running = lock(&self.0.running);
                let Some((_, child)) = running.child.as_mut() else {
                    return Ok(None);
                };
                if let Some(status) = child.try_wait()? {
                    running.child = None;
                    break status;
                }
            }
            thread::sleep(WAIT_STEP);
        };
        let mut text = output.join().unwrap_or_default();
        text.push_str(&errors.join().unwrap_or_default());
        Ok(Some((status, text)))
    }

    fn cancel(&self, id: u64) {
        let mut running = lock(&self.0.running);
        running.cancelled = running.cancelled.max(id);
        if running.child.as_ref().is_some_and(|(current, _)| *current <= id)
            && let Some((_, child)) = running.child.take()
        {
            kill_tree(child);
        }
    }

    pub fn stop(&self) {
        if let Some((_, child)) = lock(&self.0.running).child.take() {
            kill_tree(child);
        }
    }

    pub fn close(&self) {
        self.cancel(u64::MAX);
    }
}

#[tauri::command]
pub async fn find_type_configs(
    checks: State<'_, TypeChecks>,
    project: PathBuf,
) -> Result<TypeSetup, String> {
    let checks = checks.inner().clone();
    in_background(move || {
        let global = gitconfig_excludes_path();
        setup(&project, global.as_deref(), || checks.node().is_some())
    })
    .await
}

#[tauri::command]
pub async fn check_type_config(
    app: AppHandle,
    checks: State<'_, TypeChecks>,
    project: PathBuf,
    config: PathBuf,
    id: u64,
) -> Result<TypeCheck, String> {
    let cache = app.path().app_cache_dir().map_err(|error| error.to_string())?;
    let checks = checks.inner().clone();
    in_background(move || check(&checks, &project, &config, &cache, id)).await
}

#[tauri::command(async)]
pub fn cancel_type_check(checks: State<'_, TypeChecks>, id: u64) {
    checks.cancel(id);
}

pub(crate) async fn in_background<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| format!("La comprobación ha fallado: {error}"))?
}

pub(crate) fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

fn check(
    checks: &TypeChecks,
    project: &Path,
    config: &Path,
    cache: &Path,
    id: u64,
) -> Result<TypeCheck, String> {
    let project = normalize(project);
    let config = normalize(config);
    let folder = config
        .parent()
        .filter(|_| config.starts_with(&project) && config.is_file())
        .ok_or("La configuración de TypeScript ya no está en el proyecto")?;
    let typescript = installation(&project, folder)
        .ok_or("No hay TypeScript instalado en este proyecto")?;
    let (node, path) = checks.node().ok_or("No se encuentra Node")?;
    let failed = |error: io::Error| format!("No se ha podido ejecutar TypeScript: {error}");
    fs::create_dir_all(cache).map_err(failed)?;
    let build_info = build_info(cache, &config);
    let mut command = Command::new(node);
    command
        .current_dir(folder)
        .env("PATH", path)
        .arg(LOW_MEMORY_FLAG)
        .arg(typescript.folder.join("bin").join("tsc"))
        .args(["--noEmit", "--incremental", "true", "--tsBuildInfoFile"])
        .arg(&build_info)
        .args(["--pretty", "false", "-p"])
        .arg(&config);
    let ran = checks.run(id, &mut command);
    if !matches!(ran, Ok(Some(_))) {
        let _ = fs::remove_file(&build_info);
    }
    let Some((status, output)) = ran.map_err(failed)? else {
        return Ok(TypeCheck::Cancelled);
    };
    let errors = parse_errors(folder, &config, &output);
    if errors.is_empty() && !status.success() {
        let _ = fs::remove_file(&build_info);
        let reason = output
            .lines()
            .map(str::trim)
            .find(|line| !line.is_empty())
            .unwrap_or("se ha cerrado sin decir por qué");
        return Err(format!("TypeScript ha fallado: {reason}"));
    }
    Ok(TypeCheck::Ok { errors })
}

fn build_info(cache: &Path, config: &Path) -> PathBuf {
    let mut hasher = DefaultHasher::new();
    config.hash(&mut hasher);
    cache.join(format!("type-check-{:016x}.tsbuildinfo", hasher.finish()))
}

fn read_in_background(pipe: Option<impl Read + Send + 'static>) -> thread::JoinHandle<String> {
    thread::spawn(move || {
        let mut bytes = Vec::new();
        if let Some(mut pipe) = pipe {
            let _ = pipe.read_to_end(&mut bytes);
        }
        String::from_utf8_lossy(&bytes).into_owned()
    })
}

#[cfg(unix)]
pub(crate) fn in_own_group(command: &mut Command) {
    use std::os::unix::process::CommandExt;
    command.process_group(0);
}

#[cfg(windows)]
pub(crate) fn in_own_group(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    command.creation_flags(0x0800_0000);
}

#[cfg(unix)]
pub(crate) fn kill_tree(mut child: Child) {
    unsafe extern "C" {
        fn kill(pid: i32, signal: i32) -> i32;
    }
    const SIGKILL: i32 = 9;
    unsafe { kill(-child.id().cast_signed(), SIGKILL) };
    let _ = child.wait();
}

#[cfg(windows)]
pub(crate) fn kill_tree(mut child: Child) {
    let mut command = Command::new("taskkill");
    command.args(["/T", "/F", "/PID", &child.id().to_string()]);
    in_own_group(&mut command);
    let _ = command.output();
    let _ = child.kill();
    let _ = child.wait();
}

fn setup(
    project: &Path,
    global: Option<&Path>,
    has_node: impl FnOnce() -> bool,
) -> Result<TypeSetup, String> {
    let project = normalize(project);
    let mut configs = Vec::new();
    let mut missing = Vec::new();
    for config in configs_in(&project, global)? {
        let folder = config.parent().unwrap_or(&project);
        let Some(text) = config.to_str().map(str::to_owned) else {
            continue;
        };
        if installation(&project, folder).is_some() {
            configs.push(text);
        } else {
            missing.push(text);
        }
    }
    Ok(match (configs.is_empty(), missing.is_empty()) {
        (true, true) => TypeSetup::NoConfig,
        (true, false) => TypeSetup::NoTypescript { missing },
        _ if !has_node() => TypeSetup::NoNode,
        _ => TypeSetup::Ready { configs, missing },
    })
}

fn configs_in(project: &Path, global: Option<&Path>) -> Result<Vec<PathBuf>, String> {
    let (root, mut builder) = search::walker(project, global)?;
    builder.filter_entry(|entry| {
        entry.file_name() != OsStr::new(".git") && entry.file_name() != OsStr::new(DEPENDENCIES)
    });
    let mut found: Vec<PathBuf> = builder
        .build()
        .filter_map(Result::ok)
        .filter(|entry| entry.file_type().is_some_and(|kind| kind.is_file()))
        .map(|entry| entry.into_path())
        .filter(|path| match path.file_name().and_then(OsStr::to_str) {
            Some(TSCONFIG) => true,
            Some(JSCONFIG) => !path.with_file_name(TSCONFIG).is_file(),
            _ => false,
        })
        .collect();
    found.sort_unstable();
    let mut pending: VecDeque<PathBuf> = found.into();
    let mut seen = Vec::new();
    let mut checked = Vec::new();
    while let Some(config) = pending.pop_front() {
        if seen.contains(&config) {
            continue;
        }
        seen.push(config.clone());
        let contents = read_config(&config);
        let references: Vec<PathBuf> = contents
            .get("references")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .filter_map(|reference| reference.get("path")?.as_str())
            .filter_map(|path| referenced(&config, path))
            .filter(|path| path.starts_with(&root))
            .filter(|path| !path.components().any(|part| part.as_os_str() == DEPENDENCIES))
            .collect();
        let only_references = contents.get("references").is_some()
            && contents
                .get("files")
                .and_then(Value::as_array)
                .is_some_and(Vec::is_empty);
        pending.extend(references);
        if !only_references {
            checked.push(config);
        }
    }
    checked.sort_unstable();
    Ok(checked)
}

fn referenced(config: &Path, reference: &str) -> Option<PathBuf> {
    let target = normalize(&config.parent()?.join(reference));
    let file = if target.is_dir() {
        target.join(TSCONFIG)
    } else {
        target
    };
    file.is_file().then_some(file)
}

fn read_config(config: &Path) -> Value {
    fs::read_to_string(config)
        .ok()
        .and_then(|text| serde_json::from_str(&plain_json(&text)).ok())
        .unwrap_or(Value::Null)
}

fn plain_json(text: &str) -> String {
    let mut plain = String::with_capacity(text.len());
    let mut chars = text.trim_start_matches('\u{feff}').chars().peekable();
    let mut in_string = false;
    let mut comma = None;
    while let Some(char) = chars.next() {
        if in_string {
            plain.push(char);
            match char {
                '\\' => plain.extend(chars.next()),
                '"' => in_string = false,
                _ => {}
            }
            continue;
        }
        match char {
            '/' if chars.peek() == Some(&'/') => {
                while chars.next_if(|&next| next != '\n').is_some() {}
            }
            '/' if chars.peek() == Some(&'*') => {
                chars.next();
                let mut last = ' ';
                for next in chars.by_ref() {
                    if last == '*' && next == '/' {
                        break;
                    }
                    last = next;
                }
                plain.push(' ');
            }
            _ => {
                if matches!(char, '}' | ']')
                    && let Some(at) = comma
                {
                    plain.replace_range(at..=at, " ");
                }
                if !char.is_whitespace() {
                    comma = (char == ',').then_some(plain.len());
                }
                in_string = char == '"';
                plain.push(char);
            }
        }
    }
    plain
}

pub(crate) fn installation(project: &Path, folder: &Path) -> Option<Installation> {
    folder
        .ancestors()
        .take_while(|dir| dir.starts_with(project))
        .map(|dir| dir.join(DEPENDENCIES).join("typescript"))
        .find(|dir| dir.join("package.json").is_file() && dir.join("bin").join("tsc").is_file())
        .map(|folder| Installation { folder })
}

pub(crate) fn normalize(path: &Path) -> PathBuf {
    let mut normalized = PathBuf::new();
    for part in path.components() {
        match part {
            Component::ParentDir => {
                normalized.pop();
            }
            Component::CurDir => {}
            part => normalized.push(part),
        }
    }
    normalized
}

fn is_windows_absolute(path: &str) -> bool {
    path.starts_with("\\\\")
        || matches!(path.as_bytes(), [drive, b':', b'/' | b'\\', ..] if drive.is_ascii_alphabetic())
}

fn resolve(folder: &Path, path: &str) -> String {
    if is_windows_absolute(path) {
        return path.to_owned();
    }
    normalize(&folder.join(path)).to_string_lossy().into_owned()
}

fn location(line: &str) -> Option<(&str, u32, u32, &str)> {
    line.match_indices(ERROR_MARK).find_map(|(at, mark)| {
        let (path, position) = line[..at].rsplit_once('(')?;
        let (row, column) = position.split_once(',')?;
        Some((
            path,
            row.parse().ok()?,
            column.parse().ok()?,
            &line[at + mark.len()..],
        ))
    })
}

fn parse_errors(folder: &Path, config: &Path, output: &str) -> Vec<CodeError> {
    let mut errors: Vec<CodeError> = Vec::new();
    let mut open = false;
    for line in output.lines() {
        if open && line.starts_with(' ') {
            if let Some(error) = errors.last_mut() {
                error.message.push('\n');
                error.message.push_str(line);
            }
            continue;
        }
        let found = match line.strip_prefix("error TS") {
            Some(rest) => Some((config.to_string_lossy().into_owned(), 1, 1, rest)),
            None => location(line)
                .map(|(path, row, column, rest)| (resolve(folder, path), row, column, rest)),
        };
        let found = found.and_then(|(path, line, column, rest)| {
            let (number, message) = rest.split_once(": ")?;
            Some(CodeError {
                path,
                line,
                column,
                code: format!("TS{number}"),
                message: message.to_owned(),
            })
        });
        open = found.is_some();
        errors.extend(found);
    }
    errors
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::temporary_dir::TemporaryDir;

    fn write(dir: &Path, name: &str, contents: &str) {
        let path = dir.join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, contents).unwrap();
    }

    fn install(dir: &Path, folder: &str) {
        let typescript = Path::new(folder).join("node_modules/typescript");
        write(dir, typescript.join("package.json").to_str().unwrap(), "{}");
        write(dir, typescript.join("bin/tsc").to_str().unwrap(), "");
    }

    fn path(dir: &Path, name: &str) -> String {
        normalize(&dir.join(name)).to_string_lossy().into_owned()
    }

    fn ready(dir: &Path) -> (Vec<String>, Vec<String>) {
        match setup(dir, None, || true).unwrap() {
            TypeSetup::Ready { configs, missing } => (configs, missing),
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn finds_the_configurations_of_the_root_and_its_subfolders() {
        let dir = TemporaryDir::new();
        install(&dir.0, "");
        write(&dir.0, "tsconfig.json", "{}");
        write(&dir.0, "frontend/tsconfig.json", "{}");
        write(&dir.0, "scripts/jsconfig.json", "{}");
        write(&dir.0, "frontend/jsconfig.json", "{}");
        write(&dir.0, "node_modules/lib/tsconfig.json", "{}");

        assert_eq!(
            ready(&dir.0),
            (
                vec![
                    path(&dir.0, "frontend/tsconfig.json"),
                    path(&dir.0, "scripts/jsconfig.json"),
                    path(&dir.0, "tsconfig.json"),
                ],
                vec![]
            )
        );
    }

    #[test]
    fn follows_references_once_and_skips_a_configuration_that_only_has_them() {
        let dir = TemporaryDir::new();
        install(&dir.0, "");
        write(
            &dir.0,
            "tsconfig.json",
            r#"{ "files": [], "references": [{ "path": "./tsconfig.app.json" }, { "path": "lib" }, { "path": "gone" }] }"#,
        );
        write(
            &dir.0,
            "tsconfig.app.json",
            r#"{ "references": [{ "path": "lib/tsconfig.json" }] }"#,
        );
        write(&dir.0, "lib/tsconfig.json", "{}");

        assert_eq!(
            ready(&dir.0).0,
            vec![path(&dir.0, "lib/tsconfig.json"), path(&dir.0, "tsconfig.app.json")]
        );
    }

    #[test]
    fn leaves_out_what_git_ignores() {
        let dir = TemporaryDir::new();
        install(&dir.0, "");
        write(&dir.0, ".git/HEAD", "ref: refs/heads/main\n");
        write(&dir.0, ".gitignore", "dist/\n");
        write(&dir.0, "tsconfig.json", "{}");
        write(&dir.0, "dist/tsconfig.json", "{}");

        assert_eq!(ready(&dir.0).0, vec![path(&dir.0, "tsconfig.json")]);
    }

    #[test]
    fn reads_a_configuration_with_comments_and_trailing_commas() {
        let text = "\u{feff}{\n  // one\n  \"files\": [ /* none */ ],\n  \"a\": \"//, }\",\n  \"references\": [{ \"path\": \"./x\", },\n  ], // end\n}";

        let value: Value = serde_json::from_str(&plain_json(text)).unwrap();

        assert_eq!(value["files"], serde_json::json!([]));
        assert_eq!(value["a"], "//, }");
        assert_eq!(value["references"][0]["path"], "./x");
    }

    #[test]
    fn tells_what_is_missing() {
        let dir = TemporaryDir::new();
        assert_eq!(setup(&dir.0, None, || true).unwrap(), TypeSetup::NoConfig);

        write(&dir.0, "web/tsconfig.json", "{}");
        assert_eq!(
            setup(&dir.0, None, || true).unwrap(),
            TypeSetup::NoTypescript {
                missing: vec![path(&dir.0, "web/tsconfig.json")]
            }
        );

        install(&dir.0, "api");
        write(&dir.0, "api/tsconfig.json", "{}");
        assert_eq!(setup(&dir.0, None, || false).unwrap(), TypeSetup::NoNode);
        assert_eq!(
            ready(&dir.0),
            (
                vec![path(&dir.0, "api/tsconfig.json")],
                vec![path(&dir.0, "web/tsconfig.json")]
            )
        );
    }

    #[test]
    fn uses_the_typescript_of_a_parent_folder_but_none_above_the_project() {
        let dir = TemporaryDir::new();
        install(&dir.0, "");
        write(&dir.0, "project/packages/web/tsconfig.json", "{}");
        let project = dir.0.join("project");

        assert!(matches!(
            setup(&project, None, || true).unwrap(),
            TypeSetup::NoTypescript { .. }
        ));
        install(&dir.0, "project");
        assert_eq!(ready(&project).0.len(), 1);
    }

    fn error(path: &str, line: u32, column: u32, code: &str, message: &str) -> CodeError {
        CodeError {
            path: path.to_owned(),
            line,
            column,
            code: code.to_owned(),
            message: message.to_owned(),
        }
    }

    #[cfg(unix)]
    #[test]
    fn reads_the_errors_of_the_output() {
        let output = "src/a b (x)/año(1).ts(3,7): error TS2322: Type 'A' is not assignable to type 'B'.\n  Property 'x' is missing.\n    More.\n../shared/b.ts(1,1): error TS2304: Cannot find name '(1,2): error TS1'.\nC:/code/web/c.ts(2,3): error TS1005: ';' expected.\nerror TS5023: Unknown option.\nsomething else\n  indented noise\n";

        assert_eq!(
            parse_errors(Path::new("/code/web"), Path::new("/code/web/tsconfig.json"), output),
            vec![
                error(
                    "/code/web/src/a b (x)/año(1).ts",
                    3,
                    7,
                    "TS2322",
                    "Type 'A' is not assignable to type 'B'.\n  Property 'x' is missing.\n    More."
                ),
                error("/code/shared/b.ts", 1, 1, "TS2304", "Cannot find name '(1,2): error TS1'."),
                error("C:/code/web/c.ts", 2, 3, "TS1005", "';' expected."),
                error("/code/web/tsconfig.json", 1, 1, "TS5023", "Unknown option."),
            ]
        );
    }

    #[test]
    fn keeps_one_build_information_file_for_each_configuration() {
        let cache = Path::new("/cache");
        let app = build_info(cache, Path::new("/code/tsconfig.app.json"));

        assert_eq!(app, build_info(cache, Path::new("/code/tsconfig.app.json")));
        assert_ne!(app, build_info(cache, Path::new("/code/tsconfig.spec.json")));
        assert_eq!(app.parent(), Some(cache));
    }

    #[cfg(unix)]
    fn alive(pid: &str) -> bool {
        fs::read_to_string(format!("/proc/{}/stat", pid.trim()))
            .is_ok_and(|stat| !stat.contains(") Z "))
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn cancels_a_running_check_with_its_children() {
        let dir = TemporaryDir::new();
        let checks = TypeChecks::default();
        let file = dir.0.join("pid");
        let script = format!("sleep 30 & echo $! > '{}'; wait", file.display());
        let running = checks.clone();
        let started = thread::spawn(move || {
            running
                .run(5, Command::new("sh").args(["-c", &script]))
                .unwrap()
        });
        let pid = loop {
            match fs::read_to_string(&file) {
                Ok(pid) if pid.ends_with('\n') => break pid,
                _ => thread::sleep(WAIT_STEP),
            }
        };

        checks.cancel(5);

        assert!(started.join().unwrap().is_none());
        for _ in 0..100 {
            if !alive(&pid) {
                break;
            }
            thread::sleep(WAIT_STEP);
        }
        assert!(!alive(&pid));
        assert!(checks.run(5, &mut Command::new("true")).unwrap().is_none());
        assert!(checks.run(6, &mut Command::new("true")).unwrap().is_some());
        checks.close();
        assert!(checks.run(7, &mut Command::new("true")).unwrap().is_none());
    }
}
