use std::thread;

use tauri::image::Image;
use tauri::menu::{IconMenuItem, Menu, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{App, AppHandle, Emitter};

use crate::window_front;

const ID: &str = "main";
const QUIT_EVENT: &str = "quit-requested";
const SHOW: &str = "show";
const QUIT: &str = "quit";
const ICON_SIZE: u32 = 16;
const SHOW_ICON: &[u8] = include_bytes!("../icons/menu/open.rgba");
const QUIT_ICON: &[u8] = include_bytes!("../icons/menu/quit.rgba");

#[tauri::command]
pub fn has_tray(app: AppHandle) -> bool {
    app.tray_by_id(ID).is_some()
}

pub fn create(app: &App) -> tauri::Result<()> {
    let name = app.package_info().name.clone();
    let item = |id: &str, text: String, icon: &'static [u8]| {
        let icon = Image::new(icon, ICON_SIZE, ICON_SIZE);
        IconMenuItem::with_id(app, id, text, true, Some(icon), None::<&str>)
    };
    let show = item(SHOW, format!("Abrir {name}"), SHOW_ICON)?;
    let quit = item(QUIT, format!("Cerrar {name}"), QUIT_ICON)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let mut tray = TrayIconBuilder::with_id(ID)
        .tooltip(&name)
        .menu(&Menu::with_items(app, &[&show, &separator, &quit])?)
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
