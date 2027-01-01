mod clitics;

use std::sync::OnceLock;

use serde::Deserialize;
use spellbook::Dictionary;
use tauri::State;

use crate::system::failure::Failure;
use clitics::{MAX_LETTERS, Verbs, with_tilde, without_tilde};

const MAX_SUGGESTIONS: usize = 5;

const SPANISH_AFF: &str = include_str!("../../dictionaries/es/index.aff");
const SPANISH_DIC: &str = include_str!("../../dictionaries/es/index.dic");
const SPANISH_ADDITIONS: &str = include_str!("../../dictionaries/es/additions.dic");
const ENGLISH_AFF: &str = include_str!("../../dictionaries/en/index.aff");
const ENGLISH_DIC: &str = include_str!("../../dictionaries/en/index.dic");
const SHARED_ADDITIONS: &str = include_str!("../../dictionaries/additions.dic");

#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    Es,
    En,
}

struct Spanish {
    words: Dictionary,
    verbs: Verbs,
}

#[derive(Default)]
pub struct Dictionaries {
    spanish: OnceLock<Result<Spanish, Failure>>,
    english: OnceLock<Result<Dictionary, Failure>>,
}

struct Speller<'a> {
    spanish: Option<&'a Spanish>,
    english: Option<&'a Dictionary>,
}

fn unavailable(error: impl ToString) -> Failure {
    Failure::SpellingUnavailable {
        cause: Box::new(Failure::system(error)),
    }
}

fn dictionary(aff: &str, dic: &str, additions: &[&str]) -> Result<Dictionary, Failure> {
    let mut words = Dictionary::new(aff, dic).map_err(unavailable)?;
    for word in additions.iter().flat_map(|list| list.lines()) {
        words.add(word).map_err(unavailable)?;
    }
    Ok(words)
}

fn spanish() -> Result<Spanish, Failure> {
    let additions = [SPANISH_ADDITIONS, SHARED_ADDITIONS];
    let words = dictionary(SPANISH_AFF, SPANISH_DIC, &additions)?;
    let listed = [SPANISH_DIC, SPANISH_ADDITIONS].join("\n");
    let verbs = Verbs::new(SPANISH_AFF, &listed).map_err(unavailable)?;
    Ok(Spanish { words, verbs })
}

fn english() -> Result<Dictionary, Failure> {
    dictionary(ENGLISH_AFF, ENGLISH_DIC, &[SHARED_ADDITIONS])
}

fn loaded<T>(
    cell: &OnceLock<Result<T, Failure>>,
    load: impl FnOnce() -> Result<T, Failure>,
) -> Result<&T, Failure> {
    cell.get_or_init(load).as_ref().map_err(Failure::clone)
}

fn tilde_variants(word: &str) -> Vec<String> {
    let changed = |letter: char, change: fn(char) -> char| {
        let lower = letter.to_lowercase().next().unwrap_or(letter);
        let result = change(lower);
        if lower == letter {
            result
        } else {
            result.to_uppercase().next().unwrap_or(result)
        }
    };
    let bare: Vec<char> = word
        .chars()
        .map(|letter| changed(letter, without_tilde))
        .collect();
    let mut variants: Vec<String> = (0..bare.len())
        .filter_map(|at| {
            let accented = changed(bare[at], with_tilde);
            (accented != bare[at]).then(|| {
                let mut copy = bare.clone();
                copy[at] = accented;
                copy.into_iter().collect()
            })
        })
        .collect();
    variants.push(bare.into_iter().collect());
    variants.retain(|variant| variant != word);
    variants
}

impl Dictionaries {
    fn speller(&self, languages: &[Language]) -> Result<Speller<'_>, Failure> {
        let spanish = languages
            .contains(&Language::Es)
            .then(|| loaded(&self.spanish, spanish))
            .transpose()?;
        let english = languages
            .contains(&Language::En)
            .then(|| loaded(&self.english, english))
            .transpose()?;
        Ok(Speller { spanish, english })
    }
}

impl Speller<'_> {
    fn accepts(&self, word: &str) -> bool {
        self.spanish.is_some_and(|spanish| spanish.words.check(word))
            || self.english.is_some_and(|english| english.check(word))
            || self.spanish.is_some_and(|spanish| spanish.verbs.accepts(word))
    }

    fn misspelled(&self, words: Vec<String>) -> Vec<String> {
        if self.spanish.is_none() && self.english.is_none() {
            return Vec::new();
        }
        words.into_iter().filter(|word| !self.accepts(word)).collect()
    }

    fn suggestions(&self, word: &str) -> Vec<String> {
        if word.chars().count() > MAX_LETTERS {
            return Vec::new();
        }
        let mut found = Vec::new();
        if self.spanish.is_some() {
            found = tilde_variants(word);
            found.retain(|variant| self.accepts(variant));
            found.truncate(MAX_SUGGESTIONS);
        }
        if found.len() == MAX_SUGGESTIONS {
            return found;
        }
        let dictionaries = [self.spanish.map(|spanish| &spanish.words), self.english];
        let offered: Vec<Vec<String>> = dictionaries
            .into_iter()
            .flatten()
            .map(|dictionary| {
                let mut suggested = Vec::new();
                dictionary.suggest(word, &mut suggested);
                suggested
            })
            .collect();
        let longest = offered.iter().map(Vec::len).max().unwrap_or(0);
        for turn in 0..longest {
            for suggestion in offered.iter().filter_map(|list| list.get(turn)) {
                if found.len() < MAX_SUGGESTIONS && !found.contains(suggestion) {
                    found.push(suggestion.clone());
                }
            }
        }
        found
    }
}

#[tauri::command(async)]
pub fn check_spelling(
    dictionaries: State<'_, Dictionaries>,
    languages: Vec<Language>,
    words: Vec<String>,
) -> Result<Vec<String>, Failure> {
    Ok(dictionaries.speller(&languages)?.misspelled(words))
}

#[tauri::command(async)]
pub fn suggest_spelling(
    dictionaries: State<'_, Dictionaries>,
    languages: Vec<Language>,
    word: String,
) -> Result<Vec<String>, Failure> {
    Ok(dictionaries.speller(&languages)?.suggestions(&word))
}

#[cfg(test)]
mod tests {
    use std::sync::LazyLock;

    use super::Language::{En, Es};
    use super::*;

    const ENCLITICS: &str = include_str!("../../fixtures/spelling/enclitics.txt");

    static DICTIONARIES: LazyLock<Dictionaries> = LazyLock::new(Dictionaries::default);

    fn speller(languages: &[Language]) -> Speller<'static> {
        DICTIONARIES.speller(languages).unwrap()
    }

    fn misspelled(languages: &[Language], words: &str) -> Vec<String> {
        speller(languages).misspelled(words.split_whitespace().map(String::from).collect())
    }

    fn suggestions(languages: &[Language], word: &str) -> Vec<String> {
        speller(languages).suggestions(word)
    }

    #[test]
    fn loads_only_the_languages_asked_for() {
        let dictionaries = Dictionaries::default();
        assert!(dictionaries.spanish.get().is_none());
        assert!(dictionaries.english.get().is_none());

        dictionaries.speller(&[En]).unwrap();

        assert!(dictionaries.spanish.get().is_none());
        assert!(dictionaries.english.get().is_some());
    }

    #[test]
    fn checks_spanish() {
        let wrong = misspelled(&[Es], "niño señor lápices pingüino children nino vurro");

        assert_eq!(wrong, ["children", "nino", "vurro"]);
    }

    #[test]
    fn checks_english() {
        let wrong = misspelled(&[En], "children don't don\u{2019}t well-known niño recieve");

        assert_eq!(wrong, ["niño", "recieve"]);
    }

    #[test]
    fn accepts_a_word_of_any_of_both_languages() {
        let wrong = misspelled(&[Es, En], "niño children repositorio repository teh");

        assert_eq!(wrong, ["teh"]);
    }

    #[test]
    fn accepts_capitals_but_keeps_proper_names() {
        let wrong = misspelled(
            &[Es],
            "Canción CANCIÓN Cópialo CÓPIALO España españa madrid cópiAlo",
        );

        assert_eq!(wrong, ["españa", "madrid", "cópiAlo"]);
    }

    #[test]
    fn marks_missing_accents() {
        let wrong = misspelled(&[Es], "cancion tambien copialo Copialo dimelo");

        assert_eq!(wrong, ["cancion", "tambien", "copialo", "Copialo", "dimelo"]);
    }

    #[test]
    fn accepts_verbs_with_pronouns() {
        assert_eq!(ENCLITICS.split_whitespace().count(), 315);
        assert_eq!(misspelled(&[Es], ENCLITICS), Vec::<String>::new());
    }

    #[test]
    fn accepts_verbs_with_pronouns_only_in_spanish() {
        assert_eq!(misspelled(&[En], "cópialo"), ["cópialo"]);
    }

    #[test]
    fn accepts_technical_words_in_both_languages() {
        let technical = "frontend backend Tauri npm repos";

        assert_eq!(misspelled(&[Es], technical), Vec::<String>::new());
        assert_eq!(misspelled(&[En], technical), Vec::<String>::new());
        assert_eq!(misspelled(&[En], "tipado"), ["tipado"]);
    }

    #[test]
    fn marks_very_long_words_without_suggesting() {
        let long = format!("{}melo", "cópialo".repeat(6));

        assert_eq!(misspelled(&[Es], &long), std::slice::from_ref(&long));
        assert_eq!(suggestions(&[Es, En], &long), Vec::<String>::new());
    }

    #[test]
    fn returns_nothing_for_an_empty_list() {
        assert_eq!(misspelled(&[Es, En], ""), Vec::<String>::new());
        assert_eq!(misspelled(&[], "vurro"), Vec::<String>::new());
    }

    #[test]
    fn suggests_up_to_five_words_without_repeating() {
        let found = suggestions(&[Es, En], "teh");
        let mut unique = found.clone();
        unique.sort();
        unique.dedup();

        assert_eq!(found.len(), MAX_SUGGESTIONS);
        assert_eq!(unique.len(), MAX_SUGGESTIONS);
        assert!(found.contains(&"the".to_string()));
    }

    #[test]
    fn suggests_the_accented_form_first() {
        let cases = [
            ("copialo", "cópialo"),
            ("Copialo", "Cópialo"),
            ("COPIALO", "CÓPIALO"),
            ("copiálo", "cópialo"),
            ("deténlo", "detenlo"),
            ("cancion", "canción"),
        ];

        for (wrong, right) in cases {
            assert_eq!(
                suggestions(&[Es, En], wrong).first().map(String::as_str),
                Some(right),
                "{wrong}"
            );
        }
    }

    #[test]
    fn suggests_in_the_language_asked_for() {
        assert!(suggestions(&[En], "recieve").contains(&"receive".to_string()));
        assert!(!suggestions(&[En], "copialo").contains(&"cópialo".to_string()));
        assert!(suggestions(&[Es], "vurro").contains(&"burro".to_string()));
    }
}
