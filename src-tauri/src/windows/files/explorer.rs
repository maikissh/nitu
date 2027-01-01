use std::ffi::OsString;
use std::path::{Path, PathBuf};

pub fn quoted(folder: &Path) -> OsString {
    let mut argument = OsString::from("\"");
    argument.push(folder.components().collect::<PathBuf>());
    argument.push("\"");
    argument
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_commas_and_spaces_inside_one_path() {
        for (folder, argument) in [
            ("C:\\a,b", "\"C:\\a,b\""),
            ("C:/mi web, vieja/src/", "\"C:\\mi web, vieja\\src\""),
            ("D:\\", "\"D:\\\""),
        ] {
            assert_eq!(quoted(Path::new(folder)), argument);
        }
    }
}
