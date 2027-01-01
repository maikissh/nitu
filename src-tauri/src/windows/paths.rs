use std::path::PathBuf;

pub fn plain(path: PathBuf) -> PathBuf {
    let Some(rest) = path.to_str().and_then(|text| text.strip_prefix(r"\\?\")) else {
        return path;
    };
    if rest.split('\\').any(|part| part.ends_with(['.', ' '])) {
        return path;
    }
    match rest.strip_prefix(r"UNC\") {
        Some(share) => PathBuf::from(format!(r"\\{share}")),
        None if rest.get(1..2) == Some(":") => PathBuf::from(rest),
        None => path,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn removes_the_prefix_only_where_the_path_means_the_same_without_it() {
        let told = |path: &str| plain(PathBuf::from(path));

        assert_eq!(told(r"\\?\C:\mis cosas\año"), PathBuf::from(r"C:\mis cosas\año"));
        assert_eq!(told(r"\\?\C:\"), PathBuf::from(r"C:\"));
        assert_eq!(told(r"\\?\UNC\server\share\a"), PathBuf::from(r"\\server\share\a"));
        for kept in [r"C:\a", r"\\?\Volume{1}\a", r"\\?\C:\a.\b", r"\\?\C:\a \b"] {
            assert_eq!(told(kept), PathBuf::from(kept));
        }
    }
}
