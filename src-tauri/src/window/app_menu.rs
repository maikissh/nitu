use serde::Deserialize;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{App, AppHandle, Emitter, Wry};

use crate::system::failure::Failure;
use crate::window::tray;

const ABOUT_EVENT: &str = "about-requested";
const SETTINGS_EVENT: &str = "settings-requested";
const ABOUT: &str = "app-about";
const SETTINGS: &str = "app-settings";
const QUIT: &str = "app-quit";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MenuTexts {
    about: String,
    settings: String,
    hide: String,
    quit: String,
    edit: String,
    undo: String,
    cut: String,
    copy: String,
    paste: String,
    select_all: String,
    window: String,
    minimize: String,
    zoom: String,
}

impl MenuTexts {
    fn english(name: &str) -> Self {
        Self {
            about: format!("About {name}"),
            settings: "Settings…".to_owned(),
            hide: format!("Hide {name}"),
            quit: format!("Quit {name}"),
            edit: "Edit".to_owned(),
            undo: "Undo".to_owned(),
            cut: "Cut".to_owned(),
            copy: "Copy".to_owned(),
            paste: "Paste".to_owned(),
            select_all: "Select All".to_owned(),
            window: "Window".to_owned(),
            minimize: "Minimize".to_owned(),
            zoom: "Zoom".to_owned(),
        }
    }
}

#[tauri::command]
pub fn set_app_menu(app: AppHandle, texts: MenuTexts) -> Result<(), Failure> {
    if !cfg!(target_os = "macos") {
        return Ok(());
    }
    menu(&app, texts)
        .and_then(|menu| app.set_menu(menu))
        .map(drop)
        .map_err(Failure::system)
}

fn menu(app: &AppHandle, texts: MenuTexts) -> tauri::Result<Menu<Wry>> {
    // Sin Cmd+W, que lo atiende Nitu, ni atajos que la persona pueda cambiar.
    let application = Submenu::with_items(
        app,
        &app.package_info().name,
        true,
        &[
            &MenuItem::with_id(app, ABOUT, texts.about, true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, SETTINGS, texts.settings, true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::hide(app, Some(&texts.hide))?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, QUIT, texts.quit, true, Some("Cmd+Q"))?,
        ],
    )?;
    let edit = Submenu::with_items(
        app,
        texts.edit,
        true,
        &[
            &PredefinedMenuItem::undo(app, Some(&texts.undo))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::cut(app, Some(&texts.cut))?,
            &PredefinedMenuItem::copy(app, Some(&texts.copy))?,
            &PredefinedMenuItem::paste(app, Some(&texts.paste))?,
            &PredefinedMenuItem::select_all(app, Some(&texts.select_all))?,
        ],
    )?;
    let window = Submenu::with_items(
        app,
        texts.window,
        true,
        &[
            &PredefinedMenuItem::minimize(app, Some(&texts.minimize))?,
            &PredefinedMenuItem::maximize(app, Some(&texts.zoom))?,
        ],
    )?;
    Menu::with_items(app, &[&application, &edit, &window])
}

fn open(app: &AppHandle, event: &str) {
    tray::show_window(app);
    let _ = app.emit(event, ());
}

pub fn create(app: &App) -> tauri::Result<()> {
    let texts = MenuTexts::english(&app.package_info().name);
    app.set_menu(menu(app.handle(), texts)?)?;
    app.on_menu_event(|app, event| {
        if event.id() == ABOUT {
            open(app, ABOUT_EVENT);
        } else if event.id() == SETTINGS {
            open(app, SETTINGS_EVENT);
        } else if event.id() == QUIT {
            let _ = tray::request_quit(app);
        }
    });
    Ok(())
}
