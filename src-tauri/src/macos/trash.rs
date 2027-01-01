use std::ffi::{CStr, CString, OsStr, c_char, c_void};
use std::mem::transmute;
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::ptr::null_mut;

use crate::system::failure::Failure;

type Id = *mut c_void;
type Selector = *const c_void;

// BOOL es `bool` en Apple Silicon y `signed char` en Intel: un byte con 0 o 1 vale para los dos.
type Bool = i8;

// NSInteger de Cocoa: NSFileWriteNoPermissionError y NSFeatureUnsupportedError.
const NO_PERMISSION: isize = 513;
const NO_TRASH: isize = 3328;

#[link(name = "Foundation", kind = "framework")]
unsafe extern "C" {}

#[link(name = "objc")]
unsafe extern "C" {
    fn objc_getClass(name: *const c_char) -> Id;
    fn sel_registerName(name: *const c_char) -> Selector;
    fn objc_msgSend();
    fn objc_autoreleasePoolPush() -> *mut c_void;
    fn objc_autoreleasePoolPop(pool: *mut c_void);
}

struct Pool(*mut c_void);

impl Pool {
    fn new() -> Self {
        // SAFETY: it has no conditions; the pool is closed on the same thread when dropped.
        Self(unsafe { objc_autoreleasePoolPush() })
    }
}

impl Drop for Pool {
    fn drop(&mut self) {
        // SAFETY: it is the pool opened in `new`.
        unsafe { objc_autoreleasePoolPop(self.0) }
    }
}

pub fn trash(path: &Path) -> Result<(), Failure> {
    move_to_trash(path).map(drop)
}

fn move_to_trash(path: &Path) -> Result<PathBuf, Failure> {
    let name = CString::new(path.as_os_str().as_bytes()).map_err(|error| Failure::TrashFailed {
        cause: Box::new(Failure::system(error)),
    })?;
    // De un enlace se manda el enlace, no la carpeta a la que apunta.
    let folder = Bool::from(path.symlink_metadata().is_ok_and(|entry| entry.is_dir()));
    let _pool = Pool::new();
    // SAFETY: each conversion is the signature of the method it sends, the strings end in NUL, the
    // out pointers live during the call and the objects are only used before the pool is closed.
    unsafe {
        let send = objc_msgSend as unsafe extern "C" fn();
        let get: unsafe extern "C" fn(Id, Selector) -> Id = transmute(send);
        let url_of: unsafe extern "C" fn(Id, Selector, *const c_char, Bool, Id) -> Id = transmute(send);
        let move_item: unsafe extern "C" fn(Id, Selector, Id, *mut Id, *mut Id) -> Bool = transmute(send);

        let url = url_of(
            objc_getClass(c"NSURL".as_ptr()),
            sel_registerName(c"fileURLWithFileSystemRepresentation:isDirectory:relativeToURL:".as_ptr()),
            name.as_ptr(),
            folder,
            null_mut(),
        );
        let manager = get(
            objc_getClass(c"NSFileManager".as_ptr()),
            sel_registerName(c"defaultManager".as_ptr()),
        );
        let mut trashed = null_mut();
        let mut error = null_mut();
        let moved = move_item(
            manager,
            sel_registerName(c"trashItemAtURL:resultingItemURL:error:".as_ptr()),
            url,
            &mut trashed,
            &mut error,
        );
        if moved == 0 {
            return Err(describe(error));
        }
        Ok(text(trashed, c"fileSystemRepresentation")
            .map(|place| PathBuf::from(OsStr::from_bytes(place.to_bytes())))
            .unwrap_or_default())
    }
}

/// # Safety
/// `error` is nil or an `NSError` that is still alive.
unsafe fn describe(error: Id) -> Failure {
    if error.is_null() {
        return Failure::NotTrashed;
    }
    // SAFETY: `code` returns an NSInteger and `localizedDescription` an NSString.
    unsafe {
        let send = objc_msgSend as unsafe extern "C" fn();
        let number: unsafe extern "C" fn(Id, Selector) -> isize = transmute(send);
        let get: unsafe extern "C" fn(Id, Selector) -> Id = transmute(send);
        match number(error, sel_registerName(c"code".as_ptr())) {
            NO_PERMISSION => Failure::TrashDenied,
            NO_TRASH => Failure::TrashNotRecyclable,
            _ => {
                let description = get(error, sel_registerName(c"localizedDescription".as_ptr()));
                match text(description, c"UTF8String") {
                    Some(cause) => Failure::TrashFailed {
                        cause: Box::new(Failure::system(cause.to_string_lossy())),
                    },
                    None => Failure::NotTrashed,
                }
            }
        }
    }
}

/// # Safety
/// `object` is nil or alive, `method` returns a C string and the result does not outlive the pool.
unsafe fn text<'a>(object: Id, method: &CStr) -> Option<&'a CStr> {
    if object.is_null() {
        return None;
    }
    // SAFETY: the caller gives an object with a method of this signature.
    unsafe {
        let send = objc_msgSend as unsafe extern "C" fn();
        let get: unsafe extern "C" fn(Id, Selector) -> *const c_char = transmute(send);
        let text = get(object, sel_registerName(method.as_ptr()));
        (!text.is_null()).then(|| CStr::from_ptr(text))
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    // Saca de la papelera solo lo que el propio test ha mandado.
    fn trash_and_clean(path: &Path) {
        let place = move_to_trash(path).unwrap();

        assert!(path.symlink_metadata().is_err());
        assert!(place.to_string_lossy().contains(".Trash"), "{place:?}");
        let _ = match place.symlink_metadata() {
            Ok(entry) if entry.is_dir() => fs::remove_dir_all(&place),
            _ => fs::remove_file(&place),
        };
    }

    #[test]
    fn takes_files_and_folders_to_the_trash() {
        let dir = TemporaryDir::new();
        let file = dir.0.join("año de prueba.txt");
        let folder = dir.0.join("carpeta con cosas");
        fs::write(&file, "a").unwrap();
        fs::create_dir(&folder).unwrap();
        fs::write(folder.join("b.txt"), "b").unwrap();

        trash_and_clean(&file);
        trash_and_clean(&folder);
    }

    #[test]
    fn takes_the_link_and_not_what_it_points_to() {
        let dir = TemporaryDir::new();
        let target = dir.0.join("fuera");
        let link = dir.0.join("enlace");
        fs::create_dir(&target).unwrap();
        fs::write(target.join("a.txt"), "a").unwrap();
        std::os::unix::fs::symlink(&target, &link).unwrap();

        trash_and_clean(&link);

        assert_eq!(fs::read_to_string(target.join("a.txt")).unwrap(), "a");
    }

    #[test]
    fn says_why_it_could_not() {
        let dir = TemporaryDir::new();

        let error = trash(&dir.0.join("no-existe")).unwrap_err();

        assert!(matches!(error, Failure::TrashFailed { .. }), "{error:?}");
    }
}
