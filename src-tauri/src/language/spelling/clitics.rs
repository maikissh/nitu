use spellbook::{Dictionary, ParseDictionaryError};

pub const MAX_LETTERS: usize = 40;

const IRREGULAR: &str = include_str!("../../../dictionaries/es/irregular-verbs.txt");
const TILDES: [(char, char); 5] = [
    ('a', '\u{e1}'),
    ('e', '\u{e9}'),
    ('i', '\u{ed}'),
    ('o', '\u{f3}'),
    ('u', '\u{fa}'),
];
const SINGLE: [&str; 11] = ["me", "te", "se", "lo", "la", "le", "los", "las", "les", "nos", "os"];
const FIRST: [&str; 5] = ["me", "te", "se", "nos", "os"];
const THIRD: [&str; 4] = ["lo", "la", "los", "las"];
const COMPOUND: [(&str, &str); 6] = [
    ("faz", "facer"),
    ("haz", "hacer"),
    ("p\u{f3}n", "poner"),
    ("t\u{e9}n", "tener"),
    ("v\u{e9}n", "venir"),
    ("sal", "salir"),
];
const INFINITIVE_ENDINGS: [&str; 4] = ["ar", "er", "ir", "\u{ed}r"];
const GERUND_ENDINGS: [&str; 5] = ["ando", "iendo", "yendo", "\u{e1}ndo", "i\u{e9}ndo"];
const PLURAL_ENDINGS: [&str; 5] = ["amos", "emos", "ad", "ed", "id"];
const PRESENT_ENDINGS: [&str; 12] = [
    "a",
    "e",
    "an",
    "en",
    "\u{ed}a",
    "\u{fa}a",
    "\u{ed}e",
    "\u{fa}e",
    "\u{ed}an",
    "\u{fa}an",
    "\u{ed}en",
    "\u{fa}en",
];

pub struct Verbs {
    all: Dictionary,
    present: Dictionary,
}

pub fn without_tilde(letter: char) -> char {
    TILDES
        .iter()
        .find(|pair| pair.1 == letter)
        .map_or(letter, |pair| pair.0)
}

pub fn with_tilde(letter: char) -> char {
    TILDES
        .iter()
        .find(|pair| pair.0 == letter)
        .map_or(letter, |pair| pair.1)
}

fn has_tilde(letter: char) -> bool {
    without_tilde(letter) != letter
}

fn is_vowel(letter: char) -> bool {
    "aeiou\u{fc}".contains(without_tilde(letter))
}

fn is_strong(letter: char) -> bool {
    "aeo".contains(letter) || has_tilde(letter)
}

fn subset(aff: &str, dic: &str, keep: &str) -> Result<Dictionary, ParseDictionaryError> {
    let mut lines = Vec::new();
    for line in dic.lines().skip(1) {
        let entry = line.split(['\t', ' ']).next().unwrap_or("");
        let Some((word, flags)) = entry.split_once('/') else {
            continue;
        };
        if !flags.chars().any(|flag| "REIX".contains(flag)) {
            continue;
        }
        let flags: String = flags.chars().filter(|flag| keep.contains(*flag)).collect();
        if flags.is_empty() {
            lines.push(word.to_string());
        } else {
            lines.push(format!("{word}/{flags}"));
        }
    }
    Dictionary::new(aff, &format!("{}\n{}\n", lines.len(), lines.join("\n")))
}

fn nuclei(letters: &[char]) -> Vec<(usize, usize)> {
    let mut found: Vec<(usize, usize)> = Vec::new();
    for (at, &letter) in letters.iter().enumerate() {
        if !is_vowel(letter) {
            continue;
        }
        match found.last_mut() {
            Some(last) if last.1 == at && !(is_strong(letters[at - 1]) && is_strong(letter)) => {
                last.1 = at + 1;
            }
            _ => found.push((at, at + 1)),
        }
    }
    found
}

fn join(verb: &str, pronouns: &[&str]) -> Option<String> {
    let mut base: Vec<char> = verb.chars().collect();
    let groups = nuclei(&base);
    if groups.is_empty() {
        return None;
    }
    let written = base.iter().position(|letter| has_tilde(*letter));
    let stressed = match written {
        Some(at) => groups.iter().position(|group| at >= group.0 && at < group.1)?,
        None => {
            let last = *base.last()?;
            if (is_vowel(last) || last == 'n' || last == 's') && groups.len() > 1 {
                groups.len() - 2
            } else {
                groups.len() - 1
            }
        }
    };
    let (from, to) = groups[stressed];
    let vowel = written.unwrap_or_else(|| {
        (from..to)
            .find(|&at| "aeo".contains(base[at]))
            .unwrap_or(to - 1)
    });
    let after = groups.len() - 1 - stressed + pronouns.len();
    let letter = without_tilde(base[vowel]);
    let hiatus = "iu".contains(letter)
        && ((vowel > 0 && "aeo".contains(without_tilde(base[vowel - 1])))
            || base
                .get(vowel + 1)
                .is_some_and(|&next| "aeo".contains(without_tilde(next))));
    base[vowel] = if after >= 2 || hiatus {
        with_tilde(letter)
    } else {
        letter
    };
    if verb.ends_with("mos") && matches!(pronouns[0], "nos" | "se") {
        base.pop();
    }
    if pronouns[0] == "os" && verb != "id" && verb.ends_with('d') {
        base.pop();
        if let Some(last) = base.last_mut()
            && *last == 'i'
        {
            *last = with_tilde('i');
        }
    }
    let mut joined: String = base.into_iter().collect();
    pronouns.iter().for_each(|pronoun| joined.push_str(pronoun));
    Some(joined)
}

fn splits(word: &str) -> Vec<(&str, Vec<&'static str>)> {
    let mut found = Vec::new();
    for last in SINGLE {
        let Some(stem) = word.strip_suffix(last) else {
            continue;
        };
        found.push((stem, vec![last]));
        for first in FIRST {
            let valid = match first {
                "se" => THIRD.contains(&last) || matches!(last, "me" | "te" | "nos" | "os"),
                "te" | "os" => THIRD.contains(&last) || matches!(last, "me" | "nos"),
                _ => THIRD.contains(&last),
            };
            if let Some(stem) = stem.strip_suffix(first)
                && valid
            {
                found.push((stem, vec![first, last]));
            }
        }
    }
    found.retain(|(stem, _)| stem.chars().any(is_vowel));
    found
}

fn candidates(stem: &str, first: &str) -> Vec<String> {
    let mut bases = vec![stem.to_string()];
    if stem.ends_with("mo") && matches!(first, "nos" | "se") {
        bases.push(format!("{stem}s"));
    }
    if first == "os" && stem.ends_with(['a', 'e', 'i', '\u{ed}']) {
        bases.push(format!("{}d", stem.chars().map(without_tilde).collect::<String>()));
    }
    let mut found = Vec::new();
    for base in bases {
        let bare: Vec<char> = base.chars().map(without_tilde).collect();
        found.push(base);
        found.push(bare.iter().collect());
        for at in 0..bare.len() {
            if "aeiou".contains(bare[at]) {
                let mut copy = bare.clone();
                copy[at] = with_tilde(copy[at]);
                found.push(copy.into_iter().collect());
            }
        }
    }
    found.sort();
    found.dedup();
    found
}

fn lowercased(word: &str) -> Option<String> {
    let lower = word.to_lowercase();
    let mut letters = lower.chars();
    let title: String = letters
        .next()
        .into_iter()
        .flat_map(char::to_uppercase)
        .chain(letters)
        .collect();
    (word == lower || word == title || word == lower.to_uppercase()).then_some(lower)
}

impl Verbs {
    pub fn new(aff: &str, dic: &str) -> Result<Self, ParseDictionaryError> {
        Ok(Verbs {
            all: subset(aff, dic, "REIX")?,
            present: subset(aff, dic, "EIX")?,
        })
    }

    fn form(&self, verb: &str, pronouns: &[&str]) -> bool {
        if IRREGULAR.lines().any(|irregular| irregular == verb) {
            return true;
        }
        let ends_in = |endings: &[&str]| endings.iter().any(|ending| verb.ends_with(ending));
        if ends_in(&INFINITIVE_ENDINGS) && self.present.check(verb) {
            return true;
        }
        if ends_in(&GERUND_ENDINGS) {
            return self.all.check(verb);
        }
        for (end, infinitive) in COMPOUND {
            let bare: String = end.chars().map(without_tilde).collect();
            let compound = verb.strip_suffix(end).or_else(|| {
                verb.strip_suffix(bare.as_str())
                    .filter(|_| end == "haz" || end == "sal")
            });
            if let Some(prefix) = compound
                && !prefix.is_empty()
                && self.present.check(&format!("{prefix}{infinitive}"))
            {
                return true;
            }
        }
        if ends_in(&PLURAL_ENDINGS) {
            return self.all.check(verb);
        }
        if pronouns[0] == "os" || (verb.ends_with('n') && pronouns[0] == "te") {
            return false;
        }
        ends_in(&PRESENT_ENDINGS) && self.present.check(verb)
    }

    pub fn accepts(&self, word: &str) -> bool {
        if word.chars().count() > MAX_LETTERS {
            return false;
        }
        let Some(word) = lowercased(word) else {
            return false;
        };
        splits(&word).iter().any(|(stem, pronouns)| {
            candidates(stem, pronouns[0]).iter().any(|verb| {
                join(verb, pronouns).as_deref() == Some(word.as_str()) && self.form(verb, pronouns)
            })
        })
    }
}
