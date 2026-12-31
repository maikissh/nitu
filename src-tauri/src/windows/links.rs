use std::fs;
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

pub fn copy_link(from: &Path, to: &Path) -> io::Result<()> {
    let target = fs::read_link(from)?;
    if from.metadata().is_ok_and(|found| found.is_dir()) {
        symlink_dir(target, to)
    } else {
        symlink_file(target, to)
    }
}
