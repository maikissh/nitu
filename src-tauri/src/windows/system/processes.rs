use std::ffi::c_void;
use std::mem;
use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle, RawHandle};
use std::os::windows::process::CommandExt;
use std::process::{Child, Command};
use std::ptr;
use std::thread;
use std::time::{Duration, Instant};

use crate::windows::system::job::Job;

const NO_WINDOW: u32 = 0x0800_0000;
const END_LIMIT: Duration = Duration::from_secs(2);
const END_STEP: Duration = Duration::from_millis(20);
const SNAPSHOT_PROCESSES: u32 = 2;
const TERMINATE: u32 = 0x0001;
const QUERY_LIMITED: u32 = 0x1000;
const COMMAND_LINE_CLASS: u32 = 60;
const MAX_COMMAND_LENGTH: usize = 1024;
const SHELLS: [&str; 4] = ["cmd.exe", "powershell.exe", "pwsh.exe", "bash.exe"];
const CONSOLE_HOST: &str = "conhost.exe";

#[repr(C)]
struct ProcessEntry {
    size: u32,
    usage: u32,
    id: u32,
    default_heap: usize,
    module: u32,
    threads: u32,
    parent: u32,
    priority: i32,
    flags: u32,
    name: [u16; 260],
}

#[repr(C)]
struct UnicodeString {
    length: u16,
    maximum: u16,
    buffer: *const u16,
}

struct Process {
    id: u32,
    parent: u32,
    created: u64,
    name: String,
}

unsafe extern "system" {
    fn CreateToolhelp32Snapshot(flags: u32, process: u32) -> RawHandle;
    fn Process32FirstW(snapshot: RawHandle, entry: *mut ProcessEntry) -> i32;
    fn Process32NextW(snapshot: RawHandle, entry: *mut ProcessEntry) -> i32;
    fn OpenProcess(access: u32, inherit: i32, id: u32) -> RawHandle;
    fn GetProcessTimes(
        process: RawHandle,
        created: *mut u64,
        exited: *mut u64,
        kernel: *mut u64,
        user: *mut u64,
    ) -> i32;
    fn TerminateProcess(process: RawHandle, code: u32) -> i32;
}

#[link(name = "ntdll")]
unsafe extern "system" {
    fn NtQueryInformationProcess(
        process: RawHandle,
        class: u32,
        data: *mut c_void,
        size: u32,
        needed: *mut u32,
    ) -> i32;
}

pub fn in_own_group(command: &mut Command) {
    command.creation_flags(NO_WINDOW);
}

pub fn kill_tree(mut child: Child, job: Option<Job>) {
    if let Some(job) = &job {
        job.end();
    }
    let _ = child.kill();
    let _ = child.wait();
    if let Some(job) = &job {
        wait_until_empty(job);
    }
}

pub fn wait_until_empty(job: &Job) {
    let deadline = Instant::now() + END_LIMIT;
    while !job.is_empty() && Instant::now() < deadline {
        thread::sleep(END_STEP);
    }
}

pub fn tree(leader: u32) -> Vec<u32> {
    descendants(&running(), leader)
}

pub fn foreground(shell: u32) -> Option<u32> {
    newest_program(&running(), shell)
}

pub fn command_line(process: u32) -> Option<String> {
    let process = open(process, QUERY_LIMITED)?;
    let handle = process.as_raw_handle();
    let mut needed = 0;
    unsafe {
        NtQueryInformationProcess(handle, COMMAND_LINE_CLASS, ptr::null_mut(), 0, &mut needed);
    }
    let mut buffer = vec![0_u64; (needed as usize).div_ceil(mem::size_of::<u64>())];
    if buffer.len() * mem::size_of::<u64>() < mem::size_of::<UnicodeString>() {
        return None;
    }
    let status = unsafe {
        NtQueryInformationProcess(
            handle,
            COMMAND_LINE_CLASS,
            buffer.as_mut_ptr().cast(),
            needed,
            &mut needed,
        )
    };
    if status < 0 {
        return None;
    }
    let text = unsafe { &*buffer.as_ptr().cast::<UnicodeString>() };
    if text.buffer.is_null() {
        return None;
    }
    let length = usize::from(text.length) / mem::size_of::<u16>();
    let line = String::from_utf16_lossy(unsafe { std::slice::from_raw_parts(text.buffer, length) });
    (!line.is_empty()).then(|| line.chars().take(MAX_COMMAND_LENGTH).collect())
}

pub fn kill(process: u32) {
    if let Some(process) = open(process, TERMINATE) {
        unsafe { TerminateProcess(process.as_raw_handle(), 1) };
    }
}

fn open(process: u32, access: u32) -> Option<OwnedHandle> {
    let handle = unsafe { OpenProcess(access, 0, process) };
    (!handle.is_null()).then(|| unsafe { OwnedHandle::from_raw_handle(handle) })
}

fn created(process: u32) -> Option<u64> {
    let process = open(process, QUERY_LIMITED)?;
    let (mut created, mut exited, mut kernel, mut user) = (0, 0, 0, 0);
    let read = unsafe {
        GetProcessTimes(
            process.as_raw_handle(),
            &mut created,
            &mut exited,
            &mut kernel,
            &mut user,
        )
    };
    (read != 0).then_some(created)
}

fn running() -> Vec<Process> {
    let snapshot = unsafe { CreateToolhelp32Snapshot(SNAPSHOT_PROCESSES, 0) };
    if snapshot.is_null() || snapshot as isize == -1 {
        return Vec::new();
    }
    let snapshot = unsafe { OwnedHandle::from_raw_handle(snapshot) };
    let mut entry: ProcessEntry = unsafe { mem::zeroed() };
    entry.size = mem::size_of::<ProcessEntry>() as u32;
    let mut processes = Vec::new();
    let mut found = unsafe { Process32FirstW(snapshot.as_raw_handle(), &mut entry) };
    while found != 0 {
        if let Some(created) = created(entry.id) {
            let end = entry.name.iter().position(|&unit| unit == 0);
            processes.push(Process {
                id: entry.id,
                parent: entry.parent,
                created,
                name: String::from_utf16_lossy(&entry.name[..end.unwrap_or(entry.name.len())]),
            });
        }
        found = unsafe { Process32NextW(snapshot.as_raw_handle(), &mut entry) };
    }
    processes
}

fn children<'a>(
    processes: &'a [Process],
    parent: &'a Process,
) -> impl Iterator<Item = &'a Process> {
    processes.iter().filter(move |child| {
        child.parent == parent.id && child.id != parent.id && child.created >= parent.created
    })
}

fn descendants(processes: &[Process], leader: u32) -> Vec<u32> {
    let mut tree: Vec<&Process> = processes.iter().filter(|process| process.id == leader).collect();
    let mut next = 0;
    while next < tree.len() {
        for child in children(processes, tree[next]) {
            if tree.iter().all(|known| known.id != child.id) {
                tree.push(child);
            }
        }
        next += 1;
    }
    tree.into_iter().map(|process| process.id).collect()
}

fn newest_program(processes: &[Process], shell: u32) -> Option<u32> {
    let mut current = processes.iter().find(|process| process.id == shell)?;
    while let Some(child) = children(processes, current)
        .filter(|child| !child.name.eq_ignore_ascii_case(CONSOLE_HOST))
        .max_by_key(|child| child.created)
    {
        current = child;
        if !SHELLS.iter().any(|shell| child.name.eq_ignore_ascii_case(shell)) {
            break;
        }
    }
    (current.id != shell).then_some(current.id)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn process(id: u32, parent: u32, created: u64, name: &str) -> Process {
        Process {
            id,
            parent,
            created,
            name: name.into(),
        }
    }

    #[test]
    fn leaves_out_an_older_process_that_names_a_reused_parent() {
        let processes = [
            process(10, 1, 100, "powershell.exe"),
            process(11, 10, 110, "node.exe"),
            process(12, 11, 120, "ping.exe"),
            process(13, 10, 50, "old.exe"),
        ];

        assert_eq!(descendants(&processes, 10), [10, 11, 12]);
        assert!(descendants(&processes, 99).is_empty());
    }

    #[test]
    fn takes_the_newest_program_of_a_shell_through_other_shells() {
        let mut processes = vec![
            process(10, 1, 100, "powershell.exe"),
            process(11, 10, 110, "server.exe"),
        ];
        assert_eq!(newest_program(&processes, 10), Some(11));

        processes.push(process(12, 10, 120, "cmd.exe"));
        processes.push(process(13, 12, 130, "conhost.exe"));
        processes.push(process(14, 12, 125, "node.exe"));
        processes.push(process(15, 14, 140, "child.exe"));

        assert_eq!(newest_program(&processes, 10), Some(14));
        assert_eq!(newest_program(&processes[..1], 10), None);
    }

    #[test]
    fn reads_the_command_line_of_a_process() {
        let mut command = Command::new("ping");
        command.args(["-n", "30", "127.0.0.1"]);
        command.stdout(std::process::Stdio::null());
        in_own_group(&mut command);
        let child = command.spawn().unwrap();

        let line = command_line(child.id()).unwrap();
        kill_tree(child, None);

        assert!(line.contains("-n 30 127.0.0.1"), "{line}");
    }
}
