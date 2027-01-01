use super::*;

pub(crate) struct Installation {
    pub(crate) folder: PathBuf,
}

pub(crate) fn node_missing() -> Failure {
    Failure::ProgramMissing {
        program: "Node".to_owned(),
    }
}

pub(crate) fn is_allowed(data_dir: &Path, project: &Path) -> bool {
    let Ok(data) = fs::read(data_dir.join("data.json")) else {
        return false;
    };
    let Ok(data) = serde_json::from_slice::<Value>(&data) else {
        return false;
    };
    let unasked = data["askErrorCheck"] != Value::Bool(true);
    let project = normalize(project);
    data["projects"].as_array().is_some_and(|projects| {
        let find = |wanted: &Path| {
            projects.iter().find(|stored| {
                stored["path"]
                    .as_str()
                    .is_some_and(|path| normalize(Path::new(path)) == wanted)
            })
        };
        find(&project).is_some_and(|stored| {
            let original = stored["worktreeOf"]
                .as_str()
                .and_then(|path| find(&normalize(Path::new(path))))
                .unwrap_or(stored);
            original["checkErrors"].as_bool().unwrap_or(unasked)
        })
    })
}

pub(super) fn setup(
    project: &Path,
    global: Option<&Path>,
    has_node: impl FnOnce() -> bool,
) -> Result<TypeSetup, Failure> {
    let project = normalize(project);
    let mut configs = Vec::new();
    let mut missing = Vec::new();
    let mut angular_missing = Vec::new();
    for config in configs_in(&project, global)? {
        let folder = config.parent().unwrap_or(&project);
        let Some(text) = config.to_str().map(str::to_owned) else {
            continue;
        };
        if installation(&project, folder).is_some() {
            if !has_angular_compiler(&project, folder) && declares_angular(&project, folder) {
                angular_missing.push(text.clone());
            }
            configs.push(text);
        } else {
            missing.push(text);
        }
    }
    Ok(match (configs.is_empty(), missing.is_empty()) {
        (true, true) => TypeSetup::NoConfig,
        (true, false) => TypeSetup::NoTypescript { missing },
        _ if !has_node() => TypeSetup::NoNode,
        _ => TypeSetup::Ready {
            configs,
            missing,
            angular_missing,
        },
    })
}

pub(super) fn configs_in(project: &Path, global: Option<&Path>) -> Result<Vec<PathBuf>, Failure> {
    let (root, mut builder) = search::walker(project, global)?;
    builder.filter_entry(|entry| {
        entry.file_name() != OsStr::new(".git") && entry.file_name() != OsStr::new(DEPENDENCIES)
    });
    let mut found: Vec<PathBuf> = builder
        .build()
        .filter_map(Result::ok)
        .filter(|entry| entry.file_type().is_some_and(|kind| kind.is_file()))
        .map(|entry| entry.into_path())
        .filter(|path| match path.file_name().and_then(OsStr::to_str) {
            Some(TSCONFIG) => true,
            Some(JSCONFIG) => !path.with_file_name(TSCONFIG).is_file(),
            _ => false,
        })
        .collect();
    found.sort_unstable();
    let mut pending: VecDeque<PathBuf> = found.into();
    let mut seen = Vec::new();
    let mut checked = Vec::new();
    while let Some(config) = pending.pop_front() {
        if seen.contains(&config) {
            continue;
        }
        seen.push(config.clone());
        let contents = read_config(&config);
        let references: Vec<PathBuf> = contents
            .get("references")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .filter_map(|reference| reference.get("path")?.as_str())
            .filter_map(|path| referenced(&config, path))
            .filter(|path| path.starts_with(&root))
            .filter(|path| !path.components().any(|part| part.as_os_str() == DEPENDENCIES))
            .collect();
        let only_references = contents.get("references").is_some()
            && contents
                .get("files")
                .and_then(Value::as_array)
                .is_some_and(Vec::is_empty);
        pending.extend(references);
        if !only_references {
            checked.push(config);
        }
    }
    checked.sort_unstable();
    Ok(checked)
}

pub(super) fn referenced(config: &Path, reference: &str) -> Option<PathBuf> {
    let target = normalize(&config.parent()?.join(reference));
    let file = if target.is_dir() {
        target.join(TSCONFIG)
    } else {
        target
    };
    file.is_file().then_some(file)
}

pub(super) fn read_config(config: &Path) -> Value {
    fs::read_to_string(config)
        .ok()
        .and_then(|text| serde_json::from_str(&plain_json(&text)).ok())
        .unwrap_or(Value::Null)
}

pub(super) fn plain_json(text: &str) -> String {
    let mut plain = String::with_capacity(text.len());
    let mut chars = text.trim_start_matches('\u{feff}').chars().peekable();
    let mut in_string = false;
    let mut comma = None;
    while let Some(char) = chars.next() {
        if in_string {
            plain.push(char);
            match char {
                '\\' => plain.extend(chars.next()),
                '"' => in_string = false,
                _ => {}
            }
            continue;
        }
        match char {
            '/' if chars.peek() == Some(&'/') => {
                while chars.next_if(|&next| next != '\n').is_some() {}
            }
            '/' if chars.peek() == Some(&'*') => {
                chars.next();
                let mut last = ' ';
                for next in chars.by_ref() {
                    if last == '*' && next == '/' {
                        break;
                    }
                    last = next;
                }
                plain.push(' ');
            }
            _ => {
                if matches!(char, '}' | ']')
                    && let Some(at) = comma
                {
                    plain.replace_range(at..=at, " ");
                }
                if !char.is_whitespace() {
                    comma = (char == ',').then_some(plain.len());
                }
                in_string = char == '"';
                plain.push(char);
            }
        }
    }
    plain
}

pub(crate) fn installation(project: &Path, folder: &Path) -> Option<Installation> {
    folder
        .ancestors()
        .take_while(|dir| dir.starts_with(project))
        .map(|dir| dir.join(DEPENDENCIES).join("typescript"))
        .find(|dir| dir.join("package.json").is_file() && dir.join("bin").join("tsc").is_file())
        .map(|folder| Installation { folder })
}

pub(crate) fn package_above(project: &Path, folder: &Path, name: &str) -> Option<PathBuf> {
    folder
        .ancestors()
        .take_while(|dir| dir.starts_with(project))
        .find(|dir| dir.join(DEPENDENCIES).join(name).join("package.json").is_file())
        .map(Path::to_path_buf)
}
