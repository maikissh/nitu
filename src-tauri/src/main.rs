#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    if std::env::args().nth(1).as_deref() == Some(nitu_lib::agents::hook_messenger::ARGUMENT) {
        nitu_lib::agents::hook_messenger::run();
        return;
    }
    nitu_lib::run()
}
