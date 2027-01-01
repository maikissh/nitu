use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use tauri::http::{header, Request, Response, StatusCode};
use tauri::State;

use crate::system::failure::Failure;

const POLICY: &str = "default-src preview: http://preview.localhost 'unsafe-inline' data: blob:; connect-src 'none'; form-action 'none'; object-src 'none'";

const PDF: &str = "application/pdf";

#[derive(Default)]
pub struct PreviewFolders(Mutex<HashSet<PathBuf>>);

#[tauri::command(async)]
pub fn allow_preview(folder: PathBuf, folders: State<'_, PreviewFolders>) -> Result<(), Failure> {
    let folder = folder.canonicalize().map_err(|_| Failure::FolderMissing)?;
    folders
        .0
        .lock()
        .map_err(|_| Failure::PreviewFailed)?
        .insert(folder);
    Ok(())
}

pub fn respond(folders: &PreviewFolders, request: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    let allowed = folders.0.lock().map(|set| set.clone()).unwrap_or_default();
    match find(&allowed, request.uri().path()).and_then(|path| Some((fs::read(&path).ok()?, path))) {
        Some((body, path)) => response(StatusCode::OK, content_type(&path), body),
        None => response(StatusCode::NOT_FOUND, "text/plain", Vec::new()),
    }
}

fn response(status: StatusCode, kind: &str, body: Vec<u8>) -> Response<Vec<u8>> {
    let mut response = Response::new(body);
    *response.status_mut() = status;
    for (name, value) in [
        (header::CONTENT_TYPE, kind),
        (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        (header::CACHE_CONTROL, "no-store"),
        (header::ACCESS_CONTROL_ALLOW_ORIGIN, "null"),
    ] {
        if let Ok(value) = value.parse() {
            response.headers_mut().insert(name, value);
        }
    }
    if kind != PDF
        && let Ok(value) = POLICY.parse()
    {
        response
            .headers_mut()
            .insert(header::CONTENT_SECURITY_POLICY, value);
    }
    response
}

fn find(allowed: &HashSet<PathBuf>, address: &str) -> Option<PathBuf> {
    let decoded = decode(address.trim_start_matches('/'))?;
    let path = if cfg!(windows) {
        PathBuf::from(decoded)
    } else {
        Path::new("/").join(decoded)
    };
    let path = path.canonicalize().ok()?;
    let inside = allowed.iter().any(|folder| path.starts_with(folder));
    (inside && path.is_file()).then_some(path)
}

fn decode(text: &str) -> Option<String> {
    let mut bytes = Vec::with_capacity(text.len());
    let mut rest = text.bytes();
    while let Some(byte) = rest.next() {
        if byte == b'%' {
            let digits = [rest.next()?, rest.next()?];
            let digits = std::str::from_utf8(&digits).ok()?;
            bytes.push(u8::from_str_radix(digits, 16).ok()?);
        } else {
            bytes.push(byte);
        }
    }
    String::from_utf8(bytes).ok()
}

fn content_type(path: &Path) -> &'static str {
    let extension = path
        .extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    match extension.as_str() {
        "html" | "htm" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "json" => "application/json",
        "svg" => "image/svg+xml",
        "pdf" => PDF,
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "bmp" => "image/bmp",
        "avif" => "image/avif",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    #[test]
    fn serves_only_files_inside_an_allowed_folder() {
        let dir = TemporaryDir::new();
        let root = dir.0.join("web");
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("a b.html"), "a").unwrap();
        fs::write(dir.0.join("secret"), "b").unwrap();
        let allowed = HashSet::from([root.canonicalize().unwrap()]);
        let address = |path: &Path| path.to_string_lossy().replace(' ', "%20");

        assert!(find(&allowed, &address(&root.join("a b.html"))).is_some());
        assert!(find(&allowed, &address(&root.join("../secret"))).is_none());
        assert!(find(&allowed, &address(&dir.0.join("secret"))).is_none());
        assert!(find(&allowed, &address(&root)).is_none());
    }

    #[test]
    fn serves_names_with_spaces_accents_and_signs() {
        let dir = TemporaryDir::new();
        let root = dir.0.join("mi web");
        fs::create_dir_all(root.join("año #1 al 100%")).unwrap();
        fs::write(root.join("año #1 al 100%/dibujo.svg"), "<svg/>").unwrap();
        let allowed = HashSet::from([root.canonicalize().unwrap()]);
        let address = root
            .join("año #1 al 100%/dibujo.svg")
            .to_string_lossy()
            .replace('%', "%25")
            .replace(' ', "%20")
            .replace('#', "%23")
            .replace('ñ', "%C3%B1")
            .replace('\\', "/")
            .replace(':', "%3A");

        assert!(find(&allowed, &format!("/{}", address.trim_start_matches('/'))).is_some());
    }

    #[cfg(windows)]
    #[test]
    fn does_not_leave_the_folder_through_a_junction() {
        let dir = TemporaryDir::new();
        let root = dir.0.join("web");
        let outside = dir.0.join("outside");
        fs::create_dir_all(&root).unwrap();
        fs::create_dir_all(&outside).unwrap();
        fs::write(outside.join("secret.html"), "b").unwrap();
        crate::windows::files::links::junction(&outside, &root.join("link")).unwrap();
        let allowed = HashSet::from([root.canonicalize().unwrap()]);

        let address = root.join("link/secret.html").to_string_lossy().into_owned();

        assert!(find(&allowed, &address).is_none());
    }
}
