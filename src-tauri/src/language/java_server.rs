use std::ffi::OsStr;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use ignore::gitignore::gitconfig_excludes_path;
use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::system::environment;
use crate::system::failure::Failure;
use crate::language::language_packages;
use crate::system::programs;
use crate::files::search;
use crate::language::type_errors;
#[cfg(windows)]
use crate::windows::language::java_mirror::{place, prune, remove as remove_link};
#[cfg(windows)]
use crate::windows::terminals::busy;
#[cfg(windows)]
use crate::windows::language::java_mirror;
#[cfg(windows)]
use crate::windows::language::java_processes;

#[cfg(not(windows))]
const FOLDER: &str = "java";
const MARKER: &str = "NITU_JDTLS";
const MINIMUM_JAVA: u32 = 25;
const HEAP: &str = "-Xmx1G";
const DAEMON_IDLE: &str = "-Dorg.gradle.daemon.idletimeout=30000";
const BUILD_FILES: [&str; 3] = ["pom.xml", "build.gradle", "build.gradle.kts"];
const BUILD_OUTPUTS: [&str; 8] = [
    "target",
    "build",
    "bin",
    ".gradle",
    ".settings",
    ".project",
    ".classpath",
    ".factorypath",
];
const NETWORK_FAILURES: [&str; 4] = [
    "UnknownHostException",
    "java.net.SocketException",
    "java.net.ConnectException",
    "Network is unreachable",
];
const PREVIOUS_GRACE: Duration = Duration::from_secs(5);
const WAIT_STEP: Duration = Duration::from_millis(50);
const NO_JAVA: Failure = Failure::JavaMissing {
    minimum: MINIMUM_JAVA,
};

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Module {
    folder: PathBuf,
    build_file: PathBuf,
}

pub(crate) fn modules(project: &Path) -> Vec<Module> {
    let project = type_errors::normalize(project);
    let Ok((_, mut builder)) = search::walker(&project, gitconfig_excludes_path().as_deref())
    else {
        return Vec::new();
    };
    builder.filter_entry(|entry| {
        let name = entry.file_name();
        name != OsStr::new(".git") && name != OsStr::new("node_modules")
    });
    let mut modules: Vec<Module> = builder
        .build()
        .filter_map(Result::ok)
        .filter(|entry| entry.file_type().is_some_and(|kind| kind.is_file()))
        .map(|entry| entry.into_path())
        .filter(|path| {
            path.file_name()
                .and_then(OsStr::to_str)
                .is_some_and(|name| BUILD_FILES.contains(&name))
        })
        .filter_map(|build_file| {
            Some(Module {
                folder: build_file.parent()?.to_path_buf(),
                build_file,
            })
        })
        .collect();
    modules.sort_by(|first, second| first.build_file.cmp(&second.build_file));
    modules.dedup_by(|next, kept| next.folder == kept.folder);
    modules
}

pub(crate) fn mirror(project: &Path, target: &Path, modules: &[Module]) -> io::Result<()> {
    let project = type_errors::normalize(project);
    let mut folders = vec![project.clone()];
    for module in modules {
        folders.extend(
            module
                .folder
                .ancestors()
                .take_while(|folder| folder.starts_with(&project) && *folder != project)
                .map(Path::to_path_buf),
        );
    }
    folders.sort();
    folders.dedup();
    for folder in &folders {
        let Ok(relative) = folder.strip_prefix(&project) else {
            continue;
        };
        let copy = target.join(relative);
        if copy.is_symlink() {
            remove_link(&copy)?;
        }
        fs::create_dir_all(&copy)?;
        for entry in fs::read_dir(folder)?.flatten() {
            let name = entry.file_name();
            let original = entry.path();
            if BUILD_OUTPUTS.iter().any(|output| name == OsStr::new(output))
                || folders.contains(&original)
            {
                continue;
            }
            place(&original, &copy.join(&name))?;
        }
        prune(folder, &copy, &BUILD_OUTPUTS)?;
    }
    Ok(())
}

#[cfg(unix)]
fn place(original: &Path, link: &Path) -> io::Result<()> {
    if fs::symlink_metadata(link).is_err() {
        std::os::unix::fs::symlink(original, link)?;
    }
    Ok(())
}

#[cfg(unix)]
fn prune(_folder: &Path, copy: &Path, _outputs: &[&str]) -> io::Result<()> {
    for entry in fs::read_dir(copy)?.flatten() {
        let link = entry.path();
        if link.is_symlink() && !link.exists() {
            remove_link(&link)?;
        }
    }
    Ok(())
}

#[cfg(unix)]
fn remove_link(link: &Path) -> io::Result<()> {
    fs::remove_file(link)
}

#[cfg(not(windows))]
fn root_folder(app: &AppHandle) -> Result<PathBuf, Failure> {
    let cache = app.path().app_cache_dir().map_err(Failure::system)?;
    Ok(cache.join(FOLDER))
}

#[cfg(windows)]
fn root_folder(app: &AppHandle) -> Result<PathBuf, Failure> {
    let local = app.path().local_data_dir().map_err(Failure::system)?;
    Ok(java_mirror::root_folder(&local, &app.config().identifier))
}

fn data_folder(root: &Path, project: &Path) -> PathBuf {
    let project = type_errors::normalize(project);
    let name = if cfg!(windows) {
        project.to_string_lossy().to_lowercase().into_bytes()
    } else {
        project.into_os_string().into_encoded_bytes()
    };
    let hash = name
        .iter()
        .fold(0xcbf2_9ce4_8422_2325_u64, |hash, &byte| {
            (hash ^ u64::from(byte)).wrapping_mul(0x100_0000_01b3)
        });
    root.join(format!("{hash:016x}"))
}

fn java_executable(home: Option<&str>, path: &str) -> Option<PathBuf> {
    let name = if cfg!(windows) { "java.exe" } else { "java" };
    home.map(|home| Path::new(home).join("bin").join(name))
        .filter(|java| java.is_file())
        .or_else(|| installed_java(path))
}

#[cfg(not(target_os = "macos"))]
fn installed_java(path: &str) -> Option<PathBuf> {
    programs::find("java", path)
}

#[cfg(target_os = "macos")]
fn installed_java(path: &str) -> Option<PathBuf> {
    crate::macos::java::installed(path)
}

fn java_version(output: &str) -> Option<u32> {
    let version = output.split("version \"").nth(1)?;
    let mut numbers = version.split(|character: char| !character.is_ascii_digit());
    let first: u32 = numbers.next()?.parse().ok()?;
    if first == 1 {
        numbers.next()?.parse().ok()
    } else {
        Some(first)
    }
}

fn checked_java(java: Option<PathBuf>) -> Result<PathBuf, Failure> {
    let java = java.ok_or(NO_JAVA)?;
    let mut command = environment::command(&java);
    command.arg("-version");
    type_errors::in_own_group(&mut command);
    let output = command.output().map_err(|_| NO_JAVA)?;
    let version = java_version(&String::from_utf8_lossy(&output.stderr)).ok_or(NO_JAVA)?;
    if version < MINIMUM_JAVA {
        return Err(Failure::JavaTooOld {
            version,
            minimum: MINIMUM_JAVA,
        });
    }
    Ok(java)
}

fn configuration_folder(system: &str, architecture: &str) -> &'static str {
    match (system, architecture) {
        ("windows", _) => "config_win",
        ("macos", "aarch64") => "config_mac_arm",
        ("macos", _) => "config_mac",
        _ => "config_linux",
    }
}

fn launcher(package: &Path) -> Option<PathBuf> {
    fs::read_dir(package.join("plugins"))
        .ok()?
        .flatten()
        .map(|entry| entry.path())
        .find(|path| {
            path.file_name()
                .and_then(OsStr::to_str)
                .is_some_and(|name| {
                    name.starts_with("org.eclipse.equinox.launcher_") && name.ends_with(".jar")
                })
        })
}

fn copy_files(from: &Path, to: &Path) -> io::Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)?.flatten() {
        let target = to.join(entry.file_name());
        if entry.path().is_file() && !target.exists() {
            fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

pub(crate) struct JavaLaunch {
    pub command: Command,
    pub mirror: PathBuf,
    pub modules: Vec<Module>,
}

pub(crate) fn launch(app: &AppHandle, data_dir: &Path, project: &Path) -> Result<JavaLaunch, Failure> {
    let package = language_packages::package_folder(data_dir, &language_packages::JAVA);
    let launcher = launcher(&package).ok_or(Failure::JavaPackageMissing)?;
    let path = programs::user_path();
    let java = checked_java(java_executable(programs::user_variable("JAVA_HOME").as_deref(), &path))?;
    let data = data_folder(&root_folder(app)?, project);
    end_previous(&data);
    let modules = modules(project);
    let copy = data.join("mirror");
    let configuration = data.join(format!("config-{}", language_packages::JAVA.version()));
    mirror(project, &copy, &modules).map_err(prepare_failed)?;
    let shipped = package.join(configuration_folder(std::env::consts::OS, std::env::consts::ARCH));
    copy_files(&shipped, &configuration).map_err(prepare_failed)?;
    fs::write(data.join("project"), project.as_os_str().as_encoded_bytes()).map_err(prepare_failed)?;
    let workspace = data.join("workspace");
    let _ = fs::remove_file(workspace.join(".metadata").join(".log"));

    let option = |name: &str, value: &Path| {
        let mut option = std::ffi::OsString::from(name);
        option.push(value);
        option
    };
    let mut command = environment::command(java);
    command.args([
        "-Declipse.application=org.eclipse.jdt.ls.core.id1",
        "-Dosgi.bundles.defaultStartLevel=4",
        "-Declipse.product=org.eclipse.jdt.ls.core.product",
        "-Djava.import.generatesMetadataFilesAtProjectRoot=false",
        "-Dsun.zip.disableMemoryMapping=true",
        "-XX:+UseParallelGC",
        "-XX:GCTimeRatio=4",
        "-XX:AdaptiveSizePolicyWeight=90",
        "-Xms100m",
        HEAP,
        DAEMON_IDLE,
    ]);
    if let Some(home) = std::env::var_os("HOME") {
        command.arg(option("-Duser.home=", Path::new(&home)));
    }
    command
        .arg(option("-Dorg.gradle.daemon.registry.base=", &data.join("daemons")))
        .arg(option("-javaagent:", &package.join("lombok.jar")))
        .args(["--add-modules=ALL-SYSTEM", "--add-opens", "java.base/java.util=ALL-UNNAMED"])
        .args(["--add-opens", "java.base/java.lang=ALL-UNNAMED", "-jar"])
        .arg(launcher)
        .arg("-configuration")
        .arg(configuration)
        .arg("-data")
        .arg(workspace)
        .current_dir(&copy)
        .env("PATH", path)
        .env(MARKER, marker(&data));
    Ok(JavaLaunch {
        command,
        mirror: copy,
        modules,
    })
}

fn marker(data: &Path) -> String {
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |time| time.as_nanos());
    format!("{nonce}:{}", data.display())
}

pub(crate) fn marker_of(command: &Command) -> Option<String> {
    command
        .get_envs()
        .find(|(name, _)| *name == OsStr::new(MARKER))
        .and_then(|(_, value)| value?.to_str().map(str::to_owned))
}

#[cfg(unix)]
fn has_mark<'a>(
    environment: impl IntoIterator<Item = &'a [u8]>,
    matches: impl Fn(&str) -> bool,
) -> bool {
    environment
        .into_iter()
        .filter_map(|variable| std::str::from_utf8(variable).ok())
        .filter_map(|variable| variable.strip_prefix(MARKER)?.strip_prefix('='))
        .any(matches)
}

#[cfg(target_os = "linux")]
fn marked(matches: impl Fn(&str) -> bool) -> Vec<i32> {
    fs::read_dir("/proc")
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|entry| {
            let pid: i32 = entry.file_name().to_str()?.parse().ok()?;
            let environment = fs::read(entry.path().join("environ")).ok()?;
            has_mark(environment.split(|&byte| byte == 0), &matches).then_some(pid)
        })
        .collect()
}

#[cfg(target_os = "macos")]
fn marked(matches: impl Fn(&str) -> bool) -> Vec<i32> {
    use crate::macos::processes;

    processes::running()
        .into_iter()
        .filter_map(|process| {
            let strings = processes::strings(process.id)?;
            let environment = strings.environment.iter().map(Vec::as_slice);
            has_mark(environment, &matches)
                .then(|| i32::try_from(process.id).ok())
                .flatten()
        })
        .collect()
}

#[cfg(not(any(target_os = "linux", target_os = "macos")))]
fn marked(_matches: impl Fn(&str) -> bool) -> Vec<i32> {
    Vec::new()
}

fn kill(pids: &[i32]) {
    #[cfg(unix)]
    {
        unsafe extern "C" {
            fn kill(pid: i32, signal: i32) -> i32;
        }
        const SIGKILL: i32 = 9;
        for &pid in pids {
            unsafe { kill(pid, SIGKILL) };
        }
    }
    #[cfg(not(unix))]
    let _ = pids;
}

#[cfg(windows)]
pub(crate) fn watch(marker: &str, server: &type_errors::Group) {
    if let Some(job) = server.job() {
        java_processes::remember(marker, job);
    }
}

pub(crate) fn kill_marked(marker: &str) {
    kill(&marked(|value| value == marker));
    #[cfg(windows)]
    java_processes::end(|value| value == marker);
}

fn end_previous(data: &Path) {
    let suffix = format!(":{}", data.display());
    #[cfg(windows)]
    java_processes::wait_or_end(|value| value.ends_with(&suffix), PREVIOUS_GRACE);
    let deadline = Instant::now() + PREVIOUS_GRACE;
    loop {
        let running = marked(|value| value.ends_with(&suffix));
        if running.is_empty() {
            return;
        }
        if Instant::now() >= deadline {
            kill(&running);
            return;
        }
        thread::sleep(WAIT_STEP);
    }
}

fn prepare_failed(error: io::Error) -> Failure {
    Failure::PrepareFailed {
        cause: Box::new(error.into()),
    }
}

fn load_problem(data: &Path) -> Option<Failure> {
    let log = fs::read(data.join("workspace").join(".metadata").join(".log")).ok()?;
    let log = String::from_utf8_lossy(&log);
    NETWORK_FAILURES
        .iter()
        .any(|failure| log.contains(failure))
        .then_some(Failure::JavaDependenciesOffline)
}

fn delete_data(data: &Path) -> Result<(), Failure> {
    #[cfg(windows)]
    let deleted = busy::retry(|| fs::remove_dir_all(data));
    #[cfg(not(windows))]
    let deleted = fs::remove_dir_all(data);
    match deleted {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(Failure::JavaDataKept {
            cause: Box::new(error.into()),
        }),
        _ => Ok(()),
    }
}

pub(crate) fn remove_all(app: &AppHandle) {
    if let Ok(root) = root_folder(app) {
        let _ = fs::remove_dir_all(root);
    }
}

#[tauri::command]
pub async fn sync_java_mirror(app: AppHandle, project: PathBuf) -> Result<Vec<Module>, Failure> {
    let data = data_folder(&root_folder(&app)?, &project);
    type_errors::in_background(move || {
        let modules = modules(&project);
        mirror(&project, &data.join("mirror"), &modules).map_err(prepare_failed)?;
        Ok(modules)
    })
    .await
}

#[tauri::command(async)]
pub fn java_load_problem(app: AppHandle, project: PathBuf) -> Result<Option<Failure>, Failure> {
    Ok(load_problem(&data_folder(&root_folder(&app)?, &project)))
}

#[tauri::command]
pub async fn remove_java_data(app: AppHandle, project: PathBuf) -> Result<(), Failure> {
    let data = data_folder(&root_folder(&app)?, &project);
    type_errors::in_background(move || {
        end_previous(&data);
        delete_data(&data)
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn write(dir: &Path, name: &str) {
        let path = dir.join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, name).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn gives_one_folder_of_data_to_a_project_written_with_other_capitals() {
        let folder = |project: &str| data_folder(Path::new("root"), Path::new(project));

        assert_eq!(folder(r"C:\Ana García\x"), folder("c:/ana GARCÍA/X"));
        assert_ne!(folder(r"C:\x"), folder(r"C:\y"));
    }

    #[test]
    fn finds_the_modules_that_git_does_not_ignore() {
        let dir = TemporaryDir::new();
        assert!(modules(&dir.0).is_empty());
        write(&dir.0, "pom.xml");
        write(&dir.0, "services/api/build.gradle.kts");
        write(&dir.0, "web/node_modules/x/pom.xml");
        write(&dir.0, "old/pom.xml");
        write(&dir.0, ".git/HEAD");
        fs::write(dir.0.join(".gitignore"), "old/\n").unwrap();

        let found: Vec<_> = modules(&dir.0)
            .into_iter()
            .map(|module| module.build_file)
            .collect();

        assert_eq!(found, [dir.0.join("pom.xml"), dir.0.join("services/api/build.gradle.kts")]);
    }

    #[cfg(unix)]
    #[test]
    fn links_everything_but_the_build_outputs_and_keeps_what_is_built_apart() {
        let dir = TemporaryDir::new();
        let project = dir.0.join("app");
        let copy = dir.0.join("copy");
        for file in [
            "settings.gradle",
            "src/A.java",
            "bin/old.class",
            "api/build.gradle",
            "api/src/B.java",
            "api/target/old.class",
        ] {
            write(&project, file);
        }
        mirror(&project, &copy, &modules(&project)).unwrap();

        assert!(copy.join("src").is_symlink());
        assert!(!copy.join("api").is_symlink());
        assert!(copy.join("api/src").is_symlink());
        assert!(!copy.join("bin").exists());
        assert!(!copy.join("api/target").exists());
        write(&copy, "api/target/B.class");
        assert!(!project.join("api/target/B.class").exists());

        write(&project, "nuevo.txt");
        fs::remove_file(project.join("settings.gradle")).unwrap();
        mirror(&project, &copy, &modules(&project)).unwrap();

        assert!(copy.join("nuevo.txt").is_symlink());
        assert!(fs::symlink_metadata(copy.join("settings.gradle")).is_err());
        assert!(copy.join("api/target/B.class").is_file());
    }

    #[cfg(unix)]
    #[test]
    fn replaces_the_link_of_a_folder_that_becomes_a_module() {
        let dir = TemporaryDir::new();
        let project = dir.0.join("app");
        let copy = dir.0.join("copy");
        write(&project, "api/src/B.java");
        mirror(&project, &copy, &modules(&project)).unwrap();

        write(&project, "api/pom.xml");
        mirror(&project, &copy, &modules(&project)).unwrap();
        write(&copy, "api/target/B.class");

        assert!(!project.join("api/target").exists());
    }

    #[cfg(windows)]
    mod without_permissions {
        use std::fs::OpenOptions;
        use std::time::Duration;

        use super::super::*;
        use super::write;
        use crate::system::temporary_dir::TemporaryDir;
        use crate::windows::files::links::junction;

        const PROJECT: [&str; 7] = [
            ".git",
            "pom.xml",
            "settings.gradle",
            "src/main/A.java",
            "api/build.gradle",
            "api/src/B.java",
            "api/target/old.class",
        ];

        fn assert_untouched(dir: &Path) {
            for file in PROJECT {
                let path = dir.join("app").join(file);
                assert_eq!(fs::read_to_string(path).unwrap(), file, "{file}");
            }
            assert_eq!(fs::read_to_string(dir.join("fuera/C.java")).unwrap(), "C.java");
        }

        fn project(dir: &Path) -> (PathBuf, PathBuf) {
            let project = dir.join("app");
            for file in PROJECT {
                write(&project, file);
            }
            write(&dir.join("fuera"), "C.java");
            junction(&dir.join("fuera"), &project.join("compartido")).unwrap();
            let data = dir.join("datos");
            let copy = data.join("mirror");
            mirror(&project, &copy, &modules(&project)).unwrap();
            write(&copy, "api/target/B.class");
            write(&copy, "target/classes/A.class");
            (project, data)
        }

        #[test]
        fn deleting_the_copy_never_deletes_anything_of_the_project() {
            let dir = TemporaryDir::new();
            let (_, data) = project(&dir.0);
            let copy = data.join("mirror");
            assert!(copy.join("src").symlink_metadata().unwrap().is_symlink());
            assert!(copy.join("compartido").symlink_metadata().unwrap().is_symlink());
            assert!(!copy.join("pom.xml").symlink_metadata().unwrap().is_symlink());
            assert_eq!(fs::read_to_string(copy.join("src/main/A.java")).unwrap(), "src/main/A.java");

            delete_data(&data).unwrap();

            assert!(!data.exists());
            assert_untouched(&dir.0);
            assert_eq!(delete_data(&data), Ok(()));
        }

        #[test]
        fn keeps_the_copy_up_to_date_and_removes_what_is_left_over_without_following_it() {
            let dir = TemporaryDir::new();
            let (project, data) = project(&dir.0);
            let copy = data.join("mirror");

            fs::write(project.join("pom.xml"), "<project/>").unwrap();
            fs::write(project.join("nuevo.gradle"), "a").unwrap();
            mirror(&project, &copy, &modules(&project)).unwrap();
            assert_eq!(fs::read_to_string(copy.join("pom.xml")).unwrap(), "<project/>");

            let later = SystemTime::now() + Duration::from_secs(60);
            fs::write(project.join("nuevo.gradle"), "b").unwrap();
            let file = OpenOptions::new().write(true).open(project.join("nuevo.gradle")).unwrap();
            file.set_modified(later).unwrap();
            drop(file);
            mirror(&project, &copy, &modules(&project)).unwrap();
            assert_eq!(fs::read_to_string(copy.join("nuevo.gradle")).unwrap(), "b");

            fs::remove_file(project.join("nuevo.gradle")).unwrap();
            fs::remove_dir(project.join("compartido")).unwrap();
            mirror(&project, &copy, &modules(&project)).unwrap();
            assert!(copy.join("nuevo.gradle").symlink_metadata().is_err());
            assert!(copy.join("compartido").symlink_metadata().is_err());
            assert!(copy.join("api/target/B.class").is_file());
            assert!(copy.join("target/classes/A.class").is_file());

            fs::remove_file(project.join("api/build.gradle")).unwrap();
            mirror(&project, &copy, &modules(&project)).unwrap();
            assert!(copy.join("api").symlink_metadata().unwrap().is_symlink());
            assert_eq!(fs::read_to_string(project.join("api/src/B.java")).unwrap(), "api/src/B.java");

            write(&project, "api/build.gradle");
            mirror(&project, &copy, &modules(&project)).unwrap();
            assert!(!copy.join("api").symlink_metadata().unwrap().is_symlink());
            delete_data(&data).unwrap();

            write(&project, "settings.gradle");
            write(&dir.0.join("fuera"), "C.java");
            write(&project, "pom.xml");
            assert_untouched(&dir.0);
        }

        #[test]
        #[allow(clippy::permissions_set_readonly_false)]
        fn copies_the_git_file_of_a_worktree_even_when_it_is_read_only() {
            let dir = TemporaryDir::new();
            let project = dir.0.join("app");
            let copy = dir.0.join("copy");
            write(&project, ".git");
            let mut permissions = fs::metadata(project.join(".git")).unwrap().permissions();
            permissions.set_readonly(true);
            fs::set_permissions(project.join(".git"), permissions.clone()).unwrap();
            mirror(&project, &copy, &[]).unwrap();

            permissions.set_readonly(false);
            fs::set_permissions(project.join(".git"), permissions).unwrap();
            fs::write(project.join(".git"), "gitdir: otro").unwrap();
            mirror(&project, &copy, &[]).unwrap();

            assert_eq!(fs::read_to_string(copy.join(".git")).unwrap(), "gitdir: otro");
        }

        #[test]
        fn ends_the_previous_server_and_its_children_before_going_on() {
            let dir = TemporaryDir::new();
            let mark = marker(&dir.0);
            let mut command = Command::new("cmd");
            command.args(["/c", "ping -n 60 127.0.0.1 >nul"]);
            type_errors::in_own_group(&mut command);
            let server = type_errors::Group::spawn(&mut command).unwrap();
            watch(&mark, &server);
            let job = server.job().unwrap();

            java_processes::wait_or_end(|value| value == mark, Duration::from_millis(200));

            assert!(job.is_empty());
            type_errors::kill_tree(server);
        }
    }

    #[test]
    fn reads_the_version_of_java_and_asks_for_25() {
        assert_eq!(java_version("openjdk version \"25.0.5.1\" 2026"), Some(25));
        assert_eq!(java_version("java version \"1.8.0_401\""), Some(8));
        assert_eq!(java_version("openjdk version \"26\""), Some(26));
        assert_eq!(java_version("nada"), None);
        assert_eq!(checked_java(None), Err(NO_JAVA));

        #[cfg(windows)]
        {
            let dir = TemporaryDir::new();
            write(&dir.0, "bin/java.cmd");
            let java = dir.0.join("bin").join("java.cmd");
            fs::write(&java, "@echo openjdk version \"17.0.2\" 1>&2\r\n").unwrap();
            let found = java_executable(None, dir.0.join("bin").to_str().unwrap());

            assert_eq!(found, Some(java));
            assert_eq!(
                checked_java(found),
                Err(Failure::JavaTooOld {
                    version: 17,
                    minimum: MINIMUM_JAVA
                })
            );
        }

        #[cfg(unix)]
        {
            let dir = TemporaryDir::new();
            write(&dir.0, "bin/java");
            let script = "#!/bin/sh\necho 'openjdk version \"17.0.2\"' >&2\n";
            let java = dir.0.join("bin/java");
            fs::write(&java, script).unwrap();
            fs::set_permissions(&java, std::os::unix::fs::PermissionsExt::from_mode(0o755)).unwrap();
            let found = java_executable(dir.0.to_str(), "");

            assert_eq!(found, Some(java));
            assert_eq!(
                checked_java(found),
                Err(Failure::JavaTooOld {
                    version: 17,
                    minimum: MINIMUM_JAVA
                })
            );
        }
    }

    const CHILD: &str = "NITU_TEST_MARKED_CHILD";

    // El hijo es esta misma batería de tests: de los programas del sistema, como
    // `sleep`, macOS no da las variables de entorno.
    #[cfg(any(target_os = "linux", target_os = "macos"))]
    fn marked_child(mark: &str) -> Command {
        let mut command = Command::new(std::env::current_exe().unwrap());
        command
            .args(["--exact", "language::java_server::tests::waits_when_it_is_the_marked_child"])
            .env(CHILD, "yes")
            .env(MARKER, mark)
            .stdout(std::process::Stdio::null());
        type_errors::in_own_group(&mut command);
        command
    }

    #[test]
    fn waits_when_it_is_the_marked_child() {
        if std::env::var_os(CHILD).is_some() {
            thread::sleep(Duration::from_secs(30));
        }
    }

    #[cfg(any(target_os = "linux", target_os = "macos"))]
    #[test]
    fn kills_what_inherited_the_mark_even_outside_the_group() {
        let dir = TemporaryDir::new();
        let mark = marker(&dir.0.join("one"));
        let mut command = marked_child(&mark);
        assert_eq!(marker_of(&command), Some(mark.clone()));
        let mut child = command.spawn().unwrap();
        let mut other = marked_child(&marker(&dir.0.join("other"))).spawn().unwrap();

        kill_marked(&mark);

        assert!(!child.wait().unwrap().success());
        assert!(other.try_wait().unwrap().is_none());
        other.kill().unwrap();
        other.wait().unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn takes_as_marked_only_what_carries_that_variable() {
        let mark = |variable: &'static str| {
            has_mark([&b"HOME=/x"[..], variable.as_bytes()], |value| value.ends_with(":/data"))
        };

        assert!(mark("NITU_JDTLS=1:/data"));
        assert!(!mark("NITU_JDTLS=1:/other"));
        assert!(!mark("NITU_JDTLS_OLD=1:/data"));
        assert!(!mark("OTHER=NITU_JDTLS=1:/data"));
    }

    #[test]
    fn takes_the_configuration_of_each_system() {
        for (system, architecture, folder) in [
            ("linux", "x86_64", "config_linux"),
            ("windows", "x86_64", "config_win"),
            ("macos", "x86_64", "config_mac"),
            ("macos", "aarch64", "config_mac_arm"),
        ] {
            assert_eq!(configuration_folder(system, architecture), folder);
        }
    }

    #[test]
    fn says_when_the_load_failed_for_lack_of_network() {
        let dir = TemporaryDir::new();
        assert_eq!(load_problem(&dir.0), None);
        let log = dir.0.join("workspace/.metadata/.log");
        fs::create_dir_all(log.parent().unwrap()).unwrap();
        fs::write(&log, "Caused by: java.net.UnknownHostException: repo").unwrap();

        assert_eq!(load_problem(&dir.0), Some(Failure::JavaDependenciesOffline));
        assert_ne!(data_folder(&dir.0, Path::new("/a")), data_folder(&dir.0, Path::new("/b")));
        assert_eq!(data_folder(&dir.0, Path::new("/a")), data_folder(&dir.0, Path::new("/a/.")));
    }
}
