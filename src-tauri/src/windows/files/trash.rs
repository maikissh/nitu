use std::cell::Cell;
use std::ffi::c_void;
use std::mem::transmute_copy;
use std::os::windows::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::ptr;
use std::thread;

use crate::system::failure::Failure;

type Handle = *mut c_void;

#[repr(C)]
struct Guid(u32, u16, u16, [u8; 8]);

const FILE_OPERATION_CLASS: Guid = Guid(
    0x3ad0_5575,
    0x8857,
    0x4850,
    [0x92, 0x77, 0x11, 0xb8, 0x5b, 0xdb, 0x8e, 0x09],
);
const FILE_OPERATION: Guid = Guid(
    0x947a_ab5f,
    0x0a5c,
    0x4c13,
    [0xb4, 0xd6, 0x4b, 0xf7, 0x83, 0x6f, 0xc9, 0xf8],
);
const SHELL_ITEM: Guid = Guid(
    0x4382_6d1e,
    0xe718,
    0x42ee,
    [0xbc, 0x55, 0xa1, 0xe2, 0x61, 0xc3, 0x7b, 0xfe],
);

const RELEASE: usize = 2;
const SET_OPERATION_FLAGS: usize = 5;
const DELETE_ITEM: usize = 18;
const PERFORM_OPERATIONS: usize = 21;
const ANY_OPERATION_ABORTED: usize = 22;

const SILENT: u32 = 0x4;
const NO_CONFIRMATION: u32 = 0x10;
const ALLOW_UNDO: u32 = 0x40;
const NO_ERROR_WINDOWS: u32 = 0x400;
const NO_CONNECTED_FILES: u32 = 0x2000;
const RECYCLE_ON_DELETE: u32 = 0x0008_0000;
const EARLY_FAILURE: u32 = 0x0010_0000;
const WILL_RECYCLE: u32 = 0x80;

const OK: i32 = 0;
const ABORT: i32 = 0x8000_4004_u32 as i32;
const NO_INTERFACE: i32 = 0x8000_4002_u32 as i32;
const ACCESS_DENIED: [u32; 4] = [0x8007_0005, 0x8027_0021, 0x8027_0022, 0x8027_0002];
const IN_USE: [u32; 3] = [0x8007_0020, 0x8027_0027, 0x8027_0028];
const NOT_RECYCLABLE: [u32; 5] = [
    0x8027_0035,
    0x8027_0036,
    0x8027_0037,
    0x8027_0038,
    0x8027_003a,
];

pub fn trash(path: &Path) -> Result<(), Failure> {
    let path: PathBuf = path.components().collect();
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    if path.symlink_metadata().is_err() {
        return Err(Failure::EntryGone {
            name: name.into_owned(),
        });
    }
    if name.ends_with(['.', ' ']) {
        return Err(Failure::TrashNotRecyclable);
    }
    thread::scope(|scope| scope.spawn(|| in_apartment(&path)).join())
        .unwrap_or(Err(Failure::NotTrashed))?;
    if path.symlink_metadata().is_ok() {
        return Err(Failure::NotTrashed);
    }
    Ok(())
}

fn in_apartment(path: &Path) -> Result<(), Failure> {
    #[link(name = "ole32")]
    unsafe extern "system" {
        fn CoInitializeEx(reserved: Handle, model: u32) -> i32;
        fn CoUninitialize();
    }
    const APARTMENT: u32 = 0x2;

    check(unsafe { CoInitializeEx(ptr::null_mut(), APARTMENT) })?;
    let result = recycle(path);
    unsafe { CoUninitialize() };
    result
}

struct ComObject(Handle);

impl ComObject {
    unsafe fn method<F: Copy>(&self, index: usize) -> F {
        unsafe {
            let table = *(self.0 as *const *const usize);
            transmute_copy(&*table.add(index))
        }
    }
}

impl Drop for ComObject {
    fn drop(&mut self) {
        unsafe {
            let release: unsafe extern "system" fn(Handle) -> u32 = self.method(RELEASE);
            release(self.0);
        }
    }
}

fn recycle(path: &Path) -> Result<(), Failure> {
    #[link(name = "ole32")]
    unsafe extern "system" {
        fn CoCreateInstance(
            class: *const Guid,
            outer: Handle,
            context: u32,
            interface: *const Guid,
            object: *mut Handle,
        ) -> i32;
    }
    #[link(name = "shell32")]
    unsafe extern "system" {
        fn SHCreateItemFromParsingName(
            path: *const u16,
            context: Handle,
            interface: *const Guid,
            object: *mut Handle,
        ) -> i32;
    }
    const IN_PROCESS: u32 = 0x1;

    let sink = Sink {
        table: &SINK_TABLE,
        refused: Cell::new(false),
        failed: Cell::new(OK),
    };
    let wide: Vec<u16> = path.as_os_str().encode_wide().chain(Some(0)).collect();
    let mut object = ptr::null_mut();
    check(unsafe {
        SHCreateItemFromParsingName(wide.as_ptr(), ptr::null_mut(), &SHELL_ITEM, &mut object)
    })?;
    let item = ComObject(object);
    check(unsafe {
        CoCreateInstance(
            &FILE_OPERATION_CLASS,
            ptr::null_mut(),
            IN_PROCESS,
            &FILE_OPERATION,
            &mut object,
        )
    })?;
    let operation = ComObject(object);
    let flags = SILENT
        | NO_CONFIRMATION
        | ALLOW_UNDO
        | NO_ERROR_WINDOWS
        | NO_CONNECTED_FILES
        | RECYCLE_ON_DELETE
        | EARLY_FAILURE;
    let mut aborted = 0;
    let performed = unsafe {
        let set_flags: unsafe extern "system" fn(Handle, u32) -> i32 =
            operation.method(SET_OPERATION_FLAGS);
        let delete: unsafe extern "system" fn(Handle, Handle, *const Sink) -> i32 =
            operation.method(DELETE_ITEM);
        let perform: unsafe extern "system" fn(Handle) -> i32 =
            operation.method(PERFORM_OPERATIONS);
        let any_aborted: unsafe extern "system" fn(Handle, *mut i32) -> i32 =
            operation.method(ANY_OPERATION_ABORTED);
        check(set_flags(operation.0, flags))?;
        check(delete(operation.0, item.0, &sink))?;
        let performed = perform(operation.0);
        any_aborted(operation.0, &mut aborted);
        performed
    };
    if sink.refused.get() {
        return Err(Failure::TrashNotRecyclable);
    }
    check(sink.failed.get())?;
    check(performed)?;
    if aborted != 0 {
        return Err(Failure::NotTrashed);
    }
    Ok(())
}

fn check(result: i32) -> Result<(), Failure> {
    if result >= 0 {
        return Ok(());
    }
    let code = result as u32;
    Err(if IN_USE.contains(&code) {
        Failure::TrashInUse
    } else if ACCESS_DENIED.contains(&code) {
        Failure::TrashDenied
    } else if NOT_RECYCLABLE.contains(&code) {
        Failure::TrashNotRecyclable
    } else {
        Failure::TrashFailed {
            cause: Box::new(Failure::system(format!("0x{code:08X}"))),
        }
    })
}

#[repr(C)]
struct Sink {
    table: *const SinkTable,
    refused: Cell<bool>,
    failed: Cell<i32>,
}

#[repr(C)]
struct SinkTable {
    query_interface: unsafe extern "system" fn(*const Sink, *const Guid, *mut *const Sink) -> i32,
    add_ref: unsafe extern "system" fn(*const Sink) -> u32,
    release: unsafe extern "system" fn(*const Sink) -> u32,
    start: unsafe extern "system" fn(*const Sink) -> i32,
    finish: unsafe extern "system" fn(*const Sink, i32) -> i32,
    pre_rename: unsafe extern "system" fn(*const Sink, u32, Handle, Handle) -> i32,
    post_rename: unsafe extern "system" fn(*const Sink, u32, Handle, Handle, i32, Handle) -> i32,
    pre_move: unsafe extern "system" fn(*const Sink, u32, Handle, Handle, Handle) -> i32,
    post_move:
        unsafe extern "system" fn(*const Sink, u32, Handle, Handle, Handle, i32, Handle) -> i32,
    pre_copy: unsafe extern "system" fn(*const Sink, u32, Handle, Handle, Handle) -> i32,
    post_copy:
        unsafe extern "system" fn(*const Sink, u32, Handle, Handle, Handle, i32, Handle) -> i32,
    pre_delete: unsafe extern "system" fn(*const Sink, u32, Handle) -> i32,
    post_delete: unsafe extern "system" fn(*const Sink, u32, Handle, i32, Handle) -> i32,
    pre_new: unsafe extern "system" fn(*const Sink, u32, Handle, Handle) -> i32,
    post_new: unsafe extern "system" fn(
        *const Sink,
        u32,
        Handle,
        Handle,
        Handle,
        u32,
        i32,
        Handle,
    ) -> i32,
    progress: unsafe extern "system" fn(*const Sink, u32, u32) -> i32,
    reset_timer: unsafe extern "system" fn(*const Sink) -> i32,
    pause_timer: unsafe extern "system" fn(*const Sink) -> i32,
    resume_timer: unsafe extern "system" fn(*const Sink) -> i32,
}

static SINK_TABLE: SinkTable = SinkTable {
    query_interface,
    add_ref: keep,
    release: keep,
    start: done,
    finish,
    pre_rename: pre_named,
    post_rename,
    pre_move: pre_moved,
    post_move: post_moved,
    pre_copy: pre_moved,
    post_copy: post_moved,
    pre_delete,
    post_delete,
    pre_new: pre_named,
    post_new,
    progress,
    reset_timer: done,
    pause_timer: done,
    resume_timer: done,
};

unsafe extern "system" fn query_interface(
    sink: *const Sink,
    wanted: *const Guid,
    object: *mut *const Sink,
) -> i32 {
    const UNKNOWN: (u32, [u8; 8]) = (0, [0xc0, 0, 0, 0, 0, 0, 0, 0x46]);
    const PROGRESS_SINK: (u32, [u8; 8]) = (
        0x04b0_f1a7,
        [0x96, 0xe1, 0x42, 0x96, 0xa3, 0x12, 0x52, 0xe2],
    );
    unsafe {
        let asked = ((*wanted).0, (*wanted).3);
        if asked == UNKNOWN || asked == PROGRESS_SINK {
            *object = sink;
            OK
        } else {
            *object = ptr::null();
            NO_INTERFACE
        }
    }
}

unsafe extern "system" fn keep(_: *const Sink) -> u32 {
    1
}

unsafe extern "system" fn done(_: *const Sink) -> i32 {
    OK
}

unsafe extern "system" fn finish(_: *const Sink, _: i32) -> i32 {
    OK
}

unsafe extern "system" fn pre_named(_: *const Sink, _: u32, _: Handle, _: Handle) -> i32 {
    OK
}

unsafe extern "system" fn post_rename(
    _: *const Sink,
    _: u32,
    _: Handle,
    _: Handle,
    _: i32,
    _: Handle,
) -> i32 {
    OK
}

unsafe extern "system" fn pre_moved(
    _: *const Sink,
    _: u32,
    _: Handle,
    _: Handle,
    _: Handle,
) -> i32 {
    OK
}

unsafe extern "system" fn post_moved(
    _: *const Sink,
    _: u32,
    _: Handle,
    _: Handle,
    _: Handle,
    _: i32,
    _: Handle,
) -> i32 {
    OK
}

unsafe extern "system" fn pre_delete(sink: *const Sink, flags: u32, _: Handle) -> i32 {
    if flags & WILL_RECYCLE != 0 {
        return OK;
    }
    unsafe { (*sink).refused.set(true) };
    ABORT
}

unsafe extern "system" fn post_delete(
    sink: *const Sink,
    _: u32,
    _: Handle,
    result: i32,
    _: Handle,
) -> i32 {
    unsafe {
        if result < 0 && (*sink).failed.get() >= 0 {
            (*sink).failed.set(result);
        }
    }
    OK
}

unsafe extern "system" fn post_new(
    _: *const Sink,
    _: u32,
    _: Handle,
    _: Handle,
    _: Handle,
    _: u32,
    _: i32,
    _: Handle,
) -> i32 {
    OK
}

unsafe extern "system" fn progress(_: *const Sink, _: u32, _: u32) -> i32 {
    OK
}

#[cfg(test)]
mod tests {
    use std::fs::{self, OpenOptions};
    use std::os::windows::fs::OpenOptionsExt;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;
    use crate::windows::files::links::junction;

    #[test]
    fn takes_files_and_folders_away_from_their_place() {
        let dir = TemporaryDir::new();
        let file = dir.0.join("año de prueba.txt");
        let folder = dir.0.join("carpeta con cosas");
        fs::write(&file, "a").unwrap();
        fs::create_dir(&folder).unwrap();
        fs::write(folder.join("b.txt"), "b").unwrap();

        trash(&file).unwrap();
        trash(&folder).unwrap();

        assert!(!file.exists() && !folder.exists());
    }

    #[test]
    fn leaves_what_is_behind_a_junction() {
        let dir = TemporaryDir::new();
        let target = dir.0.join("fuera");
        let folder = dir.0.join("dentro");
        fs::create_dir(&target).unwrap();
        fs::create_dir(&folder).unwrap();
        fs::write(target.join("a.txt"), "a").unwrap();
        junction(&target, &folder.join("union")).unwrap();

        trash(&folder).unwrap();

        assert!(!folder.exists());
        assert_eq!(fs::read_to_string(target.join("a.txt")).unwrap(), "a");
    }

    #[test]
    fn says_that_it_is_in_use_and_deletes_nothing() {
        let dir = TemporaryDir::new();
        let folder = dir.0.join("abierta");
        fs::create_dir(&folder).unwrap();
        fs::write(folder.join("libre.txt"), "a").unwrap();
        fs::write(folder.join("ocupado.txt"), "b").unwrap();
        let held = OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(folder.join("ocupado.txt"))
            .unwrap();

        let error = trash(&folder).unwrap_err();

        drop(held);
        assert_eq!(error, Failure::TrashInUse);
        assert!(folder.join("libre.txt").is_file() && folder.join("ocupado.txt").is_file());
    }
}
