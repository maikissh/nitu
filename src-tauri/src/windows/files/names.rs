use crate::system::failure::Failure;

const FORBIDDEN: [char; 7] = ['<', '>', ':', '"', '|', '?', '*'];

pub fn check_name(name: &str) -> Result<(), Failure> {
    if name.is_empty() || name == "." || name == ".." {
        return Ok(());
    }
    if name.chars().any(char::is_control) {
        return Err(Failure::NameControlCharacter);
    }
    if let Some(character) = name.chars().find(|character| FORBIDDEN.contains(character)) {
        return Err(Failure::NameCharacter {
            character: character.to_string(),
        });
    }
    if name.ends_with(['.', ' ']) {
        return Err(Failure::NameEnding);
    }
    if is_reserved(stem(name)) || name.eq_ignore_ascii_case("git~1") {
        return Err(Failure::NameReserved {
            name: name.to_owned(),
        });
    }
    Ok(())
}

pub fn folder_name(wanted: &str) -> String {
    let mut name: String = wanted
        .chars()
        .map(|character| match character {
            '/' | '\\' => '-',
            _ if character.is_control() || FORBIDDEN.contains(&character) => '-',
            _ => character,
        })
        .collect();
    let kept = name.trim_end_matches(['.', ' ']).len();
    let dropped = name.len() - kept;
    name.truncate(kept);
    name.extend(std::iter::repeat_n('-', dropped));
    if is_reserved(stem(&name)) {
        name.insert(stem(&name).len(), '-');
    }
    name
}

pub fn is_git_alias(part: &str) -> bool {
    let part = part.trim_end_matches(['.', ' ']);
    part.eq_ignore_ascii_case(".git") || part.eq_ignore_ascii_case("git~1")
}

fn stem(name: &str) -> &str {
    name.split('.').next().unwrap_or_default().trim_end_matches(' ')
}

fn is_reserved(stem: &str) -> bool {
    let stem = stem.to_ascii_uppercase();
    if ["CON", "PRN", "AUX", "NUL"].contains(&stem.as_str()) {
        return true;
    }
    stem.strip_prefix("COM")
        .or_else(|| stem.strip_prefix("LPT"))
        .is_some_and(|number| {
            matches!(number, "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "¹" | "²" | "³")
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_what_windows_cannot_name() {
        for name in [
            "a<b", "a>b", "a:b", "a\"b", "a|b", "a?b", "a*b", "a\u{1}", "CON", "prn.txt", "Aux",
            "nul.tar.gz", "COM1", "lpt9.log", "com¹", "a.", "a ", ".git.", "GIT~1",
        ] {
            assert!(check_name(name).is_err(), "{name}");
        }
        for name in ["a", ".git", ".env", "console", "com10", "com0", "a.b", "año (1)", ".", ".."] {
            assert!(check_name(name).is_ok(), "{name}");
        }
    }

    #[test]
    fn turns_any_branch_into_a_possible_folder() {
        for (branch, folder) in [
            ("dev/x/y", "dev-x-y"),
            ("aux", "aux-"),
            ("AUX.fix", "AUX-.fix"),
            ("a<b>c|d\"e", "a-b-c-d-e"),
            ("a.", "a-"),
            ("feature/aux", "feature-aux"),
        ] {
            assert_eq!(folder_name(branch), folder);
            assert!(check_name(folder).is_ok(), "{folder}");
        }
    }

    #[test]
    fn knows_the_other_names_of_the_git_folder() {
        for name in [".git", ".GIT", ".git.", ".git ", "git~1", "GIT~1."] {
            assert!(is_git_alias(name), "{name}");
        }
        assert!(!is_git_alias(".github") && !is_git_alias("git"));
    }
}
