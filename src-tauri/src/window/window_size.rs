use std::fs;
use std::path::Path;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{LogicalSize, Manager, Window, WindowEvent};

use crate::storage::data_file::{data_dir, replace_file};

const FILE_NAME: &str = "window.json";

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct WindowSize {
    width: f64,
    height: f64,
    maximized: bool,
}

impl WindowSize {
    fn resize(&mut self, minimized: bool, maximized: bool, size: Option<LogicalSize<f64>>) {
        if minimized {
            return;
        }
        self.maximized = maximized;
        if let Some(size) = size.filter(|size| !maximized && size.width > 0.0) {
            self.width = size.width;
            self.height = size.height;
        }
    }
}

#[derive(Default)]
pub struct LastWindowSize(Mutex<WindowSize>);

pub fn restore(window: &tauri::WebviewWindow) {
    let Some(size) = data_dir(window.app_handle()).ok().and_then(|dir| read(&dir)) else {
        return;
    };
    if let Ok(mut last) = window.state::<LastWindowSize>().0.lock() {
        *last = size;
    }
    let _ = window.set_size(LogicalSize::new(size.width, size.height));
    if size.maximized {
        let _ = window.maximize();
    }
}

pub fn follow(window: &Window, event: &WindowEvent) {
    let state = window.state::<LastWindowSize>();
    let Ok(mut last) = state.0.lock() else {
        return;
    };
    match event {
        WindowEvent::Resized(_) => {
            let size = window
                .inner_size()
                .ok()
                .zip(window.scale_factor().ok())
                .map(|(size, scale)| size.to_logical::<f64>(scale));
            let minimized = window.is_minimized().unwrap_or(false);
            let maximized = window.is_maximized().unwrap_or(false);
            last.resize(minimized, maximized, size);
        }
        WindowEvent::CloseRequested { .. } if last.width > 0.0 => {
            if let Ok(dir) = data_dir(window.app_handle()) {
                let _ = write(&dir, *last);
            }
        }
        _ => {}
    }
}

fn read(dir: &Path) -> Option<WindowSize> {
    let size: WindowSize = serde_json::from_slice(&fs::read(dir.join(FILE_NAME)).ok()?).ok()?;
    (size.width > 0.0 && size.height > 0.0).then_some(size)
}

fn write(dir: &Path, size: WindowSize) -> std::io::Result<()> {
    replace_file(dir, FILE_NAME, &serde_json::to_vec(&size)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    #[test]
    fn remembers_that_it_was_maximized_while_it_is_minimized() {
        let mut last = WindowSize::default();

        last.resize(false, false, Some(LogicalSize::new(1000.0, 700.0)));
        last.resize(false, true, Some(LogicalSize::new(1920.0, 1040.0)));
        last.resize(true, false, Some(LogicalSize::new(0.0, 0.0)));

        assert_eq!((last.width, last.height, last.maximized), (1000.0, 700.0, true));
        last.resize(false, false, Some(LogicalSize::new(800.0, 600.0)));
        assert_eq!((last.width, last.height, last.maximized), (800.0, 600.0, false));
    }

    #[test]
    fn keeps_the_size_and_ignores_what_is_not_one() {
        let dir = TemporaryDir::new();
        let size = WindowSize {
            width: 1000.0,
            height: 700.0,
            maximized: true,
        };

        assert_eq!(read(&dir.0), None);
        write(&dir.0, size).unwrap();
        assert_eq!(read(&dir.0), Some(size));
        fs::write(dir.0.join(FILE_NAME), "{}").unwrap();
        assert_eq!(read(&dir.0), None);
    }
}
