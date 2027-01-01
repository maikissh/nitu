use std::path::{Path, PathBuf};

use crate::system::programs;

// `/usr/bin/java` existe aunque no haya Java: entonces solo avisa de que falta.
// En su lugar se pregunta a `java_home`, que no abre ventanas.
fn find(
    path: &str,
    stub: &Path,
    registered: impl Fn() -> Option<PathBuf>,
    kegs: &[&Path],
) -> Option<PathBuf> {
    std::env::split_paths(path)
        .filter_map(|folder| programs::find("java", folder.to_str()?))
        .find_map(|found| if found == stub { registered() } else { Some(found) })
        .or_else(&registered)
        .or_else(|| kegs.iter().find(|java| java.is_file()).map(|java| java.to_path_buf()))
}

#[cfg(target_os = "macos")]
pub fn installed(path: &str) -> Option<PathBuf> {
    // Homebrew no deja su Java en el `PATH` ni lo registra en el sistema.
    const KEGS: [&str; 4] = [
        "/opt/homebrew/opt/openjdk/bin/java",
        "/opt/homebrew/opt/openjdk@25/bin/java",
        "/usr/local/opt/openjdk/bin/java",
        "/usr/local/opt/openjdk@25/bin/java",
    ];
    find(path, Path::new("/usr/bin/java"), registered, &KEGS.map(Path::new))
}

#[cfg(target_os = "macos")]
fn registered() -> Option<PathBuf> {
    let output = crate::system::environment::command("/usr/libexec/java_home").output().ok()?;
    let home = String::from_utf8_lossy(&output.stdout);
    let java = Path::new(home.trim()).join("bin/java");
    (output.status.success() && java.is_file()).then_some(java)
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::os::unix::fs::PermissionsExt;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn program(path: &Path) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, "").unwrap();
        fs::set_permissions(path, fs::Permissions::from_mode(0o755)).unwrap();
    }

    fn folder(java: &Path) -> String {
        java.parent().unwrap().display().to_string()
    }

    #[test]
    fn the_java_of_apple_is_missing_without_an_installed_one() {
        let dir = TemporaryDir::new();
        let [stub, registered, keg, own] =
            ["apple", "registered", "keg", "own"].map(|name| dir.0.join(name).join("java"));
        program(&stub);
        let only = folder(&stub);
        let none = || None;
        let one = || Some(registered.clone());

        assert_eq!(find(&only, &stub, none, &[&keg]), None);
        assert_eq!(find(&only, &stub, one, &[&keg]), Some(registered.clone()));
        assert_eq!(find("", &stub, one, &[&keg]), Some(registered.clone()));

        program(&keg);
        assert_eq!(find(&only, &stub, none, &[&keg]), Some(keg.clone()));

        program(&own);
        let both = format!("{only}:{}", folder(&own));
        assert_eq!(find(&both, &stub, none, &[&keg]), Some(own.clone()));
        let first = format!("{}:{only}", folder(&own));
        assert_eq!(find(&first, &stub, one, &[&keg]), Some(own.clone()));
    }
}
