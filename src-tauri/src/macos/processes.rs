use std::ffi::{OsStr, c_void};
use std::mem;
use std::os::unix::ffi::OsStrExt;
use std::path::PathBuf;
use std::ptr;

const ALL_PROCESSES: u32 = 1;
const FOLDER_INFO: i32 = 9;
const SHORT_INFO: i32 = 13;
const MAX_PATH: usize = 1024;
const CTL_KERN: i32 = 1;
const KERN_ARGMAX: i32 = 8;
const KERN_PROCARGS2: i32 = 49;

#[repr(C)]
struct ShortInfo {
    id: u32,
    parent: u32,
    group: u32,
    status: u32,
    name: [u8; 16],
    flags: u32,
    users: [u32; 6],
    reserved: u32,
}

#[repr(C)]
struct Folder {
    // `struct vnode_info`, que no se usa: 152 bytes alineados a 8.
    file: [u64; 19],
    path: [u8; MAX_PATH],
}

#[repr(C)]
struct FolderInfo {
    current: Folder,
    root: Folder,
}

unsafe extern "C" {
    fn proc_listpids(kind: u32, info: u32, buffer: *mut c_void, size: i32) -> i32;
    fn proc_pidinfo(pid: i32, flavor: i32, arg: u64, buffer: *mut c_void, size: i32) -> i32;
    fn proc_pidpath(pid: i32, buffer: *mut c_void, size: u32) -> i32;
    fn sysctl(
        name: *mut i32,
        length: u32,
        old: *mut c_void,
        old_length: *mut usize,
        new: *mut c_void,
        new_length: usize,
    ) -> i32;
    fn getsid(pid: i32) -> i32;
}

pub struct Process {
    pub id: u32,
    pub parent: u32,
    pub group: u32,
    pub session: u32,
    pub name: String,
}

pub struct Strings {
    pub arguments: Vec<Vec<u8>>,
    pub environment: Vec<Vec<u8>>,
}

/// Los procesos vivos, de cualquier usuario y sin los zombis.
pub fn running() -> Vec<Process> {
    ids().into_iter().filter_map(process).collect()
}

pub fn process(id: u32) -> Option<Process> {
    // Para `getsid`, el 0 es quien pregunta.
    let pid = i32::try_from(id).ok().filter(|&pid| pid > 0)?;
    let info: ShortInfo = unsafe { information(pid, SHORT_INFO) }?;
    let session = u32::try_from(unsafe { getsid(pid) }).ok()?;
    Some(Process {
        id,
        parent: info.parent,
        group: info.group,
        session,
        name: String::from_utf8_lossy(until_nul(&info.name)).into_owned(),
    })
}

/// Solo la dice de los procesos del mismo usuario.
pub fn current_folder(id: u32) -> Option<PathBuf> {
    let pid = i32::try_from(id).ok()?;
    let info: FolderInfo = unsafe { information(pid, FOLDER_INFO) }?;
    path_from(until_nul(&info.current.path))
}

pub fn executable(id: u32) -> Option<PathBuf> {
    let pid = i32::try_from(id).ok()?;
    let mut buffer = [0_u8; 4 * MAX_PATH];
    let length = unsafe { proc_pidpath(pid, buffer.as_mut_ptr().cast(), buffer.len() as u32) };
    path_from(buffer.get(..usize::try_from(length).ok()?)?)
}

/// Solo los dice de los procesos del mismo usuario, y de los programas que
/// protege el sistema no da las variables de entorno.
pub fn strings(id: u32) -> Option<Strings> {
    let pid = i32::try_from(id).ok()?;
    let mut limit = 0_i32;
    let mut length = mem::size_of::<i32>();
    let name = &mut [CTL_KERN, KERN_ARGMAX];
    if !unsafe { read_system(name, ptr::from_mut(&mut limit).cast(), &mut length) } {
        return None;
    }
    let mut buffer = vec![0_u8; usize::try_from(limit).ok()?];
    let mut length = buffer.len();
    let name = &mut [CTL_KERN, KERN_PROCARGS2, pid];
    if !unsafe { read_system(name, buffer.as_mut_ptr().cast(), &mut length) } {
        return None;
    }
    parse(buffer.get(..length)?)
}

fn parse(bytes: &[u8]) -> Option<Strings> {
    let (count, rest) = bytes.split_first_chunk::<4>()?;
    let count = usize::try_from(i32::from_ne_bytes(*count)).ok()?;
    let rest = &rest[rest.iter().position(|&byte| byte == 0)?..];
    let rest = &rest[rest.iter().position(|&byte| byte != 0)?..];
    let mut texts = rest.split(|&byte| byte == 0);
    let arguments: Vec<Vec<u8>> = texts.by_ref().take(count).map(<[u8]>::to_vec).collect();
    let environment = texts
        .take_while(|text| !text.is_empty())
        .map(<[u8]>::to_vec)
        .collect();
    Some(Strings {
        arguments,
        environment,
    })
}

fn ids() -> Vec<u32> {
    let size = unsafe { proc_listpids(ALL_PROCESSES, 0, ptr::null_mut(), 0) };
    let mut room = usize::try_from(size).unwrap_or_default() / mem::size_of::<u32>();
    while room > 0 {
        let mut ids = vec![0_u32; room];
        let size = (room * mem::size_of::<u32>()) as i32;
        let filled =
            unsafe { proc_listpids(ALL_PROCESSES, 0, ids.as_mut_ptr().cast(), size) };
        let count = usize::try_from(filled).unwrap_or_default() / mem::size_of::<u32>();
        if count < room {
            ids.truncate(count);
            return ids;
        }
        // Si se llena, puede que falten.
        room *= 2;
    }
    Vec::new()
}

/// # Safety
/// `T` es la estructura de `flavor` y vale con cualquier contenido.
unsafe fn information<T>(pid: i32, flavor: i32) -> Option<T> {
    let mut info = mem::MaybeUninit::<T>::zeroed();
    let size = mem::size_of::<T>() as i32;
    let written = unsafe { proc_pidinfo(pid, flavor, 0, info.as_mut_ptr().cast(), size) };
    (written == size).then(|| unsafe { info.assume_init() })
}

/// # Safety
/// `value` tiene sitio para `length` bytes.
unsafe fn read_system(name: &mut [i32], value: *mut c_void, length: &mut usize) -> bool {
    let count = name.len() as u32;
    unsafe { sysctl(name.as_mut_ptr(), count, value, length, ptr::null_mut(), 0) == 0 }
}

fn until_nul(bytes: &[u8]) -> &[u8] {
    bytes.split(|&byte| byte == 0).next().unwrap_or_default()
}

fn path_from(bytes: &[u8]) -> Option<PathBuf> {
    (!bytes.is_empty()).then(|| PathBuf::from(OsStr::from_bytes(bytes)))
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::io;
    use std::mem::offset_of;
    use std::os::unix::process::CommandExt;
    use std::process::{Child, Command, Stdio};
    use std::thread;
    use std::time::{Duration, Instant};

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    const CHILD: &str = "NITU_TEST_WAITING_CHILD";
    const CHILD_TEST: &str = "macos::processes::tests::waits_when_it_is_the_child";

    unsafe extern "C" {
        fn getpgrp() -> i32;
        fn setsid() -> i32;
    }

    struct Waiting(Child);

    impl Drop for Waiting {
        fn drop(&mut self) {
            let _ = self.0.kill();
            let _ = self.0.wait();
        }
    }

    // El proceso propio es esta misma batería de tests: de los programas del
    // sistema, como `sleep`, macOS no da las variables de entorno.
    fn child(folder: &TemporaryDir) -> Command {
        let mut command = Command::new(std::env::current_exe().unwrap());
        command
            .args(["--exact", CHILD_TEST])
            .env(CHILD, "yes")
            .current_dir(&folder.0)
            .stdout(Stdio::null());
        command
    }

    #[test]
    fn waits_when_it_is_the_child() {
        if std::env::var_os(CHILD).is_some() {
            thread::sleep(Duration::from_secs(60));
        }
    }

    #[test]
    fn has_the_sizes_of_the_system_structures() {
        assert_eq!(mem::size_of::<ShortInfo>(), 64);
        assert_eq!(offset_of!(Folder, path), 152);
        assert_eq!(mem::size_of::<Folder>(), 1176);
        assert_eq!(mem::size_of::<FolderInfo>(), 2352);
    }

    #[test]
    fn reads_the_data_of_a_process() {
        let folder = TemporaryDir::new();
        let waiting = Waiting(child(&folder).spawn().unwrap());
        let id = waiting.0.id();
        let program = std::env::current_exe().unwrap();
        let name = program.file_name().unwrap().as_bytes();

        let found = running().into_iter().find(|process| process.id == id).unwrap();

        assert_eq!(found.parent, std::process::id());
        assert_eq!(found.group, unsafe { getpgrp() }.cast_unsigned());
        assert_eq!(found.session, unsafe { getsid(0) }.cast_unsigned());
        assert_eq!(found.name.as_bytes(), &name[..name.len().min(15)]);
        assert_eq!(current_folder(id), Some(folder.0.clone()));
        assert_eq!(
            fs::canonicalize(executable(id).unwrap()).unwrap(),
            fs::canonicalize(&program).unwrap()
        );
        let strings = strings(id).unwrap();
        assert_eq!(
            strings.arguments,
            [program.as_os_str().as_bytes(), b"--exact", CHILD_TEST.as_bytes()]
        );
        let variable = format!("{CHILD}=yes").into_bytes();
        assert!(strings.environment.contains(&variable));
    }

    #[test]
    fn tells_the_session_of_a_process_that_leads_its_own() {
        let folder = TemporaryDir::new();
        let mut command = child(&folder);
        unsafe {
            command.pre_exec(|| {
                if setsid() < 0 {
                    return Err(io::Error::last_os_error());
                }
                Ok(())
            });
        }
        let waiting = Waiting(command.spawn().unwrap());
        let id = waiting.0.id();

        let found = process(id).unwrap();

        assert_eq!((found.session, found.group), (id, id));
    }

    #[test]
    fn leaves_out_a_process_that_has_ended() {
        let folder = TemporaryDir::new();
        let mut waiting = Waiting(child(&folder).spawn().unwrap());
        let id = waiting.0.id();

        // Sin `wait`, se queda como zombi.
        waiting.0.kill().unwrap();
        let deadline = Instant::now() + Duration::from_secs(5);
        while process(id).is_some() && Instant::now() < deadline {
            thread::sleep(Duration::from_millis(20));
        }

        assert!(running().iter().all(|process| process.id != id));
        waiting.0.wait().unwrap();
        assert!(process(id).is_none());
    }

    #[test]
    fn lists_the_processes_of_other_users() {
        let first = running().into_iter().find(|process| process.id == 1).unwrap();

        assert_eq!((first.parent, first.name.as_str()), (0, "launchd"));
    }

    #[test]
    fn separates_the_arguments_from_the_environment() {
        let mut bytes = 2_i32.to_ne_bytes().to_vec();
        bytes.extend(b"/bin/program\0\0\0\0program\0\0A=1\0B=2\0\0ptr_munge=\0");

        let strings = parse(&bytes).unwrap();

        assert_eq!(strings.arguments, [&b"program"[..], b""]);
        assert_eq!(strings.environment, [&b"A=1"[..], b"B=2"]);
    }
}
