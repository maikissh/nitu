use std::thread;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{App, AppHandle, Emitter};

use crate::window_front;

const ID: &str = "main";
const QUIT_EVENT: &str = "quit-requested";
const SHOW: &str = "show";
const QUIT: &str = "quit";

#[tauri::command]
pub fn has_tray(app: AppHandle) -> bool {
    app.tray_by_id(ID).is_some()
}

pub fn create(app: &App) -> tauri::Result<()> {
    let name = app.package_info().name.clone();
    let show = MenuItem::with_id(app, SHOW, format!("Abrir {name}"), true, None::<&str>)?;
    let quit = MenuItem::with_id(app, QUIT, format!("Cerrar {name}"), true, None::<&str>)?;
    let mut tray = TrayIconBuilder::with_id(ID)
        .tooltip(&name)
        .menu(&Menu::with_items(app, &[&show, &quit])?)
        .on_menu_event(|app, event| {
            if event.id() == SHOW {
                let app = app.clone();
                thread::spawn(move || window_front::bring_to_front(&app, Vec::new(), String::new()));
            } else if event.id() == QUIT {
                let _ = app.emit(QUIT_EVENT, ());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}
