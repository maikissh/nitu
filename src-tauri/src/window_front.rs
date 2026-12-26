use tauri::{AppHandle, Manager};

pub fn bring_to_front(app: &AppHandle, _arguments: Vec<String>, _folder: String) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    #[cfg(target_os = "linux")]
    if std::env::var_os("WAYLAND_DISPLAY").is_some() && !window.is_focused().unwrap_or(false) {
        map_again(&window);
    }
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
}

#[cfg(target_os = "linux")]
fn map_again(window: &tauri::WebviewWindow) {
    let size = window
        .inner_size()
        .ok()
        .filter(|_| !window.is_maximized().unwrap_or(false));
    let _ = window.hide();
    let _ = window.show();
    if let Some(size) = size {
        restore_size(window, size);
    }
}

#[cfg(target_os = "linux")]
fn restore_size(window: &tauri::WebviewWindow, size: tauri::PhysicalSize<u32>) {
    for _ in 0..20 {
        std::thread::sleep(std::time::Duration::from_millis(25));
        if window.inner_size().is_ok_and(|current| current != size) {
            let _ = window.set_size(size);
            return;
        }
    }
}
