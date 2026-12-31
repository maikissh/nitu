use std::fs;
use std::path::Path;

pub fn is_in_use(folder: &Path) -> bool {
    let mut name = folder.as_os_str().to_owned();
    name.push(".nitu-closing");
    let moved = Path::new(&name);
    if moved.exists() || fs::rename(folder, moved).is_err() {
        return true;
    }
    fs::rename(moved, folder).is_err()
}
