mod chat;
mod claude;
mod commands;
mod pty;

use tauri::webview::PageLoadEvent;
use tauri::{Manager, RunEvent};

use chat::Chat;
use claude::Hooks;
use pty::Terminals;

pub fn run() {
    tauri::Builder::default()
        .manage(Terminals::default())
        .manage(Hooks::default())
        .manage(Chat::default())
        .invoke_handler(tauri::generate_handler![
            commands::pty_spawn,
            commands::pty_write,
            commands::pty_resize,
            commands::pty_ack,
            commands::pty_close,
            claude::claude_launch,
            chat::chat_start,
            chat::chat_send,
            chat::chat_stop,
            chat::chat_history,
        ])
        // Al recargar la interfaz se pierden sus terminales y su chat: se cierran.
        .on_page_load(|webview, payload| {
            if payload.event() == PageLoadEvent::Started {
                let terminals = webview.state::<Terminals>().inner().clone();
                let chat = webview.state::<Chat>().inner().clone();
                std::thread::spawn(move || {
                    terminals.close_all();
                    let _ = chat.stop(chat::EXIT_GRACE);
                });
            }
        })
        .build(tauri::generate_context!())
        .expect("error al arrancar la aplicación")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                app.state::<Terminals>().close_all();
                let _ = app.state::<Chat>().stop(chat::EXIT_GRACE);
                app.state::<Hooks>().clean_up();
            }
        });
}
