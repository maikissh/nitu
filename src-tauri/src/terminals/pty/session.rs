use super::*;

pub(super) struct Session {
    pub(super) pid: u32,
    pub(super) cwd: PathBuf,
    pub(super) master: Mutex<Option<Box<dyn MasterPty + Send>>>,
    pub(super) input: Mutex<Option<Sender<Vec<u8>>>>,
    pub(super) pending_input: Arc<AtomicUsize>,
    #[cfg_attr(unix, allow(dead_code))]
    pub(super) killer: Mutex<Box<dyn ChildKiller + Send + Sync>>,
    pub(super) flow: Flow,
    #[cfg(windows)]
    pub(super) job: Option<crate::windows::system::job::Job>,
    #[cfg(windows)]
    pub(super) folder: Mutex<crate::windows::terminals::shell::FolderReader>,
    pub(super) done: Flag,
}

pub(super) fn close_together(sessions: Vec<Arc<Session>>) {
    thread::scope(|scope| {
        for session in &sessions {
            scope.spawn(|| session.close());
        }
    });
}

impl Session {
    #[cfg(any(target_os = "linux", target_os = "macos"))]
    pub(super) fn state(&self) -> State {
        let foreground = self
            .master
            .lock()
            .unwrap()
            .as_ref()
            .and_then(|master| master.process_group_leader());
        State {
            busy: foreground.map(|group| group.cast_unsigned() != self.pid),
            program: foreground
                .filter(|group| group.cast_unsigned() != self.pid)
                .and_then(command_line),
            folder: folder_use::current_folder(self.pid).filter(|folder| folder.is_dir()),
        }
    }

    #[cfg(windows)]
    pub(super) fn state(&self) -> State {
        let running = crate::windows::system::processes::foreground(self.pid);
        State {
            busy: Some(running.is_some()),
            program: running.and_then(crate::windows::system::processes::command_line),
            folder: self.told_folder().filter(|folder| folder.is_dir()),
        }
    }

    #[cfg(windows)]
    pub(super) fn told_folder(&self) -> Option<PathBuf> {
        self.folder.lock().unwrap().folder().map(Path::to_path_buf)
    }

    #[cfg(not(windows))]
    pub(super) fn told_folder(&self) -> Option<PathBuf> {
        None
    }

    #[cfg(windows)]
    pub(super) fn watching_folder(
        self: Arc<Self>,
        mut sink: impl FnMut(Output),
    ) -> impl FnMut(Output) {
        move |message| {
            if let Output::Data(bytes) = &message {
                self.folder.lock().unwrap().read(bytes);
            }
            sink(message);
        }
    }

    #[cfg(not(any(target_os = "linux", target_os = "macos", windows)))]
    pub(super) fn state(&self) -> State {
        State {
            busy: None,
            program: None,
            folder: None,
        }
    }

    pub(super) fn close(&self) -> Result<(), Failure> {
        self.flow.close();
        self.hang_up();
        if self.done.wait(CLOSE_GRACE) {
            return Ok(());
        }
        self.kill();
        if self.done.wait(CLOSE_GRACE * 2) {
            Ok(())
        } else {
            Err(Failure::ProcessNotEnded)
        }
    }

    #[cfg(unix)]
    pub(super) fn hang_up(&self) {
        unix::signal_session(self.pid, unix::SIGHUP);
        unix::signal_session(self.pid, unix::SIGCONT);
    }

    #[cfg(unix)]
    pub(super) fn kill(&self) {
        unix::signal_session(self.pid, unix::SIGKILL);
    }

    #[cfg(windows)]
    pub(super) fn hang_up(&self) {
        crate::windows::terminals::terminal::hang_up(&self.master);
    }

    #[cfg(windows)]
    pub(super) fn kill(&self) {
        crate::windows::terminals::terminal::kill(self.job.as_ref(), &self.killer);
    }

    pub(super) fn clean_up(&self) {
        #[cfg(unix)]
        {
            self.hang_up();
            let deadline = Instant::now() + CLOSE_GRACE / 2;
            while unix::is_alive(self.pid) && Instant::now() < deadline {
                thread::sleep(Duration::from_millis(20));
            }
            self.kill();
        }
        let master = self.master.lock().unwrap().take();
        drop(master);
        #[cfg(windows)]
        crate::windows::terminals::terminal::end_left_over(self.job.as_ref(), CLOSE_GRACE / 2);
        self.input.lock().unwrap().take();
    }
}

pub(super) fn size(cols: u16, rows: u16) -> PtySize {
    PtySize {
        cols: cols.max(2),
        rows: rows.max(1),
        pixel_width: 0,
        pixel_height: 0,
    }
}

pub(super) fn write_input(mut writer: Box<dyn Write + Send>, keys: Receiver<Vec<u8>>, pending: &AtomicUsize) {
    for data in keys {
        if writer.write_all(&data).and_then(|()| writer.flush()).is_err() {
            break;
        }
        pending.fetch_sub(data.len(), Ordering::SeqCst);
    }
}

pub(super) fn read_output(mut reader: Box<dyn Read + Send>, output: SyncSender<Output>, status: &ReaderStatus) {
    let mut buffer = vec![0; READ_SIZE];
    loop {
        status.waiting.store(true, Ordering::SeqCst);
        let read = reader.read(&mut buffer);
        status.waiting.store(false, Ordering::SeqCst);
        match read {
            Ok(0) => break,
            Ok(length) => {
                status.reads.fetch_add(1, Ordering::SeqCst);
                if output.send(Output::Data(buffer[..length].to_vec())).is_err() {
                    break;
                }
            }
            Err(error) if error.kind() == std::io::ErrorKind::Interrupted => {}
            Err(_) => break,
        }
    }
    status.finished.store(true, Ordering::SeqCst);
}

pub(super) fn send_output(queue: Receiver<Output>, flow: &Flow, mut sink: impl FnMut(Output)) {
    while let Ok(first) = queue.recv() {
        let mut exit = None;
        match first {
            Output::Exit(code) => exit = Some(code),
            Output::Data(mut block) => {
                let deadline = Instant::now() + COALESCE;
                while block.len() < BLOCK_SIZE && exit.is_none() {
                    let left = deadline.saturating_duration_since(Instant::now());
                    match queue.recv_timeout(left) {
                        Ok(Output::Data(more)) => block.extend(more),
                        Ok(Output::Exit(code)) => exit = Some(code),
                        Err(_) => break,
                    }
                }
                if flow.reserve(block.len()) {
                    sink(Output::Data(block));
                }
            }
        }
        if let Some(code) = exit {
            if !flow.muted.load(Ordering::SeqCst) {
                sink(Output::Exit(code));
            }
            break;
        }
    }
}
