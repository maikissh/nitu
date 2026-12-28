use std::os::windows::process::CommandExt;
use std::process::{Child, Command};

pub fn in_own_group(command: &mut Command) {
    command.creation_flags(0x0800_0000);
}

pub fn kill_tree(mut child: Child) {
    let mut command = Command::new("taskkill");
    command.args(["/T", "/F", "/PID", &child.id().to_string()]);
    in_own_group(&mut command);
    let _ = command.output();
    let _ = child.kill();
    let _ = child.wait();
}
