use super::*;

pub(crate) fn normalize(path: &Path) -> PathBuf {
    let mut normalized = PathBuf::new();
    for part in path.components() {
        match part {
            Component::ParentDir => {
                normalized.pop();
            }
            Component::CurDir => {}
            part => normalized.push(part),
        }
    }
    normalized
}

pub(super) fn is_windows_absolute(path: &str) -> bool {
    path.starts_with("\\\\")
        || matches!(path.as_bytes(), [drive, b':', b'/' | b'\\', ..] if drive.is_ascii_alphabetic())
}

pub(super) fn resolve(folder: &Path, path: &str) -> String {
    if is_windows_absolute(path) {
        return path.to_owned();
    }
    normalize(&folder.join(path)).to_string_lossy().into_owned()
}

pub(super) fn location(line: &str) -> Option<(&str, u32, u32, &str)> {
    line.match_indices(ERROR_MARK).find_map(|(at, mark)| {
        let (path, position) = line[..at].rsplit_once('(')?;
        let (row, column) = position.split_once(',')?;
        Some((
            path,
            row.parse().ok()?,
            column.parse().ok()?,
            &line[at + mark.len()..],
        ))
    })
}

pub(super) fn parse_errors(folder: &Path, config: &Path, output: &str) -> Vec<CodeError> {
    let mut errors: Vec<CodeError> = Vec::new();
    let mut open = false;
    for line in output.lines() {
        if open && line.starts_with(' ') {
            if let Some(error) = errors.last_mut() {
                error.message.push('\n');
                error.message.push_str(line);
            }
            continue;
        }
        let found = match line.strip_prefix("error TS") {
            Some(rest) => Some((config.to_string_lossy().into_owned(), 1, 1, rest)),
            None => location(line)
                .map(|(path, row, column, rest)| (resolve(folder, path), row, column, rest)),
        };
        let found = found.and_then(|(path, line, column, rest)| {
            let (number, message) = rest.split_once(": ")?;
            Some(CodeError {
                path,
                line,
                column,
                code: format!("TS{number}"),
                message: message.to_owned(),
                problem: None,
                severity: "error",
                source: "typescript",
            })
        });
        open = found.is_some();
        errors.extend(found);
    }
    errors
}
