use std::collections::HashMap;
use std::fs;
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use std::process::{ExitStatus, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, State};

use crate::storage::data_file;
use crate::system::environment;
use crate::system::failure::Failure;
use crate::language::java_server;
use crate::language::language_server::LanguageServers;
use crate::system::programs;
use crate::language::type_errors::{self, lock};
#[cfg(windows)]
use crate::windows::terminals::busy;
#[cfg(windows)]
use crate::windows::system::checksum;

const FOLDER: &str = "packages";
const VERSION_FILE: &str = "nitu-version";
const NOTICE_FILE: &str = "LICENCIAS.txt";
const STAGING: &str = ".staging-";
const DISCARDED: &str = ".discarded-";
const WAIT_STEP: Duration = Duration::from_millis(25);
const NETWORK_CODES: [&str; 8] = [
    "ENOTFOUND",
    "EAI_AGAIN",
    "ECONNREFUSED",
    "ECONNRESET",
    "ETIMEDOUT",
    "ENETUNREACH",
    "EHOSTUNREACH",
    "ERR_SOCKET_TIMEOUT",
];
const NETWORK_EXITS: [i32; 7] = [5, 6, 7, 28, 35, 52, 56];

#[cfg(not(windows))]
mod checksum {
    pub const PROGRAM: &str = order(cfg!(target_os = "macos")).0;

    pub const fn order(macos: bool) -> (&'static str, &'static [&'static str]) {
        if macos {
            ("shasum", &["-a", "256"])
        } else {
            ("sha256sum", &[])
        }
    }

    pub fn arguments(file: &str) -> Vec<&str> {
        let mut arguments = order(cfg!(target_os = "macos")).1.to_vec();
        arguments.push(file);
        arguments
    }

    pub fn read(output: &str) -> Option<String> {
        output.split_whitespace().next().map(str::to_owned)
    }
}

#[cfg(not(windows))]
mod busy {
    use std::io;

    pub fn is_busy(_error: &io::Error) -> bool {
        false
    }

    pub fn retry<T>(mut action: impl FnMut() -> io::Result<T>) -> io::Result<T> {
        action()
    }
}

#[derive(Debug)]
pub(crate) enum Source {
    Npm {
        manifest: &'static str,
        lock: &'static str,
    },
    Archive {
        archive: Download,
        files: &'static [Download],
        notice: &'static str,
    },
}

#[derive(Debug)]
pub(crate) struct Download {
    name: &'static str,
    url: &'static str,
    sha256: &'static str,
}

#[derive(Debug)]
pub(crate) struct Package {
    id: &'static str,
    version: &'static str,
    source: Source,
}

pub(crate) const TYPESCRIPT: Package = Package {
    id: "typescript",
    version: "6.1.0",
    source: Source::Npm {
        manifest: include_str!("../../packages/typescript/package.json"),
        lock: include_str!("../../packages/typescript/package-lock.json"),
    },
};

pub(crate) const ANGULAR: Package = Package {
    id: "angular",
    version: "22.3.4",
    source: Source::Npm {
        manifest: include_str!("../../packages/angular/package.json"),
        lock: include_str!("../../packages/angular/package-lock.json"),
    },
};

pub(crate) const HTML: Package = Package {
    id: "html",
    version: "22.3.4",
    source: Source::Npm {
        manifest: include_str!("../../packages/html/package.json"),
        lock: include_str!("../../packages/html/package-lock.json"),
    },
};

pub(crate) const CSS: Package = Package {
    id: "css",
    version: "3.2.1",
    source: Source::Npm {
        manifest: include_str!("../../packages/css/package.json"),
        lock: include_str!("../../packages/css/package-lock.json"),
    },
};

pub(crate) const SCSS: Package = Package {
    id: "scss",
    version: "1.109.0",
    source: Source::Npm {
        manifest: include_str!("../../packages/scss/package.json"),
        lock: include_str!("../../packages/scss/package-lock.json"),
    },
};

pub(crate) const JAVA: Package = Package {
    id: "java",
    version: "1.64.0",
    source: Source::Archive {
        archive: Download {
            name: "download.tar.gz",
            url: "https://download.eclipse.org/jdtls/milestones/1.64.0/jdt-language-server-1.64.0-202612071418.tar.gz",
            sha256: "3621cbc4649c676873676bfde8bcf07bf3ed08da19e04bd98ab8aff5debdf6fd",
        },
        files: &[Download {
            name: "lombok.jar",
            url: "https://repo.maven.apache.org/maven2/org/projectlombok/lombok/1.18.48/lombok-1.18.48.jar",
            sha256: "85477a4655ebb2c074a9099cfb749be454449fee564d4282610df1b85f7c508b",
        }],
        notice: "Eclipse JDT Language Server 1.64.0: Eclipse Public License 2.0\nhttps://github.com/eclipse-jdtls/eclipse.jdt.ls\n\nProject Lombok 1.18.48: MIT License\nhttps://projectlombok.org/LICENSE\n",
    },
};

const LANGUAGES: [(&str, &Package); 8] = [
    ("typescript", &TYPESCRIPT),
    ("javascript", &TYPESCRIPT),
    ("html", &HTML),
    ("css", &CSS),
    ("scss", &SCSS),
    ("angular", &ANGULAR),
    ("java", &JAVA),
    ("spring-boot", &JAVA),
];

#[derive(Debug, PartialEq, Serialize)]
pub struct PackageState {
    language: &'static str,
    package: &'static str,
    installed: Option<String>,
    version: &'static str,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum InstallResult {
    Installed,
    Cancelled,
}

enum Stop {
    Cancelled,
    Failed(Failure),
}

impl From<Failure> for Stop {
    fn from(failure: Failure) -> Self {
        Self::Failed(failure)
    }
}

impl From<io::Error> for Stop {
    fn from(error: io::Error) -> Self {
        Self::Failed(Failure::InstallFailed {
            cause: Box::new(error.into()),
        })
    }
}

#[derive(Default)]
struct Job {
    cancelled: bool,
    child: Option<type_errors::Group>,
    staging: PathBuf,
}

#[derive(Default)]
struct Jobs {
    closed: bool,
    running: HashMap<&'static str, Job>,
}

#[derive(Clone, Default)]
pub struct Installs(Arc<Mutex<Jobs>>);

impl Installs {
    fn install(
        &self,
        root: &Path,
        package: &Package,
        path: &str,
        close: &dyn Fn(),
    ) -> Result<InstallResult, Failure> {
        let staging = root.join(format!("{STAGING}{}-{}", package.id, std::process::id()));
        {
            let mut jobs = lock(&self.0);
            if jobs.closed {
                return Ok(InstallResult::Cancelled);
            }
            if jobs.running.contains_key(package.id) {
                return Err(Failure::AlreadyInstalling);
            }
            let job = Job {
                staging: staging.clone(),
                ..Job::default()
            };
            jobs.running.insert(package.id, job);
        }
        let result = self
            .prepare(package, &staging, path)
            .and_then(|()| self.place(root, package, &staging, close));
        let _ = fs::remove_dir_all(&staging);
        lock(&self.0).running.remove(package.id);
        match result {
            Ok(()) => Ok(InstallResult::Installed),
            Err(Stop::Cancelled) => Ok(InstallResult::Cancelled),
            Err(Stop::Failed(failure)) => Err(failure),
        }
    }

    fn prepare(&self, package: &Package, staging: &Path, path: &str) -> Result<(), Stop> {
        let _ = fs::remove_dir_all(staging);
        fs::create_dir_all(staging)?;
        match package.source {
            Source::Npm {
                manifest,
                lock: locked,
            } => {
                fs::write(staging.join("package.json"), manifest)?;
                fs::write(staging.join("package-lock.json"), locked)?;
                let args = [
                    "ci",
                    "--ignore-scripts",
                    "--global=false",
                    "--no-audit",
                    "--no-fund",
                    "--fetch-retries=1",
                    "--fetch-retry-mintimeout=1000",
                    "--fetch-retry-maxtimeout=5000",
                    "--fetch-timeout=60000",
                ];
                let (status, output) = self.run(package, "npm", &args, staging, path)?;
                if !status.success() {
                    return Err(npm_reason(&output).into());
                }
            }
            Source::Archive {
                ref archive,
                files,
                notice,
            } => {
                self.download(package, archive, staging, path)?;
                let args = ["-xzf", archive.name];
                let (status, output) = self.run(package, "tar", &args, staging, path)?;
                if !status.success() {
                    return Err(failed("tar", &output).into());
                }
                fs::remove_file(staging.join(archive.name))?;
                for file in files {
                    self.download(package, file, staging, path)?;
                }
                fs::write(staging.join(NOTICE_FILE), notice)?;
            }
        }
        fs::write(staging.join(VERSION_FILE), package.version)?;
        Ok(())
    }

    fn download(
        &self,
        package: &Package,
        file: &Download,
        staging: &Path,
        path: &str,
    ) -> Result<(), Stop> {
        let args = [
            "--proto", "=https", "--tlsv1.2", "-fsSL", "-o", file.name, file.url,
        ];
        let (status, output) = self.run(package, "curl", &args, staging, path)?;
        if !status.success() {
            let offline = status.code().is_some_and(|code| NETWORK_EXITS.contains(&code));
            return Err(if offline {
                Failure::DownloadOffline
            } else {
                failed("curl", &output)
            }
            .into());
        }
        let args = checksum::arguments(file.name);
        let (status, output) = self.run(package, checksum::PROGRAM, &args, staging, path)?;
        if !status.success() {
            return Err(failed(checksum::PROGRAM, &output).into());
        }
        if checksum::read(&output).as_deref() != Some(file.sha256) {
            return Err(Failure::DownloadMismatch.into());
        }
        Ok(())
    }

    fn run(
        &self,
        package: &Package,
        program: &str,
        args: &[&str],
        folder: &Path,
        path: &str,
    ) -> Result<(ExitStatus, String), Stop> {
        let found = programs::find(program, path).ok_or_else(|| Failure::ProgramNotFound {
            program: program.to_owned(),
        })?;
        let args = args.iter().map(|&arg| arg.to_owned()).collect();
        let line = programs::command_line(&found, args)?;
        let mut command = environment::command(line.program);
        command
            .args(line.args)
            .envs(line.env)
            .current_dir(folder)
            .env("PATH", path)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        type_errors::in_own_group(&mut command);
        let (output, errors) = {
            let mut jobs = lock(&self.0);
            let job = running(&mut jobs, package)?;
            let mut child = type_errors::Group::spawn(&mut command)?;
            let pipes = (child.stdout.take(), child.stderr.take());
            job.child = Some(child);
            pipes
        };
        let output = read_in_background(output);
        let errors = read_in_background(errors);
        let status = loop {
            {
                let mut jobs = lock(&self.0);
                let job = running(&mut jobs, package)?;
                let Some(child) = job.child.as_mut() else {
                    return Err(Stop::Cancelled);
                };
                if let Some(status) = child.try_wait()? {
                    job.child = None;
                    break status;
                }
            }
            thread::sleep(WAIT_STEP);
        };
        let mut text = output.join().unwrap_or_default();
        text.push_str(&errors.join().unwrap_or_default());
        Ok((status, text))
    }

    fn place(
        &self,
        root: &Path,
        package: &Package,
        staging: &Path,
        close: &dyn Fn(),
    ) -> Result<(), Stop> {
        let target = root.join(package.id);
        running(&mut lock(&self.0), package)?;
        if target.exists() {
            close();
        }
        let mut jobs = lock(&self.0);
        running(&mut jobs, package)?;
        let install_failed = |error| Failure::InstallFailed {
            cause: Box::new(reason(error)),
        };
        let discarded = discard(root, package).map_err(install_failed)?;
        if let Err(error) = busy::retry(|| fs::rename(staging, &target)) {
            if let Some(old) = &discarded {
                let _ = busy::retry(|| fs::rename(old, &target));
            }
            return Err(install_failed(error).into());
        }
        if let Some(old) = discarded {
            let _ = fs::remove_dir_all(old);
        }
        Ok(())
    }

    fn cancel(&self, package: &Package) {
        if let Some(job) = lock(&self.0).running.get_mut(package.id) {
            stop(job);
        }
    }

    pub fn cancel_all(&self) {
        lock(&self.0).running.values_mut().for_each(stop);
    }

    pub fn close(&self) {
        let mut jobs = lock(&self.0);
        jobs.closed = true;
        for job in jobs.running.values_mut() {
            stop(job);
            let _ = fs::remove_dir_all(&job.staging);
        }
    }
}

fn stop(job: &mut Job) {
    job.cancelled = true;
    if let Some(child) = job.child.take() {
        type_errors::kill_tree(child);
    }
}

fn running<'a>(jobs: &'a mut Jobs, package: &Package) -> Result<&'a mut Job, Stop> {
    if jobs.closed {
        return Err(Stop::Cancelled);
    }
    jobs.running
        .get_mut(package.id)
        .filter(|job| !job.cancelled)
        .ok_or(Stop::Cancelled)
}

fn discard(root: &Path, package: &Package) -> io::Result<Option<PathBuf>> {
    let target = root.join(package.id);
    if !target.exists() {
        return Ok(None);
    }
    let discarded = root.join(format!("{DISCARDED}{}-{}", package.id, std::process::id()));
    let _ = fs::remove_dir_all(&discarded);
    busy::retry(|| fs::rename(&target, &discarded))?;
    Ok(Some(discarded))
}

fn reason(error: io::Error) -> Failure {
    if busy::is_busy(&error) {
        Failure::PackageInUse
    } else {
        error.into()
    }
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

fn failed(program: &str, output: &str) -> Failure {
    let reason = output
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .map_or(Failure::NoReason, Failure::system);
    Failure::ProgramFailed {
        program: program.to_owned(),
        cause: Box::new(reason),
    }
}

fn npm_reason(output: &str) -> Failure {
    if output.contains("EINTEGRITY") {
        return Failure::DownloadMismatch;
    }
    if NETWORK_CODES.iter().any(|code| output.contains(code)) {
        return Failure::DownloadOffline;
    }
    if output.contains("ENOSPC") {
        return Failure::InstallDiskFull;
    }
    failed("npm", output)
}

impl Package {
    pub(crate) fn version(&self) -> &'static str {
        self.version
    }
}

pub(crate) fn package_folder(data_dir: &Path, package: &Package) -> PathBuf {
    data_dir.join(FOLDER).join(package.id)
}

fn installed_version(data_dir: &Path, package: &Package) -> Option<String> {
    fs::read_to_string(package_folder(data_dir, package).join(VERSION_FILE))
        .ok()
        .map(|version| version.trim().to_owned())
}

fn states(data_dir: &Path) -> Vec<PackageState> {
    LANGUAGES
        .iter()
        .map(|&(language, package)| PackageState {
            language,
            package: package.id,
            installed: installed_version(data_dir, package),
            version: package.version,
        })
        .collect()
}

fn package_of(language: &str) -> Result<&'static Package, Failure> {
    LANGUAGES
        .iter()
        .find(|(id, _)| *id == language)
        .map(|&(_, package)| package)
        .ok_or(Failure::LanguageNotInstallable)
}

fn chosen_languages(data_dir: &Path) -> Option<Vec<String>> {
    let data = fs::read(data_dir.join("data.json")).ok()?;
    let data: Value = serde_json::from_slice(&data).ok()?;
    Some(
        data["languages"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|language| language.as_str().map(str::to_owned))
            .collect(),
    )
}

pub(crate) fn is_ready(data_dir: &Path, language: &str) -> bool {
    let chosen = chosen_languages(data_dir).unwrap_or_default();
    chosen.iter().any(|other| other == language)
        && package_of(language).is_ok_and(|used| installed_version(data_dir, used).is_some())
}

fn remove(data_dir: &Path, language: &str, close: &dyn Fn()) -> Result<(), Failure> {
    let package = package_of(language)?;
    let chosen = chosen_languages(data_dir).ok_or(Failure::DataUnreadable)?;
    let shared = chosen
        .iter()
        .filter(|other| *other != language)
        .any(|other| package_of(other).is_ok_and(|used| used.id == package.id));
    if shared {
        return Ok(());
    }
    let root = data_dir.join(FOLDER);
    if root.join(package.id).exists() {
        close();
    }
    discard(&root, package)
        .and_then(|discarded| {
            discarded.map_or(Ok(()), |old| busy::retry(|| fs::remove_dir_all(&old)))
        })
        .map_err(|error| Failure::UninstallFailed {
            cause: Box::new(reason(error)),
        })
}

pub fn remove_leftovers(data_dir: &Path) {
    let Ok(entries) = fs::read_dir(data_dir.join(FOLDER)) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        if name.starts_with(STAGING) || name.starts_with(DISCARDED) {
            let _ = fs::remove_dir_all(entry.path());
        }
    }
}

#[tauri::command(async)]
pub fn language_packages(app: AppHandle) -> Result<Vec<PackageState>, Failure> {
    Ok(states(&data_file::data_dir(&app)?))
}

#[tauri::command]
pub async fn install_language(
    app: AppHandle,
    installs: State<'_, Installs>,
    servers: State<'_, LanguageServers>,
    language: String,
) -> Result<InstallResult, Failure> {
    let package = package_of(&language)?;
    let root = data_file::data_dir(&app)?.join(FOLDER);
    let installs = installs.inner().clone();
    let servers = servers.inner().clone();
    type_errors::in_background(move || {
        let close = || servers.stop_using(package.id);
        installs.install(&root, package, &programs::user_path(), &close)
    })
    .await
}

#[tauri::command(async)]
pub fn cancel_language_install(
    installs: State<'_, Installs>,
    language: String,
) -> Result<(), Failure> {
    installs.cancel(package_of(&language)?);
    Ok(())
}

#[tauri::command(async)]
pub fn remove_language(
    app: AppHandle,
    servers: State<'_, LanguageServers>,
    language: String,
) -> Result<(), Failure> {
    let data = data_file::data_dir(&app)?;
    let used = package_of(&language)?.id;
    remove(&data, &language, &|| servers.stop_using(used))?;
    if installed_version(&data, &JAVA).is_none() {
        java_server::remove_all(&app);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn carries_the_version_of_its_lock() {
        for (package, name) in [
            (&TYPESCRIPT, "typescript-language-server"),
            (&ANGULAR, "@angular/language-server"),
            (&HTML, "@angular/compiler"),
            (&CSS, "css-tree"),
            (&SCSS, "sass"),
        ] {
            let Source::Npm { manifest, lock } = package.source else {
                panic!();
            };
            for text in [manifest, lock] {
                let read: Value = serde_json::from_str(text).unwrap();
                assert_eq!(read["version"], package.version);
            }
            let lock: Value = serde_json::from_str(lock).unwrap();
            let server = &lock["packages"][format!("node_modules/{name}")];
            assert_eq!(server["version"], package.version);
            assert!(server["integrity"].as_str().unwrap().starts_with("sha512-"));
        }
    }

    #[cfg(unix)]
    #[test]
    fn checks_the_sum_with_the_program_of_each_system() {
        assert_eq!(checksum::order(false), ("sha256sum", &[][..]));
        assert_eq!(checksum::order(true), ("shasum", &["-a", "256"][..]));
    }

    #[cfg(unix)]
    #[test]
    fn reads_the_sum_of_a_real_file() {
        const ABC: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
        let dir = crate::system::temporary_dir::TemporaryDir::new();
        fs::write(dir.0.join("un archivo.txt"), "abc").unwrap();

        let output = std::process::Command::new(checksum::PROGRAM)
            .args(checksum::arguments("un archivo.txt"))
            .current_dir(&dir.0)
            .output()
            .unwrap();

        assert_eq!(checksum::read(&String::from_utf8_lossy(&output.stdout)).as_deref(), Some(ABC));
    }

    mod with_programs {
        use std::time::Instant;

        use super::super::*;
        use crate::system::temporary_dir::TemporaryDir;

        const OLD: Package = Package {
            id: "typescript",
            version: "1.0.0",
            source: Source::Npm {
                manifest: "{}",
                lock: "{}",
            },
        };
        const ARCHIVE: Package = Package {
            id: "archive",
            version: "1.0.0",
            source: Source::Archive {
                archive: Download {
                    name: "download.tar.gz",
                    url: "https://example.invalid/a.tar.gz",
                    sha256: SUM,
                },
                files: &[Download {
                    name: "extra.jar",
                    url: "https://example.invalid/extra.jar",
                    sha256: SUM,
                }],
                notice: "licencia",
            },
        };
        #[cfg(unix)]
        mod fake {
            pub const SUM: &str = "abc";
            pub const NPM: &str = "mkdir node_modules; echo ok > node_modules/done; echo \"$@\" > args";
            pub const NPM_OFFLINE: &str = "mkdir node_modules; echo 'npm error code ENOTFOUND' >&2; exit 1";
            pub const CURL: &str = "while [ \"$1\" != -o ]; do shift; done; echo data > \"$2\"";
            pub const CURL_OFFLINE: &str = "exit 6";
            pub const CHECKSUM: &str = super::super::checksum::PROGRAM;
            pub const WRONG_SUM: &str = "echo 'xyz  download.tar.gz'";
            pub const RIGHT_SUM: &str = "echo 'abc  download.tar.gz'";
            pub const TAR: &str = "touch unpacked";

            pub fn fails(output: &str) -> String {
                format!("echo '{output}' >&2; exit 1")
            }
        }

        #[cfg(windows)]
        mod fake {
            pub const SUM: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
            pub const NPM: &str = "mkdir node_modules\r\necho ok> node_modules\\done\r\n>args echo %~1 %~2 %~3";
            pub const NPM_OFFLINE: &str = "mkdir node_modules\r\necho npm error code ENOTFOUND>&2\r\nexit 1";
            pub const CURL: &str = "echo data> \"%~6\"";
            pub const CURL_OFFLINE: &str = "exit 6";
            pub const CHECKSUM: &str = "certutil";
            pub const WRONG_SUM: &str = "echo 1111111111111111111111111111111111111111111111111111111111111111";
            pub const RIGHT_SUM: &str = "echo ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
            pub const TAR: &str = "type nul > unpacked";

            pub fn fails(output: &str) -> String {
                format!("echo {output}>&2\r\nexit 1")
            }
        }

        use fake::*;

        struct Machine {
            dir: TemporaryDir,
            installs: Installs,
        }

        impl Machine {
            fn new() -> Self {
                Self {
                    dir: TemporaryDir::new(),
                    installs: Installs::default(),
                }
            }

            fn bin(&self) -> PathBuf {
                let bin = self.dir.0.join("bin");
                fs::create_dir_all(&bin).unwrap();
                bin
            }

            #[cfg(unix)]
            fn program(&self, name: &str, script: &str) {
                use std::os::unix::fs::PermissionsExt;

                let file = self.bin().join(name);
                fs::write(&file, format!("#!/bin/sh\n{script}\n")).unwrap();
                fs::set_permissions(file, fs::Permissions::from_mode(0o755)).unwrap();
            }

            #[cfg(windows)]
            fn program(&self, name: &str, script: &str) {
                let file = self.bin().join(format!("{name}.cmd"));
                fs::write(file, format!("@echo off\r\n{script}\r\n")).unwrap();
            }

            #[cfg(unix)]
            fn path(&self) -> String {
                format!("{}:/usr/bin:/bin", self.bin().display())
            }

            #[cfg(windows)]
            fn path(&self) -> String {
                let system = PathBuf::from(std::env::var_os("SystemRoot").unwrap()).join("System32");
                let node = programs::find("node", &std::env::var("PATH").unwrap()).unwrap();
                let folders = [self.bin(), system, node.parent().unwrap().to_path_buf()];
                std::env::join_paths(folders).unwrap().into_string().unwrap()
            }

            fn root(&self) -> PathBuf {
                self.dir.0.join(FOLDER)
            }

            fn install(&self, package: &Package) -> Result<InstallResult, Failure> {
                self.installs.install(&self.root(), package, &self.path(), &|| {})
            }

            fn entries(&self) -> Vec<String> {
                let mut names: Vec<String> = fs::read_dir(self.root())
                    .into_iter()
                    .flatten()
                    .flatten()
                    .map(|entry| entry.file_name().to_string_lossy().into_owned())
                    .collect();
                names.sort();
                names
            }

            fn choose(&self, languages: &str) {
                let data = format!(r#"{{"languages":{languages}}}"#);
                fs::write(self.dir.0.join("data.json"), data).unwrap();
            }
        }

        #[test]
        fn installs_with_npm_without_running_scripts_and_writes_down_the_version() {
            let machine = Machine::new();
            machine.program("npm", NPM);
            assert_eq!(states(&machine.dir.0)[0].installed, None);

            assert_eq!(machine.install(&TYPESCRIPT), Ok(InstallResult::Installed));

            let folder = package_folder(&machine.dir.0, &TYPESCRIPT);
            assert!(folder.join("node_modules/done").is_file());
            assert!(folder.join("package-lock.json").is_file());
            let args = fs::read_to_string(folder.join("args")).unwrap();
            assert!(args.starts_with("ci --ignore-scripts "));
            let installed: Vec<_> = states(&machine.dir.0)
                .into_iter()
                .map(|state| (state.language, state.installed))
                .collect();
            let version = Some("6.1.0".to_owned());
            assert_eq!(
                installed,
                [
                    ("typescript", version.clone()),
                    ("javascript", version),
                    ("html", None),
                    ("css", None),
                    ("scss", None),
                    ("angular", None),
                    ("java", None),
                    ("spring-boot", None),
                ]
            );
            assert_eq!(machine.entries(), ["typescript"]);
        }

        #[test]
        fn keeps_the_old_version_until_the_new_one_is_complete() {
            let machine = Machine::new();
            machine.program("npm", NPM);
            machine.install(&OLD).unwrap();
            assert_eq!(installed_version(&machine.dir.0, &TYPESCRIPT).as_deref(), Some("1.0.0"));

            machine.program("npm", NPM_OFFLINE);
            assert_eq!(machine.install(&TYPESCRIPT), Err(Failure::DownloadOffline));
            assert_eq!(installed_version(&machine.dir.0, &TYPESCRIPT).as_deref(), Some("1.0.0"));

            machine.program("npm", NPM);
            machine.install(&TYPESCRIPT).unwrap();
            assert_eq!(installed_version(&machine.dir.0, &TYPESCRIPT).as_deref(), Some("6.1.0"));
            assert_eq!(machine.entries(), ["typescript"]);
        }

        #[test]
        fn says_why_it_failed_and_leaves_nothing() {
            let machine = Machine::new();
            for (output, reason) in [
                ("npm error code EINTEGRITY", Failure::DownloadMismatch),
                ("npm error code ECONNREFUSED", Failure::DownloadOffline),
                (
                    "npm error boom",
                    Failure::ProgramFailed {
                        program: "npm".to_owned(),
                        cause: Box::new(Failure::system("npm error boom")),
                    },
                ),
            ] {
                machine.program("npm", &fails(output));
                assert_eq!(machine.install(&TYPESCRIPT), Err(reason));
            }
            assert_eq!(
                machine.installs.install(&machine.root(), &TYPESCRIPT, "", &|| {}),
                Err(Failure::ProgramNotFound {
                    program: "npm".to_owned()
                })
            );
            assert!(machine.entries().is_empty());
        }

        #[test]
        fn cancels_with_the_children_and_leaves_nothing() {
            let machine = Machine::new();
            let pid = machine.dir.0.join("pid");
            #[cfg(unix)]
            machine.program("npm", &format!("sleep 30 & echo $! > '{}'; wait", pid.display()));
            #[cfg(windows)]
            {
                let script = format!(
                    "const child = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {{}}, 30000)'], {{ detached: true, stdio: 'ignore' }}); \
                     require('fs').writeFileSync('{}', child.pid + '\\n'); setInterval(() => {{}}, 1000)",
                    pid.display().to_string().replace('\\', "/")
                );
                fs::write(machine.bin().join("npm.js"), script).unwrap();
                machine.program("npm", "node \"%~dp0npm.js\"");
            }
            let installs = machine.installs.clone();
            let root = machine.root();
            let path = machine.path();
            let started =
                thread::spawn(move || installs.install(&root, &TYPESCRIPT, &path, &|| {}));
            let deadline = Instant::now() + Duration::from_secs(15);
            while !fs::read_to_string(&pid).is_ok_and(|text| text.ends_with('\n')) {
                assert!(Instant::now() < deadline);
                thread::sleep(WAIT_STEP);
            }
            assert_eq!(machine.install(&TYPESCRIPT), Err(Failure::AlreadyInstalling));

            machine.installs.cancel(&TYPESCRIPT);

            assert_eq!(started.join().unwrap(), Ok(InstallResult::Cancelled));
            assert!(machine.entries().is_empty());
            let child = fs::read_to_string(pid).unwrap();
            #[cfg(windows)]
            assert!(!crate::system::temporary_dir::is_running(&child));
            #[cfg(unix)]
            while crate::system::temporary_dir::is_running(&child) {
                assert!(Instant::now() < deadline);
                thread::sleep(WAIT_STEP);
            }
        }

        #[test]
        fn installs_nothing_once_closed_and_removes_what_was_cut_off() {
            let machine = Machine::new();
            machine.program("npm", NPM);
            machine.installs.close();
            assert_eq!(machine.install(&TYPESCRIPT), Ok(InstallResult::Cancelled));

            fs::create_dir_all(machine.root().join(".staging-typescript-1")).unwrap();
            fs::create_dir_all(machine.root().join(".discarded-typescript-1")).unwrap();
            fs::create_dir_all(machine.root().join("typescript")).unwrap();
            remove_leftovers(&machine.dir.0);

            assert_eq!(machine.entries(), ["typescript"]);
        }

        #[test]
        fn unpacks_an_archive_only_when_its_sum_matches() {
            let machine = Machine::new();
            machine.program("curl", CURL);
            machine.program(CHECKSUM, WRONG_SUM);
            machine.program("tar", TAR);

            assert_eq!(machine.install(&ARCHIVE), Err(Failure::DownloadMismatch));
            assert!(machine.entries().is_empty());

            machine.program(CHECKSUM, RIGHT_SUM);
            assert_eq!(machine.install(&ARCHIVE), Ok(InstallResult::Installed));
            let folder = package_folder(&machine.dir.0, &ARCHIVE);
            assert!(folder.join("unpacked").is_file());
            assert!(!folder.join("download.tar.gz").exists());
            assert!(folder.join("extra.jar").is_file());
            assert_eq!(fs::read_to_string(folder.join(NOTICE_FILE)).unwrap(), "licencia");

            machine.program("curl", CURL_OFFLINE);
            assert_eq!(machine.install(&ARCHIVE), Err(Failure::DownloadOffline));
        }

        #[test]
        fn removes_a_shared_package_only_with_its_last_language() {
            let machine = Machine::new();
            machine.program("npm", NPM);
            machine.install(&TYPESCRIPT).unwrap();

            machine.choose(r#"["javascript"]"#);
            remove(&machine.dir.0, "typescript", &|| {}).unwrap();
            assert_eq!(machine.entries(), ["typescript"]);

            machine.choose("[]");
            remove(&machine.dir.0, "javascript", &|| {}).unwrap();
            assert!(machine.entries().is_empty());
            assert!(remove(&machine.dir.0, "cobol", &|| {}).is_err());
        }

        #[test]
        fn says_a_language_is_ready_only_when_it_is_chosen_and_on_the_disk() {
            let machine = Machine::new();
            machine.program("npm", NPM);
            machine.choose(r#"["angular"]"#);
            assert!(!is_ready(&machine.dir.0, "angular"));

            machine.install(&ANGULAR).unwrap();
            assert!(is_ready(&machine.dir.0, "angular"));

            machine.choose("[]");
            assert!(!is_ready(&machine.dir.0, "angular"));
        }
    }

    #[cfg(windows)]
    mod busy_folders {
        use std::fs::OpenOptions;
        use std::os::windows::fs::OpenOptionsExt;

        use super::super::*;
        use crate::system::temporary_dir::TemporaryDir;

        fn installed(dir: &TemporaryDir) -> fs::File {
            let folder = package_folder(&dir.0, &TYPESCRIPT);
            fs::create_dir_all(&folder).unwrap();
            fs::write(folder.join("server.js"), "x").unwrap();
            fs::write(dir.0.join("data.json"), r#"{"languages":[]}"#).unwrap();
            let file = folder.join("server.js");
            OpenOptions::new().read(true).share_mode(0).open(file).unwrap()
        }

        #[test]
        fn waits_for_a_folder_that_is_busy_for_a_moment() {
            let dir = TemporaryDir::new();
            let open = installed(&dir);
            let release = thread::spawn(move || {
                thread::sleep(Duration::from_millis(400));
                drop(open);
            });

            assert_eq!(remove(&dir.0, "typescript", &|| {}), Ok(()));

            release.join().unwrap();
            assert_eq!(fs::read_dir(dir.0.join(FOLDER)).unwrap().count(), 0);
        }

        #[test]
        fn says_that_a_folder_stays_in_use_and_keeps_it_whole() {
            let dir = TemporaryDir::new();
            let open = installed(&dir);

            let failed = remove(&dir.0, "typescript", &|| {});

            assert_eq!(
                failed,
                Err(Failure::UninstallFailed {
                    cause: Box::new(Failure::PackageInUse)
                })
            );
            drop(open);
            assert!(package_folder(&dir.0, &TYPESCRIPT).join("server.js").is_file());
        }
    }
}
