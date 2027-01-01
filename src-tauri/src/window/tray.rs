use std::thread;

use serde::Deserialize;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{App, AppHandle, Emitter, Wry};

use crate::system::failure::Failure;
use crate::window::window_front;

const ID: &str = "main";
const QUIT_EVENT: &str = "quit-requested";
const UPDATE_EVENT: &str = "update-check-requested";
const SHOW: &str = "show";
const CHECK: &str = "check-updates";
const QUIT: &str = "quit";
const TRAY_ICON_SIZE: u32 = 66;
const MARGIN: u32 = 9;
// El hueco de Windows es tan pequeño que el margen dejaría el logo diminuto.
const TRIM: u32 = if cfg!(windows) { MARGIN } else { 0 };
const NORMAL_ICON: &[u8] = include_bytes!("../../icons/tray/normal.rgba");
const LOGO_WHITE_ICON: &[u8] = include_bytes!("../../icons/tray/logo-white.rgba");
const LOGO_GREEN_ICON: &[u8] = include_bytes!("../../icons/tray/logo-green.rgba");

#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum TrayIcon {
    Normal,
    LogoWhite,
    LogoGreen,
}

impl TrayIcon {
    fn image(self) -> Image<'static> {
        let pixels = match self {
            Self::Normal => NORMAL_ICON,
            Self::LogoWhite => LOGO_WHITE_ICON,
            Self::LogoGreen => LOGO_GREEN_ICON,
        };
        let side = TRAY_ICON_SIZE - 2 * TRIM;
        let kept = TRIM as usize * 4..(TRIM + side) as usize * 4;
        let trimmed = pixels
            .chunks_exact(TRAY_ICON_SIZE as usize * 4)
            .skip(TRIM as usize)
            .take(side as usize)
            .flat_map(|row| &row[kept.clone()])
            .copied()
            .collect();
        Image::new_owned(trimmed, side, side)
    }
}

#[tauri::command]
pub fn has_tray(app: AppHandle) -> bool {
    app.tray_by_id(ID).is_some()
}

#[tauri::command]
pub fn set_tray_icon(app: AppHandle, icon: TrayIcon) -> Result<(), Failure> {
    let Some(tray) = app.tray_by_id(ID) else {
        return Ok(());
    };
    tray.set_icon(Some(icon.image())).map_err(Failure::system)
}

#[tauri::command]
pub fn set_tray_menu(
    app: AppHandle,
    show: String,
    check: String,
    quit: String,
) -> Result<(), Failure> {
    let Some(tray) = app.tray_by_id(ID) else {
        return Ok(());
    };
    menu(&app, show, check, quit)
        .and_then(|menu| tray.set_menu(Some(menu)))
        .map_err(Failure::system)
}

fn menu(
    app: &AppHandle,
    show: String,
    check: String,
    quit: String,
) -> tauri::Result<Menu<Wry>> {
    let show = MenuItem::with_id(app, SHOW, show, true, None::<&str>)?;
    let check = MenuItem::with_id(app, CHECK, check, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, QUIT, quit, true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    Menu::with_items(app, &[&show, &separator, &check, &quit])
}

pub fn request_quit(app: &AppHandle) -> tauri::Result<()> {
    app.emit(QUIT_EVENT, ())
}

pub fn show_window(app: &AppHandle) {
    let app = app.clone();
    thread::spawn(move || window_front::bring_to_front(&app, Vec::new(), String::new()));
}

pub fn create(app: &App) -> tauri::Result<()> {
    let name = app.package_info().name.clone();
    let mut tray = TrayIconBuilder::with_id(ID)
        .tooltip(&name)
        .menu(&menu(
            app.handle(),
            format!("Open {name}"),
            "Check for updates".to_owned(),
            format!("Quit {name}"),
        )?)
        .on_menu_event(|app, event| {
            if event.id() == SHOW {
                show_window(app);
            } else if event.id() == CHECK {
                show_window(app);
                let _ = app.emit(UPDATE_EVENT, ());
            } else if event.id() == QUIT {
                let _ = request_quit(app);
            }
        });
    tray = tray.icon(TrayIcon::Normal.image());
    #[cfg(windows)]
    {
        tray = crate::windows::window::tray::open_on_left_click(tray, show_window);
    }
    tray.build(app)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{from_value, json};

    #[test]
    fn accepts_only_the_names_of_the_settings() {
        for (name, icon) in [
            ("normal", TrayIcon::Normal),
            ("logo-white", TrayIcon::LogoWhite),
            ("logo-green", TrayIcon::LogoGreen),
        ] {
            assert_eq!(from_value::<TrayIcon>(json!(name)).unwrap(), icon);
        }
        for value in [json!("LogoWhite"), json!("n-white"), json!(""), json!(null), json!(1)] {
            assert!(from_value::<TrayIcon>(value).is_err());
        }
    }

    #[test]
    fn icons_fill_the_same_centered_square_with_their_own_background() {
        let size = (TRAY_ICON_SIZE - 2 * TRIM) as usize;
        let margin = (MARGIN - TRIM) as usize;
        let drawn = margin..size - margin;
        let background = |icon: TrayIcon| {
            let image = icon.image();
            let pixels = image.rgba();
            assert_eq!((image.width() as usize, image.height() as usize), (size, size));
            assert_eq!(pixels.len(), size * size * 4);
            let visible: Vec<(usize, usize)> = (0..size * size)
                .map(|index| (index % size, index / size))
                .filter(|&(x, y)| pixels[(y * size + x) * 4 + 3] > 0)
                .collect();
            for side in [
                visible.iter().map(|&(x, _)| x).collect::<Vec<_>>(),
                visible.iter().map(|&(_, y)| y).collect(),
            ] {
                assert_eq!(side.iter().min(), Some(&drawn.start), "{icon:?}");
                assert_eq!(side.iter().max(), Some(&(drawn.end - 1)), "{icon:?}");
            }
            let start = (size / 2 * size + margin + 2) * 4;
            pixels[start..start + 3].to_vec()
        };

        assert_eq!(background(TrayIcon::Normal), [0x01, 0x19, 0x0d]);
        assert_eq!(background(TrayIcon::LogoWhite), [255, 255, 255]);
        assert_eq!(background(TrayIcon::LogoGreen), [0x9f, 0xf4, 0xe3]);
    }
}
