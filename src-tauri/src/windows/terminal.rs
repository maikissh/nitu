use std::sync::Mutex;

use portable_pty::{ChildKiller, MasterPty};

pub fn hang_up(master: &Mutex<Option<Box<dyn MasterPty + Send>>>) {
    let master = master.lock().unwrap().take();
    drop(master);
}

pub fn kill(killer: &Mutex<Box<dyn ChildKiller + Send + Sync>>) {
    let _ = killer.lock().unwrap().kill();
}
