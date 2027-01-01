use super::*;

#[derive(Default)]
pub(super) struct Running {
    pub(super) cancelled: u64,
    pub(super) child: Option<(u64, Group)>,
}

#[derive(Default)]
pub(super) struct Shared {
    pub(super) turn: Mutex<()>,
    pub(super) running: Mutex<Running>,
    pub(super) user_path: Mutex<Option<String>>,
}

#[derive(Clone, Default)]
pub struct TypeChecks(pub(super) Arc<Shared>);

impl TypeChecks {
    pub(crate) fn node(&self) -> Option<(PathBuf, String)> {
        let kept = lock(&self.0.user_path).clone();
        let found = kept.and_then(|path| programs::find("node", &path).map(|node| (node, path)));
        let found = found.or_else(|| {
            let path = programs::user_path();
            *lock(&self.0.user_path) = Some(path.clone());
            programs::find("node", &path).map(|node| (node, path))
        });
        #[cfg(windows)]
        let found = found.map(|(node, path)| (crate::windows::language::node::real(node, &path), path));
        found
    }

    pub(super) fn run(&self, id: u64, command: &mut Command) -> io::Result<Option<(ExitStatus, String)>> {
        let _turn = lock(&self.0.turn);
        let (output, errors) = {
            let mut running = lock(&self.0.running);
            if id <= running.cancelled {
                return Ok(None);
            }
            command
                .stdin(Stdio::null())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped());
            in_own_group(command);
            let mut child = Group::spawn(command)?;
            let pipes = (child.stdout.take(), child.stderr.take());
            running.child = Some((id, child));
            pipes
        };
        let output = read_in_background(output);
        let errors = read_in_background(errors);
        let status = loop {
            {
                let mut running = lock(&self.0.running);
                let Some((_, child)) = running.child.as_mut() else {
                    return Ok(None);
                };
                if let Some(status) = child.try_wait()? {
                    running.child = None;
                    break status;
                }
            }
            thread::sleep(WAIT_STEP);
        };
        let mut text = output.join().unwrap_or_default();
        text.push_str(&errors.join().unwrap_or_default());
        Ok(Some((status, text)))
    }

    pub(super) fn cancel(&self, id: u64) {
        let mut running = lock(&self.0.running);
        running.cancelled = running.cancelled.max(id);
        if running.child.as_ref().is_some_and(|(current, _)| *current <= id)
            && let Some((_, child)) = running.child.take()
        {
            kill_tree(child);
        }
    }

    pub fn stop(&self) {
        if let Some((_, child)) = lock(&self.0.running).child.take() {
            kill_tree(child);
        }
    }

    pub fn close(&self) {
        self.cancel(u64::MAX);
    }
}

pub(crate) async fn in_background<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, Failure> + Send + 'static,
) -> Result<T, Failure> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| Failure::CheckFailed {
            cause: Box::new(Failure::system(error)),
        })?
}

pub(crate) fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

pub(super) fn read_in_background(pipe: Option<impl Read + Send + 'static>) -> thread::JoinHandle<String> {
    thread::spawn(move || {
        let mut bytes = Vec::new();
        if let Some(mut pipe) = pipe {
            let _ = pipe.read_to_end(&mut bytes);
        }
        String::from_utf8_lossy(&bytes).into_owned()
    })
}

#[cfg(unix)]
pub(crate) fn in_own_group(command: &mut Command) {
    use std::os::unix::process::CommandExt;
    command.process_group(0);
}

pub(crate) struct Group {
    pub(super) child: Child,
    #[cfg(windows)]
    pub(super) job: Option<crate::windows::system::job::Job>,
}

impl Group {
    #[cfg(windows)]
    pub(crate) fn job(&self) -> Option<crate::windows::system::job::Job> {
        self.job.as_ref().and_then(crate::windows::system::job::Job::share)
    }

    pub(crate) fn spawn(command: &mut Command) -> io::Result<Self> {
        let child = command.spawn()?;
        #[cfg(windows)]
        let job = {
            use std::os::windows::io::AsRawHandle;
            crate::windows::system::job::Job::holding(child.as_raw_handle()).ok()
        };
        Ok(Self {
            child,
            #[cfg(windows)]
            job,
        })
    }
}

impl Deref for Group {
    type Target = Child;

    fn deref(&self) -> &Child {
        &self.child
    }
}

impl DerefMut for Group {
    fn deref_mut(&mut self) -> &mut Child {
        &mut self.child
    }
}

#[cfg(windows)]
pub(crate) fn kill_tree(group: Group) {
    crate::windows::system::processes::kill_tree(group.child, group.job);
}

#[cfg(unix)]
pub(crate) fn kill_tree(group: Group) {
    let mut child = group.child;
    unsafe extern "C" {
        fn kill(pid: i32, signal: i32) -> i32;
    }
    const SIGKILL: i32 = 9;
    unsafe { kill(-child.id().cast_signed(), SIGKILL) };
    let _ = child.wait();
}
