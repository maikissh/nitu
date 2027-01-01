use std::ffi::c_void;
use std::fs::{self, File, OpenOptions};
use std::io;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::fs::{FileTypeExt, OpenOptionsExt, symlink_dir, symlink_file};
use std::os::windows::io::AsRawHandle;
use std::path::Path;
use std::ptr;

const MOUNT_POINT: u32 = 0xA000_0003;
const GET_REPARSE_POINT: u32 = 0x0009_00A8;
const SET_REPARSE_POINT: u32 = 0x0009_00A4;
const LARGEST_REPARSE_DATA: usize = 16 * 1024;
const GENERIC_WRITE: u32 = 0x4000_0000;
const OPEN_REPARSE_POINT: u32 = 0x0020_0000;
const BACKUP_SEMANTICS: u32 = 0x0200_0000;

pub fn copy_link(from: &Path, to: &Path) -> io::Result<()> {
    let kind = from.symlink_metadata()?.file_type();
    if kind.is_symlink_dir() {
        let data = reparse_data(from)?;
        if data.starts_with(&MOUNT_POINT.to_le_bytes()) {
            return new_junction(to, &data);
        }
        return symlink_dir(fs::read_link(from)?, to);
    }
    symlink_file(fs::read_link(from)?, to)
}

pub fn junction(target: &Path, link: &Path) -> io::Result<()> {
    let print: Vec<u16> = std::path::absolute(target)?.as_os_str().encode_wide().collect();
    let substitute: Vec<u16> = r"\??\".encode_utf16().chain(print.iter().copied()).collect();
    let (substitute_size, print_size) = (substitute.len() * 2, print.len() * 2);
    let length = 8 + substitute_size + 2 + print_size + 2;
    if 8 + length > LARGEST_REPARSE_DATA {
        return Err(io::ErrorKind::InvalidFilename.into());
    }
    let mut data = MOUNT_POINT.to_le_bytes().to_vec();
    let header = [length, 0, 0, substitute_size, substitute_size + 2, print_size];
    data.extend(header.iter().flat_map(|value| (*value as u16).to_le_bytes()));
    for name in [substitute, print] {
        data.extend(name.into_iter().chain(Some(0)).flat_map(u16::to_le_bytes));
    }
    new_junction(link, &data)
}

fn new_junction(link: &Path, data: &[u8]) -> io::Result<()> {
    fs::create_dir(link)?;
    let written = open_itself(link, GENERIC_WRITE)
        .and_then(|folder| control(&folder, SET_REPARSE_POINT, data, &mut []).map(drop));
    if written.is_err() {
        let _ = fs::remove_dir(link);
    }
    written
}

fn reparse_data(link: &Path) -> io::Result<Vec<u8>> {
    let mut data = vec![0; LARGEST_REPARSE_DATA];
    let length = control(&open_itself(link, 0)?, GET_REPARSE_POINT, &[], &mut data)?;
    data.truncate(length);
    Ok(data)
}

fn open_itself(path: &Path, access: u32) -> io::Result<File> {
    OpenOptions::new()
        .access_mode(access)
        .custom_flags(OPEN_REPARSE_POINT | BACKUP_SEMANTICS)
        .open(path)
}

fn control(file: &File, code: u32, input: &[u8], output: &mut [u8]) -> io::Result<usize> {
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn DeviceIoControl(
            device: *mut c_void,
            code: u32,
            input: *const u8,
            input_size: u32,
            output: *mut u8,
            output_size: u32,
            returned: *mut u32,
            overlapped: *mut c_void,
        ) -> i32;
    }

    let mut returned = 0;
    let done = unsafe {
        DeviceIoControl(
            file.as_raw_handle(),
            code,
            input.as_ptr(),
            input.len() as u32,
            output.as_mut_ptr(),
            output.len() as u32,
            &mut returned,
            ptr::null_mut(),
        )
    };
    if done == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(returned as usize)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    #[test]
    fn makes_and_copies_junctions_without_touching_what_is_behind() {
        let dir = TemporaryDir::new();
        let target = dir.0.join("de fuera");
        fs::create_dir(&target).unwrap();
        fs::write(target.join("a.txt"), "a").unwrap();

        junction(&target, &dir.0.join("union")).unwrap();
        copy_link(&dir.0.join("union"), &dir.0.join("copia")).unwrap();

        let copy = dir.0.join("copia");
        assert!(copy.symlink_metadata().unwrap().is_symlink());
        assert!(reparse_data(&copy).unwrap().starts_with(&MOUNT_POINT.to_le_bytes()));
        assert_eq!(fs::read_to_string(copy.join("a.txt")).unwrap(), "a");
        fs::remove_dir(&copy).unwrap();
        fs::remove_dir(dir.0.join("union")).unwrap();
        assert_eq!(fs::read_to_string(target.join("a.txt")).unwrap(), "a");
    }
}
