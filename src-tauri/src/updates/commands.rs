use std::env;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri::utils::config::BundleType;
use tauri::utils::platform::bundle_type;
use tauri_plugin_updater::{Error, Update, UpdaterExt};

use crate::window::closing::close_everything;
use crate::system::environment;
use crate::system::failure::Failure;
use crate::window::tray;
use crate::updates::download::{Download, Downloads};

const CHECK_TIMEOUT: Duration = Duration::from_secs(15);
const STALLED_TIMEOUT: Duration = Duration::from_secs(30);
const DOWNLOAD_EVENT: &str = "update-download";

#[derive(Default)]
pub struct Restart {
    after_exit: AtomicBool,
    closed_to_install: AtomicBool,
    quitting: AtomicBool,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(
    tag = "status",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Check {
    UpToDate,
    NoReleases,
    Available { version: String, self_update: bool },
}

struct RunningCopy {
    bundle: Option<BundleType>,
    appimage: Option<PathBuf>,
    appdir: Option<PathBuf>,
    program: Option<PathBuf>,
}

impl RunningCopy {
    fn current() -> Self {
        Self {
            bundle: bundle_type(),
            appimage: env::var_os("APPIMAGE").map(PathBuf::from),
            appdir: env::var_os("APPDIR").map(PathBuf::from),
            program: env::current_exe().ok(),
        }
    }

    fn can_self_update(&self) -> bool {
        match self.bundle {
            Some(BundleType::Nsis) => true,
            Some(BundleType::AppImage) => self.runs_from_its_appimage(),
            Some(BundleType::App) => self.runs_from_a_replaceable_app(),
            _ => false,
        }
    }

    fn runs_from_its_appimage(&self) -> bool {
        let (Some(appimage), Some(appdir), Some(program)) =
            (&self.appimage, &self.appdir, &self.program)
        else {
            return false;
        };
        let (Ok(appdir), Ok(program)) = (appdir.canonicalize(), program.canonicalize()) else {
            return false;
        };
        appimage.is_absolute() && appimage.is_file() && program.starts_with(appdir)
    }

    fn runs_from_a_replaceable_app(&self) -> bool {
        let Some(Ok(program)) = self.program.as_ref().map(|program| program.canonicalize()) else {
            return false;
        };
        let Some(app) = app_around(&program) else {
            return false;
        };
        !is_borrowed_by_macos(app) && can_write(app) && app.parent().is_some_and(can_write)
    }
}

fn app_around(program: &Path) -> Option<&Path> {
    let binaries = program.parent()?;
    let contents = binaries.parent()?;
    let app = contents.parent()?;
    let is_app = binaries.ends_with("MacOS")
        && contents.ends_with("Contents")
        && app.extension().is_some_and(|extension| extension == "app");
    is_app.then_some(app)
}

fn is_borrowed_by_macos(app: &Path) -> bool {
    app.starts_with("/Volumes")
        || app
            .components()
            .any(|part| part.as_os_str() == "AppTranslocation")
}

#[cfg(unix)]
fn can_write(folder: &Path) -> bool {
    use std::ffi::{CString, c_char, c_int};
    use std::os::unix::ffi::OsStrExt;

    const WRITE: c_int = 2;

    unsafe extern "C" {
        fn access(path: *const c_char, mode: c_int) -> c_int;
    }

    let Ok(folder) = CString::new(folder.as_os_str().as_bytes()) else {
        return false;
    };
    // SAFETY: la cadena acaba en nulo, vive toda la llamada y `access` solo la lee.
    unsafe { access(folder.as_ptr(), WRITE) == 0 }
}

#[cfg(not(unix))]
fn can_write(_folder: &Path) -> bool {
    false
}

#[tauri::command]
pub async fn check_for_update(
    app: AppHandle,
    downloads: State<'_, Downloads>,
) -> Result<Check, Failure> {
    let found = find_update(&app).await;
    match &found {
        Ok(update) => downloads.keep(
            update
                .clone()
                .map(|update| (update.version.clone(), update)),
        ),
        Err(Error::ReleaseNotFound) => downloads.keep(None),
        Err(_) => {}
    }
    answer(
        found.map(|update| update.map(|update| update.version)),
        RunningCopy::current().can_self_update(),
    )
}

#[tauri::command]
pub fn download_update(
    app: AppHandle,
    downloads: State<'_, Downloads>,
) -> Result<Download, Failure> {
    if let Some(update) = downloads.start(RunningCopy::current().can_self_update())? {
        tauri::async_runtime::spawn(download(app, update));
    }
    Ok(downloads.status())
}

#[tauri::command]
pub fn read_update_download(downloads: State<'_, Downloads>) -> Download {
    downloads.status()
}

#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), Failure> {
    tauri::async_runtime::spawn_blocking(move || install_and_restart(&app))
        .await
        .map_err(Failure::system)?
}

fn install_and_restart(app: &AppHandle) -> Result<(), Failure> {
    let restart = app.state::<Restart>();
    let installed = app.state::<Downloads>().install(|update, bytes| {
        update.install(bytes).map_err(install_failure)
    });
    match installed {
        Ok(true) => {
            quit_to_restart(app);
            Ok(())
        }
        Ok(false) => Ok(()),
        Err(failure) => {
            if restart.closed_to_install.load(Ordering::SeqCst) {
                restart_nitu(app);
            }
            Err(failure)
        }
    }
}

pub fn install_on_quit(app: &AppHandle) {
    app.state::<Restart>().quitting.store(true, Ordering::SeqCst);
    let downloads = app.state::<Downloads>();
    if !cfg!(windows) {
        downloads.wait_for_install();
    }
    let installed = downloads.install_if_downloaded(|update, bytes| {
        update
            .clone()
            .restart_after_install(false)
            .install(bytes)
            .map_err(install_failure)
    });
    if let Err(failure) = installed {
        eprintln!("Could not install the update on quit: {failure:?}");
    }
}

#[tauri::command]
pub fn restart_app(app: AppHandle) {
    quit_to_restart(&app);
}

fn quit_to_restart(app: &AppHandle) {
    let restart = app.state::<Restart>();
    if restart.quitting.load(Ordering::SeqCst) {
        return;
    }
    restart.after_exit.store(true, Ordering::SeqCst);
    if tray::request_quit(app).is_err() {
        app.exit(0);
    }
}

pub fn restart_if_asked(app: &AppHandle) {
    if app.state::<Restart>().after_exit.swap(false, Ordering::SeqCst) {
        app.cleanup_before_exit();
        restart_nitu(app);
    }
}

fn restart_nitu(app: &AppHandle) -> ! {
    let Some(appimage) = environment::appimage() else {
        tauri::process::restart(&app.env());
    };
    if let Err(error) = environment::command(appimage).args(env::args_os().skip(1)).spawn() {
        eprintln!("Could not restart Nitu: {error}");
    }
    std::process::exit(0)
}

async fn download(app: AppHandle, update: Update) {
    let downloads = app.state::<Downloads>();
    let mut received = 0;
    let downloaded = update
        .download(
            |chunk, total| {
                received += chunk as u64;
                if let Some(status) = downloads.advance(received, total) {
                    tell(&app, status);
                }
            },
            || {},
        )
        .await
        .map_err(download_failure);
    let status = downloads.finish(update, downloaded);
    tell(&app, status);
}

fn tell(app: &AppHandle, status: Download) {
    if let Err(error) = app.emit(DOWNLOAD_EVENT, status) {
        eprintln!("Could not tell how the update download goes: {error}");
    }
}

fn download_failure(error: Error) -> Failure {
    match error {
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::SignedVersionMismatch { .. }
        | Error::MissingSignedVersion => Failure::UpdateUntrusted,
        error => Failure::UpdateDownloadFailed {
            cause: Box::new(Failure::system(error)),
        },
    }
}

fn install_failure(error: Error) -> Failure {
    match download_failure(error) {
        Failure::UpdateDownloadFailed { cause } => Failure::UpdateInstallFailed { cause },
        failure => failure,
    }
}

async fn find_update(app: &AppHandle) -> Result<Option<Update>, Error> {
    let closing = app.clone();
    app.updater_builder()
        .on_before_exit(move || {
            let restart = closing.state::<Restart>();
            if !restart.quitting.load(Ordering::SeqCst) {
                close_everything(&closing);
                restart.closed_to_install.store(true, Ordering::SeqCst);
            }
            closing.cleanup_before_exit();
        })
        .timeout(CHECK_TIMEOUT)
        .configure_client(|client| client.read_timeout(STALLED_TIMEOUT))
        .build()?
        .check()
        .await
}

fn answer(found: Result<Option<String>, Error>, self_update: bool) -> Result<Check, Failure> {
    match found {
        Ok(Some(version)) => Ok(Check::Available {
            version,
            self_update,
        }),
        Ok(None) => Ok(Check::UpToDate),
        Err(Error::ReleaseNotFound) => Ok(Check::NoReleases),
        Err(error) => Err(Failure::UpdateCheckFailed {
            cause: Box::new(Failure::system(error)),
        }),
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use serde_json::json;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn sent(found: Result<Option<String>, Error>, self_update: bool) -> serde_json::Value {
        serde_json::to_value(answer(found, self_update).unwrap()).unwrap()
    }

    #[test]
    fn says_it_is_up_to_date() {
        assert_eq!(sent(Ok(None), true), json!({ "status": "upToDate" }));
    }

    #[test]
    fn says_there_are_no_releases_when_none_is_found() {
        assert_eq!(
            sent(Err(Error::ReleaseNotFound), true),
            json!({ "status": "noReleases" })
        );
    }

    #[test]
    fn gives_the_new_version_and_whether_this_copy_can_install_it() {
        for self_update in [true, false] {
            assert_eq!(
                sent(Ok(Some("1.0.1".to_owned())), self_update),
                json!({ "status": "available", "version": "1.0.1", "selfUpdate": self_update })
            );
        }
    }

    #[test]
    fn any_other_error_is_a_failure_with_its_cause() {
        let failure = answer(Err(Error::Network("offline".to_owned())), true).unwrap_err();

        assert_eq!(
            serde_json::to_value(failure).unwrap(),
            json!({
                "code": "updateCheckFailed",
                "cause": { "code": "system", "detail": "`offline`" }
            })
        );
    }

    #[test]
    fn a_bad_signature_is_told_apart_from_a_failed_download() {
        assert_eq!(
            download_failure(Error::SignatureUtf8("signature".to_owned())),
            Failure::UpdateUntrusted
        );
        assert_eq!(
            download_failure(Error::MissingSignedVersion),
            Failure::UpdateUntrusted
        );
        assert_eq!(
            download_failure(Error::Network("offline".to_owned())),
            Failure::UpdateDownloadFailed {
                cause: Box::new(Failure::system("`offline`"))
            }
        );
    }

    #[test]
    fn a_failed_install_keeps_its_cause_and_tells_a_bad_signature_apart() {
        assert_eq!(
            install_failure(Error::TempDirNotOnSameMountPoint),
            Failure::UpdateInstallFailed {
                cause: Box::new(Failure::system(Error::TempDirNotOnSameMountPoint))
            }
        );
        assert_eq!(
            install_failure(Error::MissingSignedVersion),
            Failure::UpdateUntrusted
        );
    }

    struct Mounted {
        folder: TemporaryDir,
    }

    impl Mounted {
        fn new() -> Self {
            let folder = TemporaryDir::new();
            for file in ["mount/usr/bin/nitu", "local/nitu", "Nitu.AppImage"] {
                let path = folder.0.join(file);
                fs::create_dir_all(path.parent().unwrap()).unwrap();
                fs::write(path, "").unwrap();
            }
            Self { folder }
        }

        fn copy(&self, bundle: Option<BundleType>, program: &str) -> RunningCopy {
            RunningCopy {
                bundle,
                appimage: Some(self.folder.0.join("Nitu.AppImage")),
                appdir: Some(self.folder.0.join("mount")),
                program: Some(self.folder.0.join(program)),
            }
        }

        fn appimage(&self) -> RunningCopy {
            self.copy(Some(BundleType::AppImage), "mount/usr/bin/nitu")
        }
    }

    #[test]
    fn an_appimage_and_the_windows_installer_update_themselves() {
        let mounted = Mounted::new();

        assert!(mounted.appimage().can_self_update());
        assert!(
            mounted
                .copy(Some(BundleType::Nsis), "local/nitu")
                .can_self_update()
        );
    }

    #[test]
    fn a_copy_without_installer_never_updates_itself() {
        let mounted = Mounted::new();
        let others = [
            None,
            Some(BundleType::Deb),
            Some(BundleType::Rpm),
            Some(BundleType::Msi),
            Some(BundleType::Pacman),
            Some(BundleType::App),
            Some(BundleType::Dmg),
        ];

        for bundle in others {
            assert!(!mounted.copy(bundle, "mount/usr/bin/nitu").can_self_update());
        }
    }

    #[test]
    fn an_appimage_variable_inherited_from_another_program_is_not_enough() {
        let mounted = Mounted::new();

        assert!(
            !mounted
                .copy(Some(BundleType::AppImage), "local/nitu")
                .can_self_update()
        );
    }

    #[test]
    fn an_appimage_without_all_its_data_never_updates_itself() {
        let mounted = Mounted::new();
        let gone = mounted.folder.0.join("gone");
        let incomplete = [
            RunningCopy {
                appimage: None,
                ..mounted.appimage()
            },
            RunningCopy {
                appimage: Some(gone.clone()),
                ..mounted.appimage()
            },
            RunningCopy {
                appimage: Some(PathBuf::from("Nitu.AppImage")),
                ..mounted.appimage()
            },
            RunningCopy {
                appdir: None,
                ..mounted.appimage()
            },
            RunningCopy {
                appdir: Some(gone),
                ..mounted.appimage()
            },
            RunningCopy {
                program: None,
                ..mounted.appimage()
            },
        ];

        for copy in incomplete {
            assert!(!copy.can_self_update());
        }
    }

    fn installed_at(program: &str) -> (TemporaryDir, RunningCopy) {
        let folder = TemporaryDir::new();
        let path = folder.0.join(program);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, "").unwrap();
        let copy = RunningCopy {
            bundle: Some(BundleType::App),
            appimage: None,
            appdir: None,
            program: Some(path),
        };
        (folder, copy)
    }

    #[cfg(unix)]
    #[test]
    fn a_macos_app_that_can_be_written_updates_itself() {
        let (_folder, copy) = installed_at("Applications/Nitu.app/Contents/MacOS/nitu");

        assert!(copy.can_self_update());
    }

    #[test]
    fn a_program_outside_a_macos_app_never_updates_itself() {
        for program in [
            "target/debug/nitu",
            "Nitu.app/nitu",
            "Nitu/Contents/MacOS/nitu",
        ] {
            let (_folder, copy) = installed_at(program);

            assert!(!copy.can_self_update(), "{program}");
        }
    }

    #[test]
    fn a_translocated_macos_app_never_updates_itself() {
        let (_folder, copy) =
            installed_at("AppTranslocation/1234/d/Nitu.app/Contents/MacOS/nitu");

        assert!(!copy.can_self_update());
    }

    #[test]
    fn a_macos_app_on_a_mounted_disk_is_borrowed() {
        assert!(is_borrowed_by_macos(Path::new("/Volumes/Nitu/Nitu.app")));
        assert!(!is_borrowed_by_macos(Path::new("/Applications/Nitu.app")));
    }

    #[cfg(unix)]
    #[test]
    fn a_macos_app_that_cannot_be_written_never_updates_itself() {
        use std::os::unix::fs::PermissionsExt;

        let (folder, copy) = installed_at("Applications/Nitu.app/Contents/MacOS/nitu");
        let allow = |path: &Path, mode| {
            fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
        };

        for locked in ["Applications", "Applications/Nitu.app"] {
            let locked = folder.0.join(locked);
            allow(&locked, 0o555);
            let updates = copy.can_self_update();
            allow(&locked, 0o755);

            assert!(!updates, "{}", locked.display());
        }
    }
}
