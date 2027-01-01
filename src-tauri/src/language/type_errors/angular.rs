use super::*;

#[derive(Deserialize)]
pub(super) struct Report {
    pub(super) path: String,
    pub(super) line: u32,
    pub(super) column: u32,
    #[serde(default)]
    pub(super) code: String,
    #[serde(default)]
    pub(super) message: String,
    #[serde(default)]
    pub(super) problem: Option<Value>,
    #[serde(default)]
    pub(super) severity: String,
    #[serde(default)]
    pub(super) source: String,
}

pub(super) fn check_angular(checks: &TypeChecks, id: u64, command: &mut Command) -> Result<TypeCheck, Failure> {
    let ran = checks
        .run(id, command)
        .map_err(|error| Failure::AngularRunFailed {
            cause: Box::new(error.into()),
        })?;
    let Some((status, output)) = ran else {
        return Ok(TypeCheck::Cancelled);
    };
    parse_angular(&output)
        .filter(|_| status.success())
        .map(|errors| TypeCheck::Ok { errors })
        .ok_or_else(|| Failure::AngularFailed {
            cause: Box::new(first_line(&output)),
        })
}

pub(super) fn parse_angular(output: &str) -> Option<Vec<CodeError>> {
    parse_report(output, |report| match report {
        "angular" => "angular",
        _ => "typescript",
    })
}

pub(super) fn parse_report(output: &str, source: fn(&str) -> &'static str) -> Option<Vec<CodeError>> {
    let reports = output
        .lines()
        .rev()
        .find_map(|line| serde_json::from_str::<Vec<Report>>(line).ok())?;
    let errors = reports.into_iter().map(|report| CodeError {
        path: normalize(Path::new(&report.path)).to_string_lossy().into_owned(),
        line: report.line,
        column: report.column,
        code: report.code,
        message: report.message,
        problem: report.problem,
        severity: if report.severity == "warning" {
            "warning"
        } else {
            "error"
        },
        source: source(&report.source),
    });
    Some(errors.collect())
}

pub(super) fn build_info(cache: &Path, config: &Path) -> PathBuf {
    let mut hasher = DefaultHasher::new();
    config.hash(&mut hasher);
    cache.join(format!("type-check-{:016x}.tsbuildinfo", hasher.finish()))
}

pub(super) fn has_angular_compiler(project: &Path, folder: &Path) -> bool {
    package_above(project, folder, "@angular/compiler-cli").is_some()
}

pub(super) fn declares_angular(project: &Path, folder: &Path) -> bool {
    folder
        .ancestors()
        .take_while(|dir| dir.starts_with(project))
        .any(|dir| {
            let package = read_config(&dir.join("package.json"));
            ["dependencies", "devDependencies", "peerDependencies"]
                .iter()
                .any(|group| package[group].get("@angular/core").is_some())
        })
}
