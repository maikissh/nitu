use std::env;
use std::ffi::{OsStr, OsString};
#[cfg(target_os = "linux")]
use std::ffi::{c_int, c_uint};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::OnceLock;

use portable_pty::CommandBuilder;

const OF_THE_APPIMAGE: [&str; 5] = ["APPDIR", "APPIMAGE", "ARGV0", "OWD", "GTK_THEME"];

type Change = (OsString, Option<OsString>);

#[cfg(target_os = "linux")]
pub fn keep_appimage_descriptors() {
    if appimage().is_some() {
        keep_descriptors();
    }
}

#[cfg(target_os = "linux")]
fn keep_descriptors() {
    const CLOSE_ON_EXEC: c_int = 4;
    unsafe extern "C" {
        fn close_range(first: c_uint, last: c_uint, flags: c_int) -> c_int;
    }
    // SAFETY: it only sets a flag on the descriptors above the standard ones; none is closed here.
    if unsafe { close_range(3, c_uint::MAX, CLOSE_ON_EXEC) } != 0 {
        eprintln!("Could not keep the AppImage files from other programs");
    }
}

pub fn command(program: impl AsRef<OsStr>) -> Command {
    let mut command = Command::new(program);
    for (name, value) in changes() {
        match value {
            Some(value) => command.env(name, value),
            None => command.env_remove(name),
        };
    }
    if let Some(folder) = opening_folder() {
        command.current_dir(folder);
    }
    #[cfg(test)]
    crate::system::temporary_dir::isolate_home(&mut command);
    command
}

pub fn restore_terminal(command: &mut CommandBuilder) {
    for (name, value) in changes() {
        match value {
            Some(value) => command.env(name, value),
            None => command.env_remove(name),
        }
    }
}

pub fn var(name: &str) -> Option<String> {
    match changes().iter().find(|(changed, _)| changed == name) {
        Some((_, value)) => value.as_ref()?.to_str().map(str::to_owned),
        None => env::var(name).ok(),
    }
}

pub fn appimage() -> Option<PathBuf> {
    if changes().is_empty() {
        return None;
    }
    env::var_os("APPIMAGE").map(PathBuf::from)
}

fn changes() -> &'static [Change] {
    static CHANGES: OnceLock<Vec<Change>> = OnceLock::new();
    CHANGES.get_or_init(|| original(env::vars_os().collect(), env::current_exe().ok().as_deref()))
}

fn opening_folder() -> Option<PathBuf> {
    appimage()?;
    env::var_os("OWD").map(PathBuf::from).filter(|folder| folder.is_dir())
}

fn original(variables: Vec<(OsString, OsString)>, program: Option<&Path>) -> Vec<Change> {
    let value = |wanted: &str| variables.iter().find(|(name, _)| name == wanted).map(|(_, value)| value);
    let Some(appdir) = value("APPDIR").map(Path::new) else {
        return Vec::new();
    };
    let resolved = |path: &Path| path.canonicalize().unwrap_or_else(|_| path.to_owned());
    if !program.is_some_and(|program| resolved(program).starts_with(resolved(appdir))) {
        return Vec::new();
    }
    variables
        .iter()
        .filter_map(|(name, value)| {
            let forced = OF_THE_APPIMAGE.iter().any(|forced| name == forced)
                || (name == "PYTHONDONTWRITEBYTECODE" && value == "1");
            if forced {
                return Some((name.clone(), None));
            }
            let kept = without_appdir(name, value.to_str()?, appdir)?;
            Some((name.clone(), (!kept.is_empty()).then(|| kept.into())))
        })
        .collect()
}

fn without_appdir(name: &OsStr, value: &str, appdir: &Path) -> Option<String> {
    let inside = |entry: &str| Path::new(entry).starts_with(appdir);
    if !value.split(':').any(inside) {
        return None;
    }
    let mut entries: Vec<&str> = value
        .split(':')
        .filter(|entry| !entry.is_empty() && !inside(entry))
        .collect();
    if name == "XDG_DATA_DIRS"
        && let Some(added) = entries.iter().position(|&entry| entry == "/usr/share")
    {
        entries.remove(added);
    }
    Some(entries.join(":"))
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;

    const APPDIR: &str = "/tmp/.mount_Nitu_abc";

    fn restored(variables: &[(&str, &str)], program: &str) -> Vec<(String, Option<String>)> {
        let variables = variables
            .iter()
            .map(|&(name, value)| (name.into(), value.replace('~', APPDIR).into()))
            .collect();
        let program = PathBuf::from(program.replace('~', APPDIR));
        let text = |value: OsString| value.into_string().unwrap();
        original(variables, Some(&program))
            .into_iter()
            .map(|(name, value)| (text(name), value.map(text)))
            .collect()
    }

    fn inside(variables: &[(&str, &str)]) -> Vec<(String, Option<String>)> {
        let mut all = vec![("APPDIR", "~")];
        all.extend_from_slice(variables);
        restored(&all, "~/usr/bin/nitu").split_off(1)
    }

    fn set(name: &str, value: &str) -> (String, Option<String>) {
        (name.into(), Some(value.into()))
    }

    fn removed(name: &str) -> (String, Option<String>) {
        (name.into(), None)
    }

    #[test]
    fn keeps_of_each_list_what_was_there_before_the_appimage() {
        let changes = inside(&[
            ("PATH", "~/usr/bin/:~/bin/:/home/ana/.local/bin:/usr/bin"),
            ("LD_LIBRARY_PATH", "~/usr/lib/:~/lib/:/opt/cuda/lib"),
            ("GSETTINGS_SCHEMA_DIR", "~/usr/share/glib-2.0/schemas/:~//usr/share/glib-2.0/schemas"),
        ]);

        assert_eq!(
            changes,
            [
                set("PATH", "/home/ana/.local/bin:/usr/bin"),
                set("LD_LIBRARY_PATH", "/opt/cuda/lib"),
                removed("GSETTINGS_SCHEMA_DIR"),
            ]
        );
    }

    #[test]
    fn removes_what_only_the_appimage_had_set() {
        let changes = inside(&[
            ("LD_LIBRARY_PATH", "~/usr/lib/:~/lib/:"),
            ("PYTHONHOME", "~/usr/"),
            ("GTK_EXE_PREFIX", "~//usr"),
            ("GTK_DATA_PREFIX", "~"),
            ("GTK_THEME", "Adwaita:dark"),
            ("PYTHONDONTWRITEBYTECODE", "1"),
            ("APPIMAGE", "/home/ana/Nitu.AppImage"),
            ("ARGV0", "/home/ana/Nitu.AppImage"),
            ("OWD", "/home/ana"),
        ]);

        let names: Vec<&str> = changes.iter().map(|(name, _)| name.as_str()).collect();
        assert_eq!(names.len(), 9);
        assert!(changes.iter().all(|(_, value)| value.is_none()), "{changes:?}");
    }

    #[test]
    fn gives_back_the_data_folders_without_the_one_added_for_the_app() {
        let added = "~/usr/share/:~/usr/share:/usr/share:";
        let had = format!("{added}/usr/local/share:/usr/share");

        assert_eq!(
            inside(&[("XDG_DATA_DIRS", &had)]),
            [set("XDG_DATA_DIRS", "/usr/local/share:/usr/share")]
        );
        assert_eq!(inside(&[("XDG_DATA_DIRS", added)]), [removed("XDG_DATA_DIRS")]);
    }

    #[test]
    fn leaves_alone_what_the_appimage_did_not_touch() {
        let changes = inside(&[
            ("HOME", "/home/ana"),
            ("MANPATH", ":/usr/share/man"),
            ("SIMILAR", "~x/usr/lib"),
            ("PYTHONDONTWRITEBYTECODE", "yes"),
        ]);

        assert_eq!(changes, []);
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn a_program_does_not_get_the_descriptors_the_appimage_left_open() {
        use std::os::fd::AsRawFd;

        unsafe extern "C" {
            fn dup(descriptor: c_int) -> c_int;
            fn close(descriptor: c_int) -> c_int;
        }
        let file = std::fs::File::open("/dev/null").unwrap();
        // SAFETY: the file is open, and the copy is closed at the end of the test.
        let inherited = unsafe { dup(file.as_raw_fd()) };
        assert!(inherited > 2);
        let reaches_a_program = || {
            Command::new("/bin/sh")
                .args(["-c", &format!("test -e /proc/self/fd/{inherited}")])
                .status()
                .unwrap()
                .success()
        };
        assert!(reaches_a_program());

        keep_descriptors();

        assert!(!reaches_a_program());
        // SAFETY: it is the copy made above.
        unsafe { close(inherited) };
    }

    #[test]
    fn changes_nothing_outside_its_own_appimage() {
        let variables = [("PATH", "~/usr/bin:/usr/bin"), ("GTK_THEME", "Breeze")];

        assert_eq!(restored(&variables, "~/usr/bin/nitu"), []);
        let another = [("APPDIR", "~"), ("PATH", "~/usr/bin:/usr/bin")];
        assert_eq!(restored(&another, "/usr/bin/nitu"), []);
    }
}
