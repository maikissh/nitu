use std::env;
use std::io::{self, Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::sync::mpsc::channel;
use std::thread;
use std::time::Duration;

pub const ARGUMENT: &str = "--nitu-hook";
pub const PROGRAM: &str = "NITU_HOOK_PROGRAM";
pub const ADDRESS: &str = "NITU_HOOK_ADDRESS";
pub const AUTH: &str = "NITU_HOOK_CODE";
pub const AGENT: &str = "NITU_HOOK_AGENT";

const MAX_INPUT: u64 = 64 * 1024 * 1024;
const DEADLINE: Duration = Duration::from_millis(1500);

pub fn run() {
    deliver(env::var(ADDRESS).ok(), env::var(AUTH).ok(), io::stdin());
}

pub fn program() -> io::Result<PathBuf> {
    let current = env::current_exe()?;
    let image = env::var_os("APPIMAGE").filter(|_| {
        env::var_os("APPDIR").is_some_and(|folder| current.starts_with(folder))
    });
    Ok(image.map_or(current, PathBuf::from))
}

fn deliver(address: Option<String>, key: Option<String>, input: impl Read + Send + 'static) {
    let (Some(address), Some(key)) = (address, key) else {
        return;
    };
    let (done, finished) = channel();
    thread::spawn(move || {
        let _ = post(&address, &key, input);
        let _ = done.send(());
    });
    let _ = finished.recv_timeout(DEADLINE);
}

fn post(address: &str, key: &str, input: impl Read) -> Option<()> {
    let (host, path) = address.split_once('/')?;
    let host: SocketAddr = host.parse().ok()?;
    if !host.ip().is_loopback() {
        return None;
    }
    let mut body = Vec::new();
    input.take(MAX_INPUT).read_to_end(&mut body).ok()?;
    let mut stream = TcpStream::connect_timeout(&host, DEADLINE).ok()?;
    stream.set_write_timeout(Some(DEADLINE)).ok()?;
    stream.set_read_timeout(Some(DEADLINE)).ok()?;
    write!(
        stream,
        "POST /{path} HTTP/1.1\r\nHost: {host}\r\nAuthorization: Bearer {key}\r\nContent-Length: {}\r\n\r\n",
        body.len()
    )
    .ok()?;
    stream.write_all(&body).ok()?;
    let _answered = stream.read(&mut [0; 16]).ok()?;
    Some(())
}

#[cfg(test)]
mod tests {
    use std::io::Cursor;
    use std::net::{Ipv4Addr, TcpListener};
    use std::time::Instant;

    use tauri::ipc::{Channel, InvokeResponseBody};

    use super::*;
    use crate::agents::agent_hooks::Hooks;
    use crate::system::temporary_dir::TemporaryDir;

    struct Unreadable;

    impl Read for Unreadable {
        fn read(&mut self, _: &mut [u8]) -> io::Result<usize> {
            panic!("nothing is read outside Nitu");
        }
    }

    #[test]
    fn delivers_the_notice_to_the_launch_of_its_terminal() {
        let dir = TemporaryDir::new();
        let hooks = Hooks::default();
        let (sender, received) = channel();
        let events = Channel::new(move |body| {
            if let InvokeResponseBody::Json(json) = body {
                let _ = sender.send(json);
            }
            Ok(())
        });
        let (env, _) = hooks.listen(&dir.0, &dir.0, events).unwrap();
        let value = |name: &str| env.iter().find(|(key, _)| key == name).map(|(_, value)| value.clone());
        let body = r#"{"hook_event_name":"Stop","session_id":"s1"}"#;

        deliver(value(ADDRESS), value(AUTH), Cursor::new(body));

        let event = received.try_recv().unwrap();
        assert!(event.contains(r#""name":"Stop""#) && event.contains(r#""sessionId":"s1""#));
        hooks.clean_up();
    }

    #[test]
    fn ends_soon_when_nitu_does_not_answer() {
        let silent = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        let address = format!("{}/hook/1", silent.local_addr().unwrap());
        let ends_soon = |address: String| {
            let started = Instant::now();
            deliver(Some(address), Some("k".into()), Cursor::new("{}"));
            assert!(started.elapsed() < Duration::from_secs(2));
        };

        ends_soon(address);
        drop(silent);
        ends_soon("127.0.0.1:1/hook/1".into());
    }

    #[test]
    fn does_nothing_outside_a_terminal_of_nitu() {
        let started = Instant::now();

        deliver(None, None, Unreadable);
        deliver(Some("127.0.0.1:1/hook/1".into()), None, Unreadable);

        assert!(started.elapsed() < Duration::from_millis(100));
    }
}
