use super::*;

#[derive(Default)]
pub(super) struct Flow {
    pub(super) state: Mutex<(usize, bool)>,
    pub(super) changed: Condvar,
    pub(super) muted: AtomicBool,
}

impl Flow {
    pub(super) fn reserve(&self, bytes: usize) -> bool {
        let mut state = self
            .changed
            .wait_while(self.state.lock().unwrap(), |(unacked, closing)| {
                *unacked > MAX_UNACKED && !*closing
            })
            .unwrap();
        state.0 += bytes;
        !state.1
    }

    pub(super) fn ack(&self, bytes: usize) {
        let mut state = self.state.lock().unwrap();
        state.0 = state.0.saturating_sub(bytes);
        self.changed.notify_all();
    }

    pub(super) fn close(&self) {
        self.state.lock().unwrap().1 = true;
        self.changed.notify_all();
    }
}

#[derive(Default)]
pub(super) struct Flag {
    pub(super) set: Mutex<bool>,
    pub(super) changed: Condvar,
}

impl Flag {
    pub(super) fn set(&self) {
        *self.set.lock().unwrap() = true;
        self.changed.notify_all();
    }

    pub(super) fn wait(&self, timeout: Duration) -> bool {
        let (set, _) = self
            .changed
            .wait_timeout_while(self.set.lock().unwrap(), timeout, |set| !*set)
            .unwrap();
        *set
    }
}

#[derive(Default)]
pub(super) struct ReaderStatus {
    pub(super) reads: AtomicUsize,
    pub(super) waiting: AtomicBool,
    pub(super) finished: AtomicBool,
}

impl ReaderStatus {
    pub(super) fn drain(&self) {
        let mut reads = 0;
        let mut quiet = 0;
        while !self.finished.load(Ordering::SeqCst) && quiet < 25 {
            thread::sleep(Duration::from_millis(20));
            let now = self.reads.load(Ordering::SeqCst);
            quiet = if now == reads && self.waiting.load(Ordering::SeqCst) {
                quiet + 1
            } else {
                0
            };
            reads = now;
        }
    }
}
