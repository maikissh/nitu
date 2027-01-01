use super::*;

pub(crate) fn web_files(project: &Path, global: Option<&Path>) -> Result<Vec<String>, Failure> {
    let (_, mut builder) = search::walker(project, global)?;
    builder.filter_entry(|entry| {
        entry.file_name() != OsStr::new(".git") && entry.file_name() != OsStr::new(DEPENDENCIES)
    });
    let mut files: Vec<String> = builder
        .build()
        .filter_map(Result::ok)
        .filter(|entry| entry.file_type().is_some_and(|kind| kind.is_file()))
        .map(|entry| entry.into_path())
        .filter(|path| {
            path.extension()
                .and_then(OsStr::to_str)
                .is_some_and(|extension| {
                    WEB_LANGUAGES.contains(&extension.to_ascii_lowercase().as_str())
                })
        })
        .filter_map(|path| path.to_str().map(str::to_owned))
        .collect();
    files.sort_unstable();
    Ok(files)
}

pub(crate) fn web_packages(data: &Path) -> Value {
    let folder = |package| language_packages::package_folder(data, package);
    serde_json::json!({
        "html": folder(&language_packages::HTML),
        "css": folder(&language_packages::CSS),
        "scss": folder(&language_packages::SCSS),
    })
}

pub(super) fn check_web(
    checks: &TypeChecks,
    project: &Path,
    global: Option<&Path>,
    data: &Path,
    cache: &Path,
    id: u64,
) -> Result<TypeCheck, Failure> {
    let project = normalize(project);
    let ready: Vec<&str> = WEB_LANGUAGES
        .into_iter()
        .filter(|language| language_packages::is_ready(data, language))
        .collect();
    let mut files = web_files(&project, global)?;
    files.retain(|file| {
        let file = file.to_ascii_lowercase();
        ready.iter().any(|language| file.ends_with(&format!(".{language}")))
    });
    if files.is_empty() {
        return Ok(TypeCheck::Ok { errors: Vec::new() });
    }
    let (node, path) = checks.node().ok_or_else(node_missing)?;
    let failed = |error: io::Error| Failure::WebCheckFailed {
        cause: Box::new(error.into()),
    };
    fs::create_dir_all(cache).map_err(failed)?;
    let request = cache.join(format!("web-check-{id}.json"));
    let contents = serde_json::json!({
        "root": project,
        "files": files,
        "packages": web_packages(data),
    });
    fs::write(&request, contents.to_string()).map_err(failed)?;
    let mut command = environment::command(node);
    command
        .current_dir(&project)
        .env("PATH", path)
        .arg(LOW_MEMORY_FLAG)
        .args(["--input-type=module", "--eval", WEB_SCRIPT, "--", "--check"])
        .arg(&request);
    let ran = checks.run(id, &mut command);
    let _ = fs::remove_file(&request);
    let Some((status, output)) = ran.map_err(failed)? else {
        return Ok(TypeCheck::Cancelled);
    };
    parse_report(&output, |_| "web")
        .filter(|_| status.success())
        .map(|errors| TypeCheck::Ok { errors })
        .ok_or_else(|| Failure::WebCheckCrashed {
            cause: Box::new(first_line(&output)),
        })
}
