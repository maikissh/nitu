use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::{Duration, Instant};

use crate::windows::system::job::Job;
use crate::windows::system::processes::wait_until_empty;

const STEP: Duration = Duration::from_millis(50);

static RUNNING: Mutex<Vec<(String, Job)>> = Mutex::new(Vec::new());

fn running() -> MutexGuard<'static, Vec<(String, Job)>> {
    let mut running = RUNNING.lock().unwrap_or_else(PoisonError::into_inner);
    running.retain(|(_, job)| !job.is_empty());
    running
}

pub fn remember(marker: &str, job: Job) {
    running().push((marker.to_owned(), job));
}

pub fn end(matches: impl Fn(&str) -> bool) {
    for (marker, job) in running().iter() {
        if matches(marker) {
            job.end();
            wait_until_empty(job);
        }
    }
}

pub fn wait_or_end(matches: impl Fn(&str) -> bool, grace: Duration) {
    let deadline = Instant::now() + grace;
    while running().iter().any(|(marker, _)| matches(marker)) {
        if Instant::now() >= deadline {
            end(matches);
            return;
        }
        thread::sleep(STEP);
    }
}
