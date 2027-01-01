use std::collections::HashMap;
use std::fs;
use std::io::{self, BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{ChildStdin, Command, Stdio};
use std::sync::mpsc::{Receiver, Sender, channel};
use std::sync::{Arc, Mutex, Weak};
use std::thread;
use std::time::{Duration, Instant};

use ignore::gitignore::gitconfig_excludes_path;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::ipc::Channel;
use tauri::{AppHandle, State};

use crate::data_file;
use crate::environment;
use crate::failure::Failure;
use crate::java_server;
use crate::language_packages;
use crate::type_errors::{self, TypeChecks, lock};

const SERVER_ENTRY: &str = "node_modules/typescript-language-server/lib/cli.mjs";
const ANGULAR_ENTRY: &str = "node_modules/@angular/language-server/bin/ngserver";
const ANGULAR_CORE: &str = "@angular/core";
const FIRST_NATIVE_VERSION: u32 = 7;
const LARGEST_MESSAGE: usize = 256 * 1024 * 1024;
const WAIT_STEP: Duration = Duration::from_millis(20);
const GRACE: Duration = Duration::from_secs(3);
const EXIT_GRACE: Duration = Duration::from_millis(800);
const SHUTDOWN: &str = r#"{"jsonrpc":"2.0","id":"nitu-shutdown","method":"shutdown"}"#;
const EXIT: &str = r#"{"jsonrpc":"2.0","method":"exit"}"#;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum ServerEvent {
    Message { message: String },
    Closed,
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ServerName {
    Typescript,
    Angular,
    Web,
    Java,
}

#[derive(Debug, Serialize)]
pub struct StartedServer {
    id: u32,
    options: Value,
}

struct Server {
    input: Sender<Vec<u8>>,
    child: type_errors::Group,
    marker: Option<String>,
    packages: Packages,
}

type Packages = &'static [&'static str];

#[derive(Default)]
struct Registry {
    generation: u64,
    last_id: u32,
    servers: HashMap<u32, Server>,
    closing: Vec<(Packages, Weak<()>)>,
}

impl Registry {
    fn close(&mut self, server: Server, grace: Duration) -> thread::JoinHandle<()> {
        let alive = Arc::new(());
        self.closing.retain(|(_, closing)| closing.strong_count() > 0);
        self.closing.push((server.packages, Arc::downgrade(&alive)));
        thread::spawn(move || {
            server.close(grace);
            drop(alive);
        })
    }
}

#[derive(Clone, Default)]
pub struct LanguageServers(Arc<Mutex<Registry>>);

impl LanguageServers {
    fn generation(&self) -> u64 {
        lock(&self.0).generation
    }

    fn start(
        &self,
        generation: u64,
        packages: Packages,
        mut command: Command,
        emit: impl Fn(ServerEvent) + Send + 'static,
    ) -> io::Result<Option<u32>> {
        let mut registry = lock(&self.0);
        if registry.generation != generation {
            return Ok(None);
        }
        let server = Server::spawn(&mut command, packages, emit)?;
        registry.last_id += 1;
        let id = registry.last_id;
        registry.servers.insert(id, server);
        Ok(Some(id))
    }

    fn send(&self, id: u32, message: &str) -> Result<(), Failure> {
        let registry = lock(&self.0);
        let server = registry.servers.get(&id).ok_or(Failure::ServerGone)?;
        server.input.send(frame(message)).map_err(|_| Failure::ServerGone)
    }

    fn stop(&self, id: u32) -> Option<thread::JoinHandle<()>> {
        let mut registry = lock(&self.0);
        let server = registry.servers.remove(&id)?;
        Some(registry.close(server, GRACE))
    }

    fn close_every(&self, grace: Duration) -> Vec<thread::JoinHandle<()>> {
        let mut registry = lock(&self.0);
        registry.generation += 1;
        let servers: Vec<_> = registry.servers.drain().map(|(_, server)| server).collect();
        servers
            .into_iter()
            .map(|server| registry.close(server, grace))
            .collect()
    }

    pub fn stop_all(&self) {
        self.close_every(GRACE);
    }

    pub fn close_all(&self) {
        for thread in self.close_every(EXIT_GRACE) {
            let _ = thread.join();
        }
    }

    pub fn stop_using(&self, package: &str) {
        let closing: Vec<_> = {
            let mut registry = lock(&self.0);
            let used: Vec<u32> = registry
                .servers
                .iter()
                .filter(|(_, server)| server.packages.contains(&package))
                .map(|(&id, _)| id)
                .collect();
            used.iter()
                .filter_map(|id| registry.servers.remove(id))
                .collect::<Vec<_>>()
                .into_iter()
                .map(|server| registry.close(server, GRACE))
                .collect()
        };
        for thread in closing {
            let _ = thread.join();
        }
        let deadline = Instant::now() + GRACE * 2;
        while lock(&self.0)
            .closing
            .iter()
            .any(|(used, closing)| used.contains(&package) && closing.strong_count() > 0)
            && Instant::now() < deadline
        {
            thread::sleep(WAIT_STEP);
        }
    }
}

impl Server {
    fn spawn(
        command: &mut Command,
        packages: Packages,
        emit: impl Fn(ServerEvent) + Send + 'static,
    ) -> io::Result<Self> {
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        type_errors::in_own_group(command);
        let marker = java_server::marker_of(command);
        let mut child = type_errors::Group::spawn(command)?;
        #[cfg(windows)]
        if let Some(marker) = &marker {
            java_server::watch(marker, &child);
        }
        let (input, messages) = channel();
        if let Some(stdin) = child.stdin.take() {
            thread::spawn(move || write_messages(stdin, &messages));
        }
        if let Some(mut errors) = child.stderr.take() {
            thread::spawn(move || io::copy(&mut errors, &mut io::sink()));
        }
        if let Some(output) = child.stdout.take() {
            thread::spawn(move || {
                let mut output = BufReader::new(output);
                while let Some(message) = read_message(&mut output) {
                    emit(ServerEvent::Message { message });
                }
                emit(ServerEvent::Closed);
            });
        }
        Ok(Self {
            input,
            child,
            marker,
            packages,
        })
    }

    fn close(self, grace: Duration) {
        let Self {
            input,
            mut child,
            marker,
            ..
        } = self;
        let _ = input.send(frame(SHUTDOWN));
        let _ = input.send(frame(EXIT));
        drop(input);
        let deadline = Instant::now() + grace;
        while matches!(child.try_wait(), Ok(None)) && Instant::now() < deadline {
            thread::sleep(WAIT_STEP);
        }
        type_errors::kill_tree(child);
        if let Some(marker) = marker {
            java_server::kill_marked(&marker);
        }
    }
}

fn write_messages(mut stdin: ChildStdin, messages: &Receiver<Vec<u8>>) {
    for message in messages {
        if stdin.write_all(&message).and_then(|()| stdin.flush()).is_err() {
            break;
        }
    }
}

fn frame(message: &str) -> Vec<u8> {
    format!("Content-Length: {}\r\n\r\n{message}", message.len()).into_bytes()
}

fn read_message(output: &mut impl BufRead) -> Option<String> {
    let mut length = None;
    loop {
        let mut line = Vec::new();
        if output.read_until(b'\n', &mut line).ok()? == 0 {
            return None;
        }
        let line = String::from_utf8_lossy(&line);
        let line = line.trim_end();
        if line.is_empty() {
            break;
        }
        if let Some((name, value)) = line.split_once(':')
            && name.eq_ignore_ascii_case("content-length")
        {
            length = value.trim().parse::<usize>().ok();
        }
    }
    let length = length.filter(|&length| length <= LARGEST_MESSAGE)?;
    let mut body = vec![0; length];
    output.read_exact(&mut body).ok()?;
    Some(String::from_utf8_lossy(&body).into_owned())
}

#[tauri::command]
pub async fn find_language_server(
    checks: State<'_, TypeChecks>,
    server: ServerName,
    project: PathBuf,
    file: PathBuf,
) -> Result<Option<String>, Failure> {
    let checks = checks.inner().clone();
    type_errors::in_background(move || {
        let installation = match server {
            ServerName::Typescript => installation_for(&project, &file),
            ServerName::Angular => angular_installation_for(&project, &file),
            ServerName::Web => web_installation_for(&project, &file),
            ServerName::Java => return Ok(java_installation_for(&project)),
        };
        Ok(installation.filter(|_| checks.node().is_some()))
    })
    .await
}

#[tauri::command]
pub async fn start_language_server(
    app: AppHandle,
    checks: State<'_, TypeChecks>,
    servers: State<'_, LanguageServers>,
    server: ServerName,
    project: PathBuf,
    installation: PathBuf,
    events: Channel<ServerEvent>,
) -> Result<StartedServer, Failure> {
    let checks = checks.inner().clone();
    let servers = servers.inner().clone();
    let generation = servers.generation();
    let data = data_file::data_dir(&app)?;
    let package = language_packages::package_folder(
        &data,
        match server {
            ServerName::Angular => &language_packages::ANGULAR,
            _ => &language_packages::TYPESCRIPT,
        },
    );
    type_errors::in_background(move || {
        if !type_errors::is_allowed(&data, &project) {
            return Err(Failure::CheckNotAllowed);
        }
        let emit = move |event| {
            let _ = events.send(event);
        };
        let packages: Packages = match server {
            ServerName::Typescript => &["typescript"],
            ServerName::Angular => &["angular"],
            ServerName::Web => &["html", "css", "scss"],
            ServerName::Java => &["java"],
        };
        let start = |command, options| {
            let id = servers
                .start(generation, packages, command, emit)
                .map_err(|error| Failure::StartFailed {
                    cause: Box::new(error.into()),
                })?
                .ok_or(Failure::ServerGone)?;
            Ok(StartedServer { id, options })
        };
        if let ServerName::Java = server {
            let java = java_server::launch(&app, &data, &project)?;
            let options = json!({ "mirror": java.mirror, "modules": java.modules });
            return start(java.command, options);
        }
        let (node, path) = checks.node().ok_or_else(type_errors::node_missing)?;
        let launch = match server {
            ServerName::Typescript => launch(&project, &installation, &package.join(SERVER_ENTRY))?,
            ServerName::Angular => launch_angular(&project, &installation, &package)?,
            ServerName::Web => launch_web(&project, &data)?,
            ServerName::Java => return Err(Failure::ServerGone),
        };
        let mut command = environment::command(node);
        command
            .current_dir(&installation)
            .env("PATH", path)
            .env("NODE_OPTIONS", node_options(std::env::var("NODE_OPTIONS").ok()))
            .args(&launch.args);
        start(command, launch.options)
    })
    .await
}

#[tauri::command(async)]
pub fn send_language_server(
    servers: State<'_, LanguageServers>,
    id: u32,
    message: String,
) -> Result<(), Failure> {
    servers.send(id, &message)
}

#[tauri::command]
pub async fn stop_language_server(
    servers: State<'_, LanguageServers>,
    id: u32,
) -> Result<(), Failure> {
    let Some(closing) = servers.stop(id) else {
        return Ok(());
    };
    type_errors::in_background(move || closing.join().map_err(|_| Failure::ProcessNotEnded)).await
}

fn java_installation_for(project: &Path) -> Option<String> {
    let project = type_errors::normalize(project);
    (!java_server::modules(&project).is_empty())
        .then(|| project.to_str().map(str::to_owned))
        .flatten()
}

fn installation_for(project: &Path, file: &Path) -> Option<String> {
    let project = type_errors::normalize(project);
    let file = type_errors::normalize(file);
    let folder = file.parent().filter(|_| file.starts_with(&project))?;
    let typescript = type_errors::installation(&project, folder)?.folder;
    typescript.parent()?.parent()?.to_str().map(str::to_owned)
}

fn angular_installation_for(project: &Path, file: &Path) -> Option<String> {
    let project = type_errors::normalize(project);
    let file = type_errors::normalize(file);
    let folder = file.parent().filter(|_| file.starts_with(&project))?;
    type_errors::package_above(&project, folder, ANGULAR_CORE)?
        .to_str()
        .map(str::to_owned)
}

fn web_installation_for(project: &Path, file: &Path) -> Option<String> {
    let project = type_errors::normalize(project);
    type_errors::normalize(file)
        .starts_with(&project)
        .then(|| project.to_str().map(str::to_owned))
        .flatten()
}

fn launch_web(project: &Path, data: &Path) -> Result<Launch, Failure> {
    let project = type_errors::normalize(project);
    let files = type_errors::web_files(&project, gitconfig_excludes_path().as_deref())?;
    Ok(Launch {
        args: ["--input-type=module", "--eval", type_errors::WEB_SCRIPT, "--", "--stdio"]
            .map(PathBuf::from)
            .into(),
        options: json!({
            "root": project,
            "files": files,
            "packages": type_errors::web_packages(data),
        }),
    })
}

struct Launch {
    args: Vec<PathBuf>,
    options: Value,
}

fn launch(project: &Path, installation: &Path, server: &Path) -> Result<Launch, Failure> {
    let project = type_errors::normalize(project);
    let installation = type_errors::normalize(installation);
    let typescript = type_errors::installation(&project, &installation)
        .filter(|_| installation.starts_with(&project))
        .ok_or(Failure::NoTypescript)?
        .folder;
    if major_version(&typescript).is_some_and(|version| version >= FIRST_NATIVE_VERSION) {
        return Ok(Launch {
            args: vec![
                typescript.join("bin").join("tsc"),
                "--lsp".into(),
                "--stdio".into(),
            ],
            options: json!({
                "userPreferences": {
                    "disableAutomaticTypeAcquisition": true,
                    "tsserver": { "automaticTypeAcquisition": { "enabled": false } },
                },
            }),
        });
    }
    if !server.is_file() {
        return Err(Failure::TypescriptServerMissing);
    }
    Ok(Launch {
        args: vec![server.to_path_buf(), "--stdio".into()],
        options: json!({
            "disableAutomaticTypingAcquisition": true,
            "tsserver": { "path": typescript.join("lib"), "useSyntaxServer": "never" },
        }),
    })
}

fn launch_angular(project: &Path, installation: &Path, package: &Path) -> Result<Launch, Failure> {
    let project = type_errors::normalize(project);
    let installation = type_errors::normalize(installation);
    type_errors::package_above(&project, &installation, ANGULAR_CORE)
        .filter(|_| installation.starts_with(&project))
        .ok_or(Failure::NoAngular)?;
    let server = package.join(ANGULAR_ENTRY);
    if !server.is_file() {
        return Err(Failure::AngularServerMissing);
    }
    let mut args = vec![
        server,
        "--stdio".into(),
        "--tsProbeLocations".into(),
        package.to_path_buf(),
        "--ngProbeLocations".into(),
        package.to_path_buf(),
    ];
    if let Some(typescript) = type_errors::installation(&project, &installation) {
        let library = typescript.folder.join("lib");
        if library.join("tsserverlibrary.js").is_file() {
            args.extend(["--tsdk".into(), library]);
        }
    }
    Ok(Launch {
        args,
        options: json!({}),
    })
}

fn node_options(inherited: Option<String>) -> String {
    match inherited.filter(|options| !options.is_empty()) {
        Some(options) => format!("{} {options}", type_errors::LOW_MEMORY_FLAG),
        None => type_errors::LOW_MEMORY_FLAG.to_owned(),
    }
}

fn major_version(typescript: &Path) -> Option<u32> {
    let package = fs::read(typescript.join("package.json")).ok()?;
    let package: Value = serde_json::from_slice(&package).ok()?;
    package["version"].as_str()?.split('.').next()?.parse().ok()
}

#[cfg(test)]
mod tests {
    use std::io::Read;

    use super::*;
    use crate::temporary_dir::TemporaryDir;

    struct Trickle<'a>(&'a [u8]);

    impl Read for Trickle<'_> {
        fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
            let length = self.0.len().min(buffer.len()).min(1);
            buffer[..length].copy_from_slice(&self.0[..length]);
            self.0 = &self.0[length..];
            Ok(length)
        }
    }

    fn write(dir: &Path, name: &str, contents: &str) {
        let path = dir.join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, contents).unwrap();
    }

    fn install(dir: &Path, version: &str) {
        let package = format!(r#"{{"version":"{version}"}}"#);
        write(dir, "node_modules/typescript/package.json", &package);
        write(dir, "node_modules/typescript/bin/tsc", "");
    }

    fn all(mut output: impl BufRead) -> Vec<String> {
        std::iter::from_fn(|| read_message(&mut output)).collect()
    }

    #[test]
    fn separates_messages_that_arrive_together_or_byte_by_byte() {
        let texts = [r#"{"a":"canción 🎉"}"#, "{}", r#"{"b":"línea\r\n\r\nfin"}"#];
        let bytes: Vec<u8> = texts.iter().flat_map(|text| frame(text)).collect();

        assert_eq!(all(bytes.as_slice()), texts);
        assert_eq!(all(BufReader::with_capacity(1, Trickle(&bytes))), texts);
        assert!(frame(texts[0]).starts_with(b"Content-Length: 21\r\n\r\n"));
    }

    #[test]
    fn stops_reading_at_a_broken_or_unfinished_message() {
        assert!(all(b"Content-Length: 5\r\n\r\n{}".as_slice()).is_empty());
        assert!(all(b"Content-Type: x\r\n\r\n{}".as_slice()).is_empty());
        let with_type = b"Content-Type: x\r\ncontent-length: 2\r\n\r\n{}".as_slice();
        assert_eq!(all(with_type), ["{}"]);
    }

    #[test]
    fn asks_node_to_save_memory_and_keeps_the_options_of_the_person() {
        assert_eq!(node_options(None), "--max-semi-space-size=1");
        assert_eq!(
            node_options(Some("--trace-warnings".into())),
            "--max-semi-space-size=1 --trace-warnings"
        );
    }

    #[cfg(unix)]
    fn program(unix: &str, _windows: &str) -> Command {
        let mut command = Command::new("sh");
        command.args(["-c", unix]);
        command
    }

    #[cfg(windows)]
    fn program(_unix: &str, windows: &str) -> Command {
        let mut command = Command::new("node");
        command.args(["-e", windows]);
        command
    }

    fn echo() -> Command {
        program("cat", "process.stdin.pipe(process.stdout)")
    }

    fn started(
        servers: &LanguageServers,
        command: Command,
    ) -> (u32, Receiver<ServerEvent>) {
        let (emit, events) = channel();
        let id = servers
            .start(servers.generation(), &[], command, move |event| {
                let _ = emit.send(event);
            })
            .unwrap()
            .unwrap();
        (id, events)
    }

    fn next(events: &Receiver<ServerEvent>) -> ServerEvent {
        events.recv_timeout(Duration::from_secs(15)).unwrap()
    }

    fn message(text: &str) -> ServerEvent {
        ServerEvent::Message {
            message: text.into(),
        }
    }

    #[cfg(windows)]
    use crate::temporary_dir::is_running;

    #[cfg(unix)]
    fn is_running(pid: &str) -> bool {
        fs::read_to_string(format!("/proc/{pid}/stat"))
            .is_ok_and(|stat| !stat.rsplit(')').next().unwrap().trim().starts_with(['Z', 'X']))
    }

    #[test]
    fn passes_messages_both_ways_and_closes() {
        let servers = LanguageServers::default();
        let (id, events) = started(&servers, echo());

        servers.send(id, r#"{"x":"ñ 🎉"}"#).unwrap();
        assert_eq!(next(&events), message(r#"{"x":"ñ 🎉"}"#));
        servers.stop(id).unwrap().join().unwrap();

        assert_eq!(next(&events), message(SHUTDOWN));
        assert_eq!(next(&events), message(EXIT));
        assert_eq!(next(&events), ServerEvent::Closed);
        assert!(servers.send(id, "{}").is_err());
    }

    #[test]
    fn says_when_a_server_dies() {
        let servers = LanguageServers::default();
        let script = r"printf 'Content-Length: 2\r\n\r\n{}'; echo mal >&2; exit 1";
        let windows = r"process.stdout.write('Content-Length: 2\r\n\r\n{}'); process.stderr.write('mal'); process.exitCode = 1";
        let (id, events) = started(&servers, program(script, windows));

        assert_eq!(next(&events), message("{}"));
        assert_eq!(next(&events), ServerEvent::Closed);
        servers.stop(id).unwrap().join().unwrap();
    }

    #[test]
    fn kills_a_server_that_does_not_close_with_its_children() {
        let dir = TemporaryDir::new();
        let pids = dir.0.join("pids");
        let servers = LanguageServers::default();
        let script = format!(
            "sleep 30 & echo $$ $! > '{}'; printf 'Content-Length: 2\\r\\n\\r\\n{{}}'; while :; do sleep 1; done",
            pids.display()
        );
        let windows = format!(
            "const child = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {{}}, 30000)'], {{ detached: true, stdio: 'ignore' }}); \
             require('fs').writeFileSync('{}', process.pid + ' ' + child.pid); \
             process.stdout.write('Content-Length: 2\\r\\n\\r\\n{{}}'); setInterval(() => {{}}, 1000)",
            pids.display().to_string().replace('\\', "/")
        );
        let (_, events) = started(&servers, program(&script, &windows));
        assert_eq!(next(&events), message("{}"));
        let pids = fs::read_to_string(pids).unwrap();

        servers.close_all();

        assert_eq!(next(&events), ServerEvent::Closed);
        let deadline = Instant::now() + Duration::from_secs(2);
        while pids.split_whitespace().any(is_running) && Instant::now() < deadline {
            thread::sleep(WAIT_STEP);
        }
        assert_eq!(pids.split_whitespace().filter(|pid| is_running(pid)).count(), 0);
    }

    #[cfg(windows)]
    #[test]
    fn frees_the_folder_of_a_server_and_of_what_it_started() {
        let dir = TemporaryDir::new();
        let folder = dir.0.join("app.worktrees").join("rama ñ");
        fs::create_dir_all(&folder).unwrap();
        let pid = dir.0.join("pid");
        let servers = LanguageServers::default();
        let script = format!(
            "const child = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {{}}, 30000)'], {{ detached: true, stdio: 'ignore' }}); \
             require('fs').writeFileSync('{}', String(child.pid)); \
             process.stdout.write('Content-Length: 2\\r\\n\\r\\n{{}}'); process.stdin.resume()",
            pid.display().to_string().replace('\\', "/")
        );
        let mut command = program("", &script);
        command.current_dir(&folder);
        let (id, events) = started(&servers, command);
        assert_eq!(next(&events), message("{}"));
        assert!(crate::windows::folders::is_in_use(&folder));

        servers.stop(id).unwrap().join().unwrap();

        assert!(!is_running(&fs::read_to_string(pid).unwrap()));
        assert!(!crate::windows::folders::is_in_use(&folder));
        fs::remove_dir_all(&folder).unwrap();
    }

    #[test]
    fn does_not_start_a_server_asked_for_before_closing_all() {
        let servers = LanguageServers::default();
        let generation = servers.generation();
        servers.stop_all();

        let id = servers.start(generation, &[], echo(), |_| ()).unwrap();

        assert_eq!(id, None);
    }

    #[test]
    fn finds_the_typescript_of_a_file_without_leaving_the_project() {
        let dir = TemporaryDir::new();
        let project = dir.0.join("app");
        install(&dir.0, "6.0.3");
        install(&project.join("web"), "7.1.2");
        let found = |file: &str| installation_for(&project, &project.join(file));

        assert_eq!(found("web/src/a.ts"), project.join("web").to_str().map(str::to_owned));
        assert_eq!(found("a.ts"), None);
        assert_eq!(found("web/../../a.ts"), None);
    }

    #[test]
    fn runs_the_angular_server_with_the_typescript_of_the_project_when_it_can() {
        let dir = TemporaryDir::new();
        let project = dir.0.join("app");
        let package = dir.0.join("angular");
        write(&project, "web/node_modules/@angular/core/package.json", "{}");
        install(&project, "6.0.3");
        write(&package, ANGULAR_ENTRY, "");
        let web = project.join("web");

        assert_eq!(
            angular_installation_for(&project, &web.join("src/a.html")),
            web.to_str().map(str::to_owned)
        );
        assert_eq!(angular_installation_for(&project, &project.join("a.html")), None);

        let plain = launch_angular(&project, &web, &package).unwrap();
        assert_eq!(plain.args[0], package.join(ANGULAR_ENTRY));
        assert!(!plain.args.contains(&PathBuf::from("--tsdk")));

        write(&project, "node_modules/typescript/lib/tsserverlibrary.js", "");
        let own = launch_angular(&project, &web, &package).unwrap();
        assert_eq!(own.args.last(), Some(&project.join("node_modules/typescript/lib")));

        assert!(launch_angular(&project, &project, &package).is_err());
        assert!(launch_angular(&project, &web, &dir.0.join("missing")).is_err());
    }

    #[test]
    fn runs_the_server_that_goes_with_the_version_of_the_project() {
        let dir = TemporaryDir::new();
        let [old, new] = ["old", "new"].map(|name| dir.0.join(name));
        install(&old, "6.0.3");
        install(&new, "7.1.2");
        write(&dir.0, "cli.mjs", "");
        let bundled = dir.0.join("cli.mjs");

        let native = launch(&dir.0, &new, &bundled).unwrap();
        assert_eq!(native.args[0], new.join("node_modules/typescript/bin/tsc"));
        assert_eq!(native.args[1], PathBuf::from("--lsp"));
        assert_eq!(native.options["userPreferences"]["disableAutomaticTypeAcquisition"], true);

        let layered = launch(&dir.0, &old, &bundled).unwrap();
        assert_eq!(layered.args[0], bundled);
        assert_eq!(layered.options["disableAutomaticTypingAcquisition"], true);
        assert_eq!(
            layered.options["tsserver"]["path"],
            json!(old.join("node_modules").join("typescript").join("lib"))
        );

        assert!(launch(&old, &new, &bundled).is_err());
        assert!(launch(&dir.0, &old, &dir.0.join("missing.mjs")).is_err());
    }
}
