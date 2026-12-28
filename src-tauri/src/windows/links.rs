use std::io;
use std::os::windows::fs::{symlink_dir, symlink_file};
use std::path::Path;

pub fn symlink(original: &Path, link: &Path) -> io::Result<()> {
    if original.is_dir() {
        symlink_dir(original, link)
    } else {
        symlink_file(original, link)
    }
}
