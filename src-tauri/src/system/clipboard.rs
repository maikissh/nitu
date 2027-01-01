use std::thread;
use std::time::Duration;

use arboard::{Clipboard, Error};
use serde::Serialize;

use crate::system::failure::Failure;

const ATTEMPTS: u32 = 5;
const PAUSE: Duration = Duration::from_millis(50);

#[derive(Debug, Default, PartialEq, Serialize)]
pub struct ClipboardContent {
    html: String,
    text: String,
}

#[tauri::command(async)]
pub fn read_clipboard() -> Result<ClipboardContent, Failure> {
    let mut clipboard = Clipboard::new().map_err(unreadable)?;
    let html = retried(|| clipboard.get().html());
    content_of(html, retried(|| clipboard.get().text()))
}

fn retried<T>(mut read: impl FnMut() -> Result<T, Error>) -> Result<T, Error> {
    for _ in 1..ATTEMPTS {
        match read() {
            Err(Error::ClipboardOccupied) => thread::sleep(PAUSE),
            answer => return answer,
        }
    }
    read()
}

fn content_of(
    html: Result<String, Error>,
    text: Result<String, Error>,
) -> Result<ClipboardContent, Failure> {
    let html = html.unwrap_or_default();
    let text = match text {
        Ok(text) => text,
        Err(Error::ContentNotAvailable) => String::new(),
        Err(_) if !html.is_empty() => String::new(),
        Err(error) => return Err(unreadable(error)),
    };
    Ok(ClipboardContent { html, text })
}

fn unreadable(error: Error) -> Failure {
    Failure::ClipboardFailed {
        cause: Box::new(Failure::system(error)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_again_a_clipboard_that_is_busy_for_an_instant() {
        let busy = |times: u32| {
            let mut left = times;
            retried(move || match left {
                0 => Ok("text"),
                _ => {
                    left -= 1;
                    Err(Error::ClipboardOccupied)
                }
            })
        };

        assert!(matches!(busy(ATTEMPTS - 1), Ok("text")));
        assert!(matches!(busy(ATTEMPTS), Err(Error::ClipboardOccupied)));
    }

    fn content(html: &str, text: &str) -> ClipboardContent {
        ClipboardContent {
            html: html.into(),
            text: text.into(),
        }
    }

    #[test]
    fn keeps_the_html_and_the_text() {
        let read = content_of(Ok("<b>a</b>".into()), Ok("a".into()));

        assert_eq!(read, Ok(content("<b>a</b>", "a")));
    }

    #[test]
    fn reads_the_text_when_there_is_no_html() {
        let read = content_of(Err(Error::ContentNotAvailable), Ok("a".into()));

        assert_eq!(read, Ok(content("", "a")));
    }

    #[test]
    fn reads_the_html_when_there_is_no_text() {
        let read = content_of(Ok("<b>a</b>".into()), Err(Error::ConversionFailure));

        assert_eq!(read, Ok(content("<b>a</b>", "")));
    }

    #[test]
    fn reads_nothing_from_an_empty_clipboard() {
        let read = content_of(Err(Error::ContentNotAvailable), Err(Error::ContentNotAvailable));

        assert_eq!(read, Ok(ClipboardContent::default()));
    }

    #[test]
    fn fails_when_the_clipboard_cannot_be_read() {
        let read = content_of(Err(Error::ClipboardOccupied), Err(Error::ClipboardOccupied));

        assert_eq!(read, Err(unreadable(Error::ClipboardOccupied)));
    }
}
