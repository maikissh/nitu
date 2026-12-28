use std::thread;

use serde::Deserialize;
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
const TRAY_ICON_SIZE: u32 = 66;
const TRAY_INK_SIZE: u32 = 48;
const LOGO_WHITE_ICON: &[u8] = include_bytes!("../icons/tray/logo-white.rgba");
const LOGO_BLACK_ICON: &[u8] = include_bytes!("../icons/tray/logo-black.rgba");

#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum TrayIcon {
    Normal,
    LogoWhite,
    LogoBlack,
}

impl TrayIcon {
    fn image<'a>(self, normal: Option<&Image<'a>>) -> Option<Image<'a>> {
        let pixels = match self {
            Self::Normal => return normal.map(with_margin),
            Self::LogoWhite => LOGO_WHITE_ICON,
            Self::LogoBlack => LOGO_BLACK_ICON,
        };
        Some(Image::new(pixels, TRAY_ICON_SIZE, TRAY_ICON_SIZE))
    }
}

fn with_margin(icon: &Image<'_>) -> Image<'static> {
    let (width, height) = (icon.width(), icon.height());
    let side = width.max(height) * TRAY_ICON_SIZE / TRAY_INK_SIZE;
    let (left, top) = ((side - width) / 2, (side - height) / 2);
    let mut pixels = vec![0; (side * side * 4) as usize];
    for (row, line) in icon.rgba().chunks(width as usize * 4).enumerate() {
        let start = ((top as usize + row) * side as usize + left as usize) * 4;
        pixels[start..start + line.len()].copy_from_slice(line);
    }
    Image::new_owned(pixels, side, side)
}

#[tauri::command]
pub fn has_tray(app: AppHandle) -> bool {
    app.tray_by_id(ID).is_some()
}

#[tauri::command]
pub fn set_tray_icon(app: AppHandle, icon: TrayIcon) -> Result<(), String> {
    let Some(tray) = app.tray_by_id(ID) else {
        return Ok(());
    };
    match icon.image(app.default_window_icon()) {
        Some(image) => tray.set_icon(Some(image)).map_err(|error| error.to_string()),
        None => Ok(()),
    }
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
    if let Some(icon) = TrayIcon::LogoWhite.image(app.default_window_icon()) {
        tray = tray.icon(icon);
    }
    tray.build(app)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{from_value, json};

    const MARGIN: usize = 9;

    fn alpha(pixels: &[u8], x: usize, y: usize) -> u8 {
        pixels[(y * TRAY_ICON_SIZE as usize + x) * 4 + 3]
    }

    #[test]
    fn accepts_only_the_names_of_the_settings() {
        for (name, icon) in [
            ("normal", TrayIcon::Normal),
            ("logo-white", TrayIcon::LogoWhite),
            ("logo-black", TrayIcon::LogoBlack),
        ] {
            assert_eq!(from_value::<TrayIcon>(json!(name)).unwrap(), icon);
        }
        for value in [json!("LogoWhite"), json!("n-white"), json!(""), json!(null), json!(1)] {
            assert!(from_value::<TrayIcon>(value).is_err());
        }
    }

    #[test]
    fn normal_is_the_icon_of_the_app_with_the_same_margin_as_the_others() {
        let pixels = vec![7; 48 * 48 * 4];
        let app_icon = Image::new(&pixels, 48, 48);

        let image = TrayIcon::Normal.image(Some(&app_icon)).unwrap();

        assert_eq!((image.width(), image.height()), (66, 66));
        assert_eq!(alpha(image.rgba(), MARGIN - 1, MARGIN), 0);
        assert_eq!(alpha(image.rgba(), MARGIN, MARGIN), 7);
        assert_eq!(alpha(image.rgba(), 66 - MARGIN - 1, 66 - MARGIN - 1), 7);
        assert_eq!(alpha(image.rgba(), 66 - MARGIN, MARGIN), 0);
        assert!(TrayIcon::Normal.image(None).is_none());
    }

    #[test]
    fn icons_have_one_ink_and_fill_the_same_centered_square() {
        let size = TRAY_ICON_SIZE as usize;
        let drawn = MARGIN..size - MARGIN;
        for (icon, ink) in [(TrayIcon::LogoWhite, 255), (TrayIcon::LogoBlack, 0)] {
            let image = icon.image(None).unwrap();
            let pixels = image.rgba();

            assert_eq!((image.width(), image.height()), (66, 66));
            assert_eq!(pixels.len(), size * size * 4);
            assert!(pixels
                .chunks_exact(4)
                .all(|pixel| pixel[3] == 0 || pixel[..3] == [ink; 3]));
            let visible: Vec<(usize, usize)> = (0..size * size)
                .map(|index| (index % size, index / size))
                .filter(|&(x, y)| alpha(pixels, x, y) > 0)
                .collect();
            for side in [
                visible.iter().map(|&(x, _)| x).collect::<Vec<_>>(),
                visible.iter().map(|&(_, y)| y).collect(),
            ] {
                assert_eq!(side.iter().min(), Some(&drawn.start), "{icon:?}");
                assert_eq!(side.iter().max(), Some(&(drawn.end - 1)), "{icon:?}");
            }
        }
    }

    #[test]
    fn the_n_is_a_hole_in_both_logos_and_they_share_its_shape() {
        let middle = TRAY_ICON_SIZE as usize / 2;

        for (x, y) in [(22, middle), (middle, middle)] {
            assert_eq!(alpha(LOGO_WHITE_ICON, x, y), 0);
        }
        assert_eq!(alpha(LOGO_WHITE_ICON, 12, middle), 255);
        let shape = |pixels: &[u8]| pixels.iter().skip(3).step_by(4).copied().collect::<Vec<_>>();
        assert_eq!(shape(LOGO_BLACK_ICON), shape(LOGO_WHITE_ICON));
    }
}
