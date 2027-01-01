use std::collections::HashMap;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use serde_json::{Map, Value};

use crate::storage::data_file::rename_file;
use crate::system::failure::Failure;
use crate::agents::hook_messenger;
use crate::agents::launch_hooks;

const BEGIN: &str = "\n# >>> Nitu\n";
const END: &str = "# <<< Nitu\n";

pub enum Setup {
    Json(fn(&Path) -> Value),
    Switched(fn(bool) -> Value),
    Toml(fn(&Path) -> String),
}

pub struct AgentFolder {
    agent: &'static str,
    variable: Option<&'static str>,
    folder: &'static str,
    inside_variable: &'static str,
    file: &'static str,
    setup: Setup,
}

const FOLDERS: &[AgentFolder] = &[
    AgentFolder {
        agent: "gemini",
        variable: Some("GEMINI_CLI_HOME"),
        folder: ".gemini",
        inside_variable: ".gemini",
        file: "settings.json",
        setup: Setup::Json(|_| launch_hooks::gemini_settings()),
    },
    AgentFolder {
        agent: "qwen-code",
        variable: Some("QWEN_HOME"),
        folder: ".qwen",
        inside_variable: "",
        file: "settings.json",
        setup: Setup::Json(|_| launch_hooks::qwen_folder_settings()),
    },
    AgentFolder {
        agent: "cursor",
        variable: None,
        folder: ".cursor",
        inside_variable: "",
        file: "hooks.json",
        setup: Setup::Json(|_| launch_hooks::cursor_settings()),
    },
    AgentFolder {
        agent: "grok",
        variable: Some("GROK_HOME"),
        folder: ".grok",
        inside_variable: "",
        file: "hooks/nitu.json",
        setup: Setup::Json(|_| launch_hooks::grok_settings()),
    },
    AgentFolder {
        agent: "antigravity",
        variable: None,
        folder: ".gemini/config",
        inside_variable: "",
        file: "hooks.json",
        setup: Setup::Json(|_| launch_hooks::antigravity_settings()),
    },
    AgentFolder {
        agent: "kimi",
        variable: Some("KIMI_CODE_HOME"),
        folder: ".kimi-code",
        inside_variable: "",
        file: "config.toml",
        setup: Setup::Toml(|_| launch_hooks::kimi_settings()),
    },
    AgentFolder {
        agent: "zcode",
        variable: None,
        folder: ".zcode/cli",
        inside_variable: "",
        file: "config.json",
        setup: Setup::Switched(launch_hooks::zcode_settings),
    },
    AgentFolder {
        agent: "muse",
        variable: Some("XDG_CONFIG_HOME"),
        folder: ".config/muse",
        inside_variable: "muse",
        file: "settings.json",
        setup: Setup::Json(|_| launch_hooks::muse_settings()),
    },
];

fn known(agent: &str) -> Option<&'static AgentFolder> {
    FOLDERS.iter().find(|known| known.agent == agent)
}

pub fn variable(agent: &str) -> Option<&'static str> {
    known(agent).and_then(|found| found.variable)
}

pub fn install(
    agent: &str,
    home: &Path,
    variables: &HashMap<String, String>,
    program: &Path,
) -> io::Result<()> {
    let Some(found) = known(agent) else {
        return Ok(());
    };
    add(&found.path(home, variables), &found.setup, program)
}

pub fn uninstall(agent: &str, home: &Path, variables: &HashMap<String, String>) -> io::Result<()> {
    let Some(found) = known(agent) else {
        return Ok(());
    };
    remove(&found.path(home, variables), &found.setup)
}

impl AgentFolder {
    fn path(&self, home: &Path, variables: &HashMap<String, String>) -> PathBuf {
        self.variable
            .and_then(|variable| variables.get(variable))
            .map(PathBuf::from)
            .filter(|path| path.is_absolute())
            .map(|path| path.join(self.inside_variable))
            .unwrap_or_else(|| home.join(self.folder))
            .join(self.file)
    }
}

fn add(path: &Path, setup: &Setup, program: &Path) -> io::Result<()> {
    let old = read(path)?;
    let text = old.as_deref().unwrap_or_default();
    let new = match setup {
        Setup::Json(entries) => {
            let mut root = parse_json(text)?;
            let before = root.clone();
            strip(&mut root);
            let mut entries = entries(program);
            keep_own_values(&root, &mut entries);
            merge(&mut root, entries)?;
            if old.is_some() && root == before {
                return Ok(());
            }
            print_json(&root)?
        }
        Setup::Switched(entries) => {
            let mut root = parse_json(text)?;
            let before = root.clone();
            let enabled = root["hooks"]["enabled"] == true;
            strip(&mut root);
            if !enabled && has_events(&root) {
                return Err(unexpected());
            }
            let turned_on = !enabled || text.contains(launch_hooks::ENABLED_BY_NITU);
            merge(&mut root, entries(turned_on))?;
            if old.is_some() && root == before {
                return Ok(());
            }
            print_json(&root)?
        }
        Setup::Toml(tables) => {
            let own = without_own_tables(&without_block(text)?);
            let tables = tables(program);
            check_toml(&own, &tables)?;
            format!("{own}{BEGIN}{}\n{END}", tables.trim_end())
        }
    };
    if old.as_deref() == Some(new.as_str()) {
        return Ok(());
    }
    write(path, &new)
}

fn remove(path: &Path, setup: &Setup) -> io::Result<()> {
    let Some(old) = read(path)? else {
        return Ok(());
    };
    let new = match setup {
        Setup::Json(entries) => {
            if !old.contains(hook_messenger::ARGUMENT) {
                return Ok(());
            }
            let mut root = parse_json(&old)?;
            if !strip(&mut root) {
                return Ok(());
            }
            let mut own = entries(Path::new(hook_messenger::ARGUMENT));
            strip(&mut own);
            if is_empty(&root) || root == own { String::new() } else { print_json(&root)? }
        }
        Setup::Switched(_) => {
            if !old.contains(hook_messenger::ARGUMENT) {
                return Ok(());
            }
            let mut root = parse_json(&old)?;
            if !strip(&mut root) {
                return Ok(());
            }
            if old.contains(launch_hooks::ENABLED_BY_NITU) && !has_events(&root) {
                switch_off(&mut root);
            }
            if is_empty(&root) { String::new() } else { print_json(&root)? }
        }
        Setup::Toml(_) => {
            let own = without_own_tables(&without_block(&old)?);
            if own == old {
                return Ok(());
            }
            own
        }
    };
    if new.is_empty() && !fs::symlink_metadata(path)?.is_symlink() {
        return fs::remove_file(path);
    }
    write(path, &new)
}

fn read(path: &Path) -> io::Result<Option<String>> {
    match fs::read_to_string(path) {
        Ok(text) => Ok(Some(text)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => {
            if fs::symlink_metadata(path).is_ok() {
                return Err(error);
            }
            Ok(None)
        }
        Err(error) => Err(error),
    }
}

fn write(path: &Path, text: &str) -> io::Result<()> {
    let existing = fs::symlink_metadata(path).is_ok();
    let target = if existing { fs::canonicalize(path)? } else { path.to_path_buf() };
    if let Some(folder) = target.parent() {
        fs::create_dir_all(folder)?;
    }
    let temporary = target.with_added_extension(format!("nitu-{}", std::process::id()));
    let written = (|| {
        let mut options = fs::OpenOptions::new();
        options.write(true).create_new(true);
        #[cfg(unix)]
        std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
        let mut file = options.open(&temporary)?;
        if existing {
            file.set_permissions(fs::metadata(&target)?.permissions())?;
        }
        file.write_all(text.as_bytes())?;
        file.sync_all()?;
        rename_file(&temporary, &target)
    })();
    if written.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    written
}

fn unexpected() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, Failure::UnexpectedFormat)
}

fn parse_json(text: &str) -> io::Result<Value> {
    if text.trim().is_empty() {
        return Ok(Value::Object(Map::new()));
    }
    let root: Value = serde_json::from_str(text).map_err(|_| unexpected())?;
    root.is_object().then_some(root).ok_or_else(unexpected)
}

fn print_json(root: &Value) -> io::Result<String> {
    Ok(format!("{}\n", serde_json::to_string_pretty(root)?))
}

const KEPT_VALUES: [&str; 1] = ["schema_version"];

fn keep_own_values(own: &Value, addition: &mut Value) {
    if let Some(addition) = addition.as_object_mut() {
        addition.retain(|key, _| !KEPT_VALUES.contains(&key.as_str()) || own.get(key).is_none());
    }
}

fn has_events(root: &Value) -> bool {
    let events = &root["hooks"]["events"];
    !events.is_null() && !is_empty(events)
}

fn switch_off(root: &mut Value) {
    let Some(hooks) = root.get_mut("hooks").and_then(Value::as_object_mut) else {
        return;
    };
    hooks.remove("enabled");
    hooks.remove("events");
    if hooks.is_empty()
        && let Some(root) = root.as_object_mut()
    {
        root.remove("hooks");
    }
}

fn merge(target: &mut Value, addition: Value) -> io::Result<()> {
    match (target, addition) {
        (Value::Object(target), Value::Object(addition)) => {
            for (key, value) in addition {
                match target.get_mut(&key) {
                    Some(existing) => merge(existing, value)?,
                    None => {
                        target.insert(key, value);
                    }
                }
            }
            Ok(())
        }
        (Value::Array(target), Value::Array(addition)) => {
            target.extend(addition);
            Ok(())
        }
        (target, addition) if *target == addition => Ok(()),
        _ => Err(unexpected()),
    }
}

fn strip(value: &mut Value) -> bool {
    let mut changed = false;
    match value {
        Value::Array(items) => items.retain_mut(|item| {
            if is_own(item) {
                changed = true;
                return false;
            }
            let stripped = strip(item);
            changed |= stripped;
            !(stripped && (is_empty(item) || is_bare_matcher(item)))
        }),
        Value::Object(fields) => fields.retain(|_, field| {
            let stripped = strip(field);
            changed |= stripped;
            !(stripped && is_empty(field))
        }),
        _ => {}
    }
    changed
}

fn is_own(value: &Value) -> bool {
    value.as_object().is_some_and(|fields| {
        fields.values().any(|field| {
            field
                .as_str()
                .is_some_and(|text| text.contains(hook_messenger::ARGUMENT))
        })
    })
}

fn is_empty(value: &Value) -> bool {
    value.as_object().is_some_and(Map::is_empty) || value.as_array().is_some_and(Vec::is_empty)
}

fn is_bare_matcher(value: &Value) -> bool {
    value
        .as_object()
        .is_some_and(|fields| fields.len() == 1 && fields.contains_key("matcher"))
}

fn without_own_tables(text: &str) -> String {
    let lines: Vec<&str> = text.split_inclusive('\n').collect();
    let mut kept = String::new();
    let mut index = 0;
    while index < lines.len() {
        let length = if lines[index].trim() == "[[hooks]]" {
            1 + lines[index + 1..].iter().take_while(|line| is_hook_field(line)).count()
        } else {
            1
        };
        let table = &lines[index..index + length];
        let own = length > 1
            && table.iter().any(|line| {
                line.trim_start().starts_with("command") && line.contains(hook_messenger::ARGUMENT)
            });
        if !own {
            table.iter().for_each(|line| kept.push_str(line));
        }
        index += length;
    }
    kept
}

fn is_hook_field(line: &str) -> bool {
    line.split_once('=')
        .is_some_and(|(key, _)| ["event", "command", "matcher", "timeout"].contains(&key.trim()))
}

fn without_block(text: &str) -> io::Result<String> {
    let Some(start) = text.find(BEGIN) else {
        return if text.contains(BEGIN.trim()) {
            Err(unexpected())
        } else {
            Ok(text.into())
        };
    };
    let length = text[start..].find(END).ok_or_else(unexpected)? + END.len();
    Ok(format!("{}{}", &text[..start], &text[start + length..]))
}

fn check_toml(own: &str, tables: &str) -> io::Result<()> {
    let open_text = |quotes: &str| !own.matches(quotes).count().is_multiple_of(2);
    if open_text("\"\"\"") || open_text("'''") {
        return Err(unexpected());
    }
    let mut headers = Vec::new();
    let mut root_keys = Vec::new();
    let mut depth = 0;
    for line in own.lines().map(str::trim) {
        if depth == 0 && line.starts_with('[') {
            headers.push(table_name(line));
            continue;
        }
        if depth == 0
            && headers.is_empty()
            && !line.starts_with('#')
            && let Some((key, _)) = line.split_once('=')
        {
            root_keys.push(plain_key(key));
        }
        depth += open_brackets(line);
    }
    for header in tables.lines().map(str::trim).filter(|line| line.starts_with('[')) {
        let (list, name) = table_name(header);
        let assigned = root_keys.iter().any(|key| key.split('.').next() == name.split('.').next());
        let redefined = headers.iter().any(|(other_list, other)| {
            (*other == name && !(list && *other_list)) || other.starts_with(&format!("{name}."))
        });
        if assigned || redefined {
            return Err(unexpected());
        }
    }
    Ok(())
}

fn plain_key(key: &str) -> String {
    key.chars().filter(|character| !matches!(character, ' ' | '\t' | '"' | '\'')).collect()
}

fn table_name(header: &str) -> (bool, String) {
    let inside = header.trim_start_matches('[');
    let name = inside.split(']').next().unwrap_or(inside);
    (header.starts_with("[["), plain_key(name))
}

fn open_brackets(line: &str) -> i32 {
    let mut quote = None;
    let mut escaped = false;
    let mut depth = 0;
    for character in line.chars() {
        match quote {
            Some(open) => {
                if character == open && !escaped {
                    quote = None;
                }
                escaped = open == '"' && character == '\\' && !escaped;
            }
            None => match character {
                '#' => break,
                '"' | '\'' => quote = Some(character),
                '[' | '{' => depth += 1,
                ']' | '}' => depth -= 1,
                _ => {}
            },
        }
    }
    depth
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn json_setup() -> Setup {
        Setup::Json(|program| {
            let command = format!("\"{}\" --nitu-hook", program.display());
            json!({ "version": 1, "hooks": { "Stop": [{ "hooks": [{ "command": command }] }] } })
        })
    }

    fn toml_setup() -> Setup {
        Setup::Toml(|program| {
            format!("[[hooks]]\nevent = 'Stop'\ncommand = '\"{}\" --nitu-hook'\n", program.display())
        })
    }

    const OWN_JSON: &str = r#"{"model":"m","version":1,"hooks":{"Stop":[{"hooks":[{"command":"mine"}]}]}}"#;

    fn value(path: &Path) -> Value {
        serde_json::from_str(&fs::read_to_string(path).unwrap()).unwrap()
    }

    #[test]
    fn creates_a_missing_file_and_takes_it_away() {
        let dir = TemporaryDir::new();
        for (name, setup) in [("a.json", json_setup()), ("a.toml", toml_setup())] {
            let path = dir.0.join("agent").join(name);

            add(&path, &setup, Path::new("/nitu")).unwrap();
            assert!(fs::read_to_string(&path).unwrap().contains("--nitu-hook"));

            remove(&path, &setup).unwrap();
            assert!(!path.exists());
        }
    }

    #[test]
    fn keeps_the_notices_of_the_person_and_does_not_repeat_its_own() {
        let dir = TemporaryDir::new();
        let path = dir.0.join("hooks.json");
        fs::write(&path, OWN_JSON).unwrap();

        add(&path, &json_setup(), Path::new("/old")).unwrap();
        add(&path, &json_setup(), Path::new("/new")).unwrap();
        add(&path, &json_setup(), Path::new("/new")).unwrap();

        let text = fs::read_to_string(&path).unwrap();
        assert_eq!(text.matches("--nitu-hook").count(), 1);
        assert!(text.contains("/new") && !text.contains("/old") && text.contains("mine"));

        remove(&path, &json_setup()).unwrap();
        assert_eq!(value(&path), serde_json::from_str::<Value>(OWN_JSON).unwrap());
    }

    #[test]
    fn leaves_a_toml_file_exactly_as_it_was() {
        let dir = TemporaryDir::new();
        let path = dir.0.join("config.toml");
        let own = "# mío\nmodel = 'm' # comentario\n\n[[hooks]]\nevent = 'Stop'\ncommand = 'mine'";
        fs::write(&path, own).unwrap();

        add(&path, &toml_setup(), Path::new("/old")).unwrap();
        add(&path, &toml_setup(), Path::new("/new")).unwrap();

        let text = fs::read_to_string(&path).unwrap();
        assert!(text.starts_with(own) && !text.contains("/old"));
        assert_eq!(text.matches("--nitu-hook").count(), 1);

        remove(&path, &toml_setup()).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), own);
    }

    #[test]
    fn keeps_every_setting_and_comment_of_kimi() {
        let dir = TemporaryDir::new();
        let path = known("kimi").unwrap().path(&dir.0, &HashMap::new());
        let own = "# mis ajustes\ndefault_model = \"k\" # el mío\n\n[providers.\"a.b\"]\napi_key = 'secreto'\nlist = [\n  [1, 2],\n  [\"]\"]\n]\n\n[[hooks]]\nevent = \"Stop\"\ncommand = \"mine\"\n";
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, own).unwrap();

        install("kimi", &dir.0, &HashMap::new(), Path::new("/nitu")).unwrap();
        install("kimi", &dir.0, &HashMap::new(), Path::new("/nitu")).unwrap();

        let added = fs::read_to_string(&path).unwrap();
        assert!(added.starts_with(own));
        assert_eq!(added.matches("event = \"PermissionRequest\"").count(), 1);

        uninstall("kimi", &dir.0, &HashMap::new()).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), own);
    }

    #[test]
    fn takes_its_tables_away_after_kimi_rewrites_the_file_without_comments() {
        let dir = TemporaryDir::new();
        let path = known("kimi").unwrap().path(&dir.0, &HashMap::new());
        let own = "model = \"k\"\n\n[[hooks]]\nevent = \"Stop\"\ncommand = \"mine\"\n\n";
        let ours = launch_hooks::kimi_settings();
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, format!("{own}{ours}\n# nota\n[other]\na = 1\n")).unwrap();

        uninstall("kimi", &dir.0, &HashMap::new()).unwrap();

        let left = fs::read_to_string(&path).unwrap();
        assert!(!left.contains("--nitu-hook"));
        assert!(left.starts_with(own) && left.ends_with("# nota\n[other]\na = 1\n"));
    }

    #[test]
    fn leaves_the_folder_agents_as_they_were() {
        let dir = TemporaryDir::new();
        let files = [
            ("cursor", r#"{"hooks":{"stop":[{"command":"mine"}]},"version":1}"#),
            ("antigravity", r#"{"mine":{"PreToolUse":[{"hooks":[{"command":"mine"}],"matcher":"x"}]}}"#),
        ];
        for (agent, own) in files {
            let path = known(agent).unwrap().path(&dir.0, &HashMap::new());
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(&path, own).unwrap();

            install(agent, &dir.0, &HashMap::new(), Path::new("/nitu")).unwrap();
            assert!(fs::read_to_string(&path).unwrap().contains("--nitu-hook"));

            uninstall(agent, &dir.0, &HashMap::new()).unwrap();
            assert_eq!(value(&path), serde_json::from_str::<Value>(own).unwrap(), "{agent}");
        }
        for agent in ["cursor", "antigravity", "grok", "kimi"] {
            let home = dir.0.join(agent);
            let path = known(agent).unwrap().path(&home, &HashMap::new());

            install(agent, &home, &HashMap::new(), Path::new("/nitu")).unwrap();
            assert!(path.exists(), "{agent}");

            uninstall(agent, &home, &HashMap::new()).unwrap();
            assert!(!path.exists(), "{agent}");
        }
    }

    #[test]
    fn turns_the_hooks_of_zcode_on_only_when_nothing_of_the_person_wakes_up() {
        let dir = TemporaryDir::new();
        let path = known("zcode").unwrap().path(&dir.0, &HashMap::new());
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let none = HashMap::new();
        let install = || install("zcode", &dir.0, &none, Path::new("/nitu"));
        let uninstall = || uninstall("zcode", &dir.0, &none);
        let parsed = |text: &str| serde_json::from_str::<Value>(text).unwrap();

        for own in [
            r#"{"model":"m"}"#,
            r#"{"hooks":{"enabled":true,"events":{"Stop":[{"hooks":[{"command":"mine"}]}]}},"model":"m"}"#,
            r#"{"hooks":{"enabled":true},"model":"m"}"#,
            r#"{"hooks":{"timeoutMs":5},"model":"m"}"#,
        ] {
            fs::write(&path, own).unwrap();
            install().unwrap();
            install().unwrap();
            let added = value(&path);
            assert_eq!(added["hooks"]["enabled"], json!(true), "{own}");
            assert_eq!(fs::read_to_string(&path).unwrap().matches("\"UserPromptSubmit\"").count(), 1);
            uninstall().unwrap();
            assert_eq!(value(&path), parsed(own), "{own}");
        }
        for own in [
            r#"{"hooks":{"enabled":false}}"#,
            r#"{"hooks":{"events":{"Stop":[{"hooks":[{"command":"mine"}]}]}}}"#,
        ] {
            fs::write(&path, own).unwrap();
            assert!(install().is_err(), "{own}");
            assert_eq!(fs::read_to_string(&path).unwrap(), own);
        }
    }

    #[test]
    fn keeps_the_settings_of_muse_and_its_schema_version() {
        let dir = TemporaryDir::new();
        let none = HashMap::new();
        let path = known("muse").unwrap().path(&dir.0, &none);
        assert_eq!(path, dir.0.join(".config/muse/settings.json"));

        install("muse", &dir.0, &none, Path::new("/nitu")).unwrap();
        assert_eq!(value(&path)["schema_version"], json!(1));
        uninstall("muse", &dir.0, &none).unwrap();
        assert!(!path.exists());

        let own = r#"{"schema_version":2,"model":"m","hooks":{"Stop":[{"hooks":[{"command":"mine"}]}]}}"#;
        fs::write(&path, own).unwrap();
        install("muse", &dir.0, &none, Path::new("/nitu")).unwrap();
        assert_eq!(value(&path)["schema_version"], json!(2));
        uninstall("muse", &dir.0, &none).unwrap();
        assert_eq!(value(&path), serde_json::from_str::<Value>(own).unwrap());
    }

    #[test]
    fn does_not_touch_a_broken_file() {
        let dir = TemporaryDir::new();
        let broken = [
            ("a.json", "{ broken", json_setup()),
            ("b.json", "[]", json_setup()),
            ("c.json", r#"{"hooks":"no"}"#, json_setup()),
            ("a.toml", "text = \"\"\"\nopen", toml_setup()),
            ("b.toml", "hooks = []\n", toml_setup()),
            ("c.toml", "[hooks]\n", toml_setup()),
            ("d.toml", "\n# >>> Nitu\nhalf", toml_setup()),
            ("e.toml", "[hooks.env]\n", toml_setup()),
            ("f.toml", "[ \"hooks\" ]\n", toml_setup()),
            ("g.toml", "list = [\n  [1]\n]\nhooks = []\n", toml_setup()),
        ];
        for (name, text, setup) in broken {
            let path = dir.0.join(name);
            fs::write(&path, text).unwrap();

            assert!(add(&path, &setup, Path::new("/nitu")).is_err(), "{name}");
            assert_eq!(fs::read_to_string(&path).unwrap(), text);
        }
    }

    #[cfg(unix)]
    #[test]
    fn writes_through_a_link_without_replacing_it() {
        let dir = TemporaryDir::new();
        let real = dir.0.join("real.json");
        let link = dir.0.join("hooks.json");
        fs::write(&real, OWN_JSON).unwrap();
        std::os::unix::fs::symlink(&real, &link).unwrap();

        add(&link, &json_setup(), Path::new("/nitu")).unwrap();

        assert!(fs::symlink_metadata(&link).unwrap().is_symlink());
        assert!(fs::read_to_string(&real).unwrap().contains("--nitu-hook"));
        remove(&link, &json_setup()).unwrap();
        assert!(fs::symlink_metadata(&link).unwrap().is_symlink());
        assert_eq!(value(&real), serde_json::from_str::<Value>(OWN_JSON).unwrap());
    }

    #[test]
    fn respects_the_variable_that_moves_the_folder_of_the_agent() {
        let home = std::env::temp_dir().join("home");
        let moved = std::env::temp_dir().join("moved");
        let path = |agent: &str, value: &str| {
            let variables = HashMap::from([(variable(agent).unwrap().to_owned(), value.to_owned())]);
            known(agent).unwrap().path(&home, &variables)
        };
        let text = moved.display().to_string();

        assert_eq!(path("qwen-code", &text), moved.join("settings.json"));
        assert_eq!(path("gemini", &text), moved.join(".gemini").join("settings.json"));
        assert_eq!(path("qwen-code", "relative"), home.join(".qwen").join("settings.json"));
        assert_eq!(
            known("gemini").unwrap().path(&home, &HashMap::new()),
            home.join(".gemini").join("settings.json")
        );
    }

    #[test]
    fn puts_the_notices_of_gemini_and_qwen_next_to_those_of_the_person() {
        let dir = TemporaryDir::new();
        let own = r#"{"theme":"a","hooks":{"Notification":[{"hooks":[{"command":"mine"}]}]}}"#;
        for agent in ["gemini", "qwen-code"] {
            let path = known(agent).unwrap().path(&dir.0, &HashMap::new());
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(&path, own).unwrap();

            install(agent, &dir.0, &HashMap::new(), Path::new("/nitu")).unwrap();
            let added = fs::read_to_string(&path).unwrap();
            assert!(added.contains("--nitu-hook") && added.contains("mine"));

            uninstall(agent, &dir.0, &HashMap::new()).unwrap();
            assert_eq!(value(&path), serde_json::from_str::<Value>(own).unwrap());
        }
    }

    #[test]
    fn takes_back_all_it_wrote_for_every_agent_installed_in_a_folder_with_spaces() {
        let dir = TemporaryDir::new();
        let program = Path::new(r"C:\Program Files\Nitu\nitu.exe");
        for found in FOLDERS {
            let home = dir.0.join("a home").join(found.agent);
            let path = found.path(&home, &HashMap::new());

            install(found.agent, &home, &HashMap::new(), program).unwrap();
            assert!(path.exists(), "{}", found.agent);

            uninstall(found.agent, &home, &HashMap::new()).unwrap();
            assert!(!path.exists(), "{}", found.agent);
        }
    }
}
