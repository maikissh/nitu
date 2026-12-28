use std::io;
use std::os::windows::ffi::OsStrExt;
use std::path::Path;

pub fn rename_without_replacing(from: &Path, to: &Path) -> io::Result<()> {
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn MoveFileExW(old_path: *const u16, new_path: *const u16, flags: u32) -> i32;
    }

    let wide = |path: &Path| {
        path.as_os_str()
            .encode_wide()
            .chain(Some(0))
            .collect::<Vec<u16>>()
    };
    if from == to {
        return Err(io::ErrorKind::AlreadyExists.into());
    }
    let (old, new) = (wide(from), wide(to));
    if unsafe { MoveFileExW(old.as_ptr(), new.as_ptr(), 0) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}
