use tauri::Wry;
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

pub fn open_on_left_click(
    tray: TrayIconBuilder<Wry>,
    open: impl Fn(&tauri::AppHandle) + Send + Sync + 'static,
) -> TrayIconBuilder<Wry> {
    tray.show_menu_on_left_click(false)
        .on_tray_icon_event(move |tray, event| {
            if let TrayIconEvent::Click { button, button_state, .. } = event
                && opens(button, button_state)
            {
                open(tray.app_handle());
            }
        })
}

fn opens(button: MouseButton, state: MouseButtonState) -> bool {
    button == MouseButton::Left && state == MouseButtonState::Up
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_once_and_only_with_the_left_button() {
        assert!(opens(MouseButton::Left, MouseButtonState::Up));
        assert!(!opens(MouseButton::Left, MouseButtonState::Down));
        assert!(!opens(MouseButton::Right, MouseButtonState::Up));
        assert!(!opens(MouseButton::Middle, MouseButtonState::Up));
    }
}
