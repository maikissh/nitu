use std::ffi::c_void;
use std::io;
use std::mem;
use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle, RawHandle};
use std::ptr;

const BASIC_ACCOUNTING: i32 = 1;
const EXTENDED_LIMITS: i32 = 9;
const KILL_ON_JOB_CLOSE: u32 = 0x2000;
const EXIT_CODE: u32 = 1;

#[repr(C)]
#[derive(Default)]
struct BasicLimits {
    process_time: i64,
    job_time: i64,
    flags: u32,
    minimum_working_set: usize,
    maximum_working_set: usize,
    active_processes: u32,
    affinity: usize,
    priority: u32,
    scheduling: u32,
}

#[repr(C)]
#[derive(Default)]
struct ExtendedLimits {
    basic: BasicLimits,
    io: [u64; 6],
    process_memory: usize,
    job_memory: usize,
    peak_process_memory: usize,
    peak_job_memory: usize,
}

#[repr(C)]
#[derive(Default)]
struct Accounting {
    times: [i64; 4],
    page_faults: u32,
    total: u32,
    active: u32,
    terminated: u32,
}

unsafe extern "system" {
    fn CreateJobObjectW(attributes: *const c_void, name: *const u16) -> RawHandle;
    fn SetInformationJobObject(job: RawHandle, class: i32, data: *const c_void, size: u32) -> i32;
    fn QueryInformationJobObject(
        job: RawHandle,
        class: i32,
        data: *mut c_void,
        size: u32,
        written: *mut u32,
    ) -> i32;
    fn AssignProcessToJobObject(job: RawHandle, process: RawHandle) -> i32;
    fn TerminateJobObject(job: RawHandle, code: u32) -> i32;
}

pub struct Job(OwnedHandle);

impl Job {
    pub fn holding(process: RawHandle) -> io::Result<Self> {
        let handle = unsafe { CreateJobObjectW(ptr::null(), ptr::null()) };
        if handle.is_null() {
            return Err(io::Error::last_os_error());
        }
        let job = Self(unsafe { OwnedHandle::from_raw_handle(handle) });
        let mut limits = ExtendedLimits::default();
        limits.basic.flags = KILL_ON_JOB_CLOSE;
        let limited = unsafe {
            SetInformationJobObject(
                handle,
                EXTENDED_LIMITS,
                (&raw const limits).cast(),
                mem::size_of::<ExtendedLimits>() as u32,
            )
        };
        if limited == 0 || unsafe { AssignProcessToJobObject(handle, process) } == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(job)
    }

    pub fn share(&self) -> Option<Self> {
        self.0.try_clone().ok().map(Self)
    }

    pub fn is_empty(&self) -> bool {
        let mut accounting = Accounting::default();
        let read = unsafe {
            QueryInformationJobObject(
                self.0.as_raw_handle(),
                BASIC_ACCOUNTING,
                (&raw mut accounting).cast(),
                mem::size_of::<Accounting>() as u32,
                ptr::null_mut(),
            )
        };
        read == 0 || accounting.active == 0
    }

    pub fn end(&self) {
        unsafe { TerminateJobObject(self.0.as_raw_handle(), EXIT_CODE) };
    }
}
