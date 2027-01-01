pub const PROGRAM: &str = "certutil";

pub fn arguments(file: &str) -> [&str; 3] {
    ["-hashfile", file, "SHA256"]
}

pub fn read(output: &str) -> Option<String> {
    output
        .lines()
        .map(|line| line.split_whitespace().collect::<String>())
        .find(|line| line.len() == 64 && line.bytes().all(|byte| byte.is_ascii_hexdigit()))
        .map(|sum| sum.to_ascii_lowercase())
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::process::Command;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    const ABC: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    #[test]
    fn finds_the_sum_whatever_the_language_of_windows() {
        for (first, last) in [
            (
                "Hash SHA256 de a.txt:",
                "CertUtil: el comando -hashfile se completó correctamente.",
            ),
            (
                "SHA256 hash of a.txt:",
                "CertUtil: -hashfile command completed successfully.",
            ),
        ] {
            let output = format!("{first}\r\n{ABC}\r\n{last}\r\n");
            assert_eq!(read(&output).as_deref(), Some(ABC));
        }
        let spaced: Vec<&str> = (0..32).map(|byte| &ABC[byte * 2..byte * 2 + 2]).collect();
        assert_eq!(read(&spaced.join(" ")).as_deref(), Some(ABC));
        assert_eq!(read("CertUtil: -hashfile FAILED: 0x80070002"), None);
    }

    #[test]
    fn reads_the_sum_of_a_real_file() {
        let dir = TemporaryDir::new();
        fs::write(dir.0.join("un archivo.txt"), "abc").unwrap();

        let output = Command::new(PROGRAM)
            .args(arguments("un archivo.txt"))
            .current_dir(&dir.0)
            .output()
            .unwrap();

        assert_eq!(read(&String::from_utf8_lossy(&output.stdout)).as_deref(), Some(ABC));
    }
}
