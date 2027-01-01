use super::*;

pub fn user_shell() -> String {
    #[cfg(windows)]
    return crate::windows::terminals::shell::find(&crate::system::programs::user_path());
    #[cfg(not(windows))]
    choose_shell(account_shell(), std::env::var("SHELL").ok(), cfg!(target_os = "macos"))
}

#[cfg(any(not(windows), test))]
pub(super) fn choose_shell(account: Option<String>, variable: Option<String>, macos: bool) -> String {
    let (sources, last) = if macos {
        ([variable, account], "/bin/zsh")
    } else {
        ([account, variable], "/bin/sh")
    };
    sources
        .into_iter()
        .flatten()
        .find(|shell| !shell.is_empty())
        .unwrap_or_else(|| last.into())
}

#[cfg(any(not(windows), test))]
pub(super) fn login_arguments(shell: &str, macos: bool) -> Option<&'static str> {
    const WITH_LOGIN: [&str; 11] = [
        "bash", "csh", "dash", "fish", "ksh", "nu", "pwsh", "sh", "tcsh", "xonsh", "zsh",
    ];
    let name = Path::new(shell).file_name()?.to_str()?;
    (macos && WITH_LOGIN.contains(&name)).then_some("-l")
}

#[cfg(any(target_os = "linux", target_os = "macos"))]
pub(super) fn account_shell() -> Option<String> {
    use std::ffi::{CStr, c_char};

    #[repr(C)]
    struct Account {
        name: *const c_char,
        password: *const c_char,
        uid: u32,
        gid: u32,
        #[cfg(target_os = "macos")]
        change: std::ffi::c_long,
        #[cfg(target_os = "macos")]
        class: *const c_char,
        comment: *const c_char,
        home: *const c_char,
        shell: *const c_char,
        #[cfg(target_os = "macos")]
        expire: std::ffi::c_long,
    }

    unsafe extern "C" {
        fn getuid() -> u32;
        fn getpwuid_r(
            uid: u32,
            account: *mut Account,
            buffer: *mut c_char,
            length: usize,
            result: *mut *mut Account,
        ) -> i32;
    }

    let mut account = std::mem::MaybeUninit::<Account>::uninit();
    let mut buffer = vec![0 as c_char; 16 * 1024];
    let mut result = std::ptr::null_mut();
    let status = unsafe {
        getpwuid_r(
            getuid(),
            account.as_mut_ptr(),
            buffer.as_mut_ptr(),
            buffer.len(),
            &mut result,
        )
    };
    if status != 0 || result.is_null() {
        return None;
    }
    let shell = unsafe { (*result).shell };
    if shell.is_null() {
        return None;
    }
    unsafe { CStr::from_ptr(shell) }
        .to_str()
        .ok()
        .map(str::to_owned)
}

#[cfg(not(any(target_os = "linux", target_os = "macos", windows)))]
pub(super) fn account_shell() -> Option<String> {
    None
}

pub(super) fn inherited_agent_variables() -> Vec<String> {
    if std::env::var_os("CLAUDECODE").is_none() {
        return Vec::new();
    }
    std::env::vars_os()
        .filter_map(|(name, _)| name.into_string().ok())
        .filter(|name| is_session_variable(name))
        .collect()
}

pub(super) fn is_session_variable(name: &str) -> bool {
    let session = name.starts_with("CLAUDE_CODE_")
        && !name.starts_with("CLAUDE_CODE_USE_")
        && name != "CLAUDE_CODE_OAUTH_TOKEN";
    session || ["CLAUDECODE", "CLAUDE_PID", "CLAUDE_EFFORT", "AI_AGENT"].contains(&name)
}
