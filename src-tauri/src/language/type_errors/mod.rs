use std::ops::{Deref, DerefMut};
use std::collections::VecDeque;
use std::collections::hash_map::DefaultHasher;
use std::ffi::OsStr;
use std::fs;
use std::hash::{Hash, Hasher};
use std::io::{self, Read};
use std::path::{Component, Path, PathBuf};
use std::process::{Child, Command, ExitStatus, Stdio};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

use ignore::gitignore::gitconfig_excludes_path;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager, State};

use crate::storage::data_file;
use crate::system::environment;
use crate::system::failure::Failure;
use crate::language::language_packages;
use crate::system::programs;
use crate::files::search;
#[cfg(windows)]
pub(crate) use crate::windows::system::processes::in_own_group;

mod process;
mod angular;
mod web;
mod config;
mod output;

pub(crate) use process::*;
use angular::*;
pub(crate) use web::*;
pub(crate) use config::*;
pub(crate) use output::*;

const TSCONFIG: &str = "tsconfig.json";
const JSCONFIG: &str = "jsconfig.json";
const DEPENDENCIES: &str = "node_modules";
const ERROR_MARK: &str = "): error TS";
const ANGULAR_SCRIPT: &str = include_str!("../../../scripts/angular-errors.mjs");
pub(crate) const WEB_SCRIPT: &str = include_str!("../../../scripts/web-errors.mjs");
const WEB_LANGUAGES: [&str; 3] = ["html", "css", "scss"];
const WAIT_STEP: Duration = Duration::from_millis(25);
pub(crate) const LOW_MEMORY_FLAG: &str = "--max-semi-space-size=1";

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum TypeSetup {
    Ready {
        configs: Vec<String>,
        missing: Vec<String>,
        #[serde(rename = "angularMissing")]
        angular_missing: Vec<String>,
    },
    NoConfig,
    NoTypescript {
        missing: Vec<String>,
    },
    NoNode,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct CodeError {
    path: String,
    line: u32,
    column: u32,
    code: String,
    message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    problem: Option<Value>,
    severity: &'static str,
    source: &'static str,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum TypeCheck {
    Ok { errors: Vec<CodeError> },
    Cancelled,
}

#[tauri::command]
pub async fn find_type_configs(
    checks: State<'_, TypeChecks>,
    project: PathBuf,
) -> Result<TypeSetup, Failure> {
    let checks = checks.inner().clone();
    in_background(move || {
        let global = gitconfig_excludes_path();
        setup(&project, global.as_deref(), || checks.node().is_some())
    })
    .await
}

#[tauri::command]
pub async fn check_type_config(
    app: AppHandle,
    checks: State<'_, TypeChecks>,
    project: PathBuf,
    config: PathBuf,
    id: u64,
) -> Result<TypeCheck, Failure> {
    let cache = app.path().app_cache_dir().map_err(Failure::system)?;
    let data = data_file::data_dir(&app)?;
    let checks = checks.inner().clone();
    in_background(move || {
        if !is_allowed(&data, &project) {
            return Err(Failure::CheckNotAllowed);
        }
        let angular = language_packages::is_ready(&data, "angular");
        check(&checks, &project, &config, &cache, id, angular)
    })
    .await
}

#[tauri::command]
pub async fn check_web_files(
    app: AppHandle,
    checks: State<'_, TypeChecks>,
    project: PathBuf,
    id: u64,
) -> Result<TypeCheck, Failure> {
    let cache = app.path().app_cache_dir().map_err(Failure::system)?;
    let data = data_file::data_dir(&app)?;
    let checks = checks.inner().clone();
    in_background(move || {
        if !is_allowed(&data, &project) {
            return Err(Failure::CheckNotAllowed);
        }
        let global = gitconfig_excludes_path();
        check_web(&checks, &project, global.as_deref(), &data, &cache, id)
    })
    .await
}

#[tauri::command(async)]
pub fn cancel_type_check(checks: State<'_, TypeChecks>, id: u64) {
    checks.cancel(id);
}

fn check(
    checks: &TypeChecks,
    project: &Path,
    config: &Path,
    cache: &Path,
    id: u64,
    with_angular: bool,
) -> Result<TypeCheck, Failure> {
    let project = normalize(project);
    let config = normalize(config);
    let folder = config
        .parent()
        .filter(|_| config.starts_with(&project) && config.is_file())
        .ok_or(Failure::TypeConfigGone)?;
    let typescript = installation(&project, folder).ok_or(Failure::NoTypescript)?;
    let (node, path) = checks.node().ok_or_else(node_missing)?;
    let mut command = environment::command(node);
    command
        .current_dir(folder)
        .env("PATH", path)
        .arg(LOW_MEMORY_FLAG);
    if with_angular && has_angular_compiler(&project, folder) {
        command
            .args(["--input-type=module", "--eval", ANGULAR_SCRIPT, "--"])
            .arg(&config);
        return check_angular(checks, id, &mut command);
    }
    let failed = |error: io::Error| Failure::TypescriptRunFailed {
        cause: Box::new(error.into()),
    };
    fs::create_dir_all(cache).map_err(failed)?;
    let build_info = build_info(cache, &config);
    command
        .arg(typescript.folder.join("bin").join("tsc"))
        .args(["--noEmit", "--incremental", "true", "--tsBuildInfoFile"])
        .arg(&build_info)
        .args(["--pretty", "false", "-p"])
        .arg(&config);
    let ran = checks.run(id, &mut command);
    if !matches!(ran, Ok(Some(_))) {
        let _ = fs::remove_file(&build_info);
    }
    let Some((status, output)) = ran.map_err(failed)? else {
        return Ok(TypeCheck::Cancelled);
    };
    let errors = parse_errors(folder, &config, &output);
    if errors.is_empty() && !status.success() {
        let _ = fs::remove_file(&build_info);
        return Err(Failure::TypescriptFailed {
            cause: Box::new(first_line(&output)),
        });
    }
    Ok(TypeCheck::Ok { errors })
}

fn first_line(output: &str) -> Failure {
    output
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .map_or(Failure::NoReason, Failure::system)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::{TemporaryDir, is_running};

    fn write(dir: &Path, name: &str, contents: &str) {
        let path = dir.join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, contents).unwrap();
    }

    fn install(dir: &Path, folder: &str) {
        let typescript = Path::new(folder).join("node_modules/typescript");
        write(dir, typescript.join("package.json").to_str().unwrap(), "{}");
        write(dir, typescript.join("bin/tsc").to_str().unwrap(), "");
    }

    fn path(dir: &Path, name: &str) -> String {
        normalize(&dir.join(name)).to_string_lossy().into_owned()
    }

    fn ready(dir: &Path) -> (Vec<String>, Vec<String>) {
        match setup(dir, None, || true).unwrap() {
            TypeSetup::Ready { configs, missing, .. } => (configs, missing),
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn finds_the_configurations_of_the_root_and_its_subfolders() {
        let dir = TemporaryDir::new();
        install(&dir.0, "");
        write(&dir.0, "tsconfig.json", "{}");
        write(&dir.0, "frontend/tsconfig.json", "{}");
        write(&dir.0, "scripts/jsconfig.json", "{}");
        write(&dir.0, "frontend/jsconfig.json", "{}");
        write(&dir.0, "node_modules/lib/tsconfig.json", "{}");

        assert_eq!(
            ready(&dir.0),
            (
                vec![
                    path(&dir.0, "frontend/tsconfig.json"),
                    path(&dir.0, "scripts/jsconfig.json"),
                    path(&dir.0, "tsconfig.json"),
                ],
                vec![]
            )
        );
    }

    #[test]
    fn follows_references_once_and_skips_a_configuration_that_only_has_them() {
        let dir = TemporaryDir::new();
        install(&dir.0, "");
        write(
            &dir.0,
            "tsconfig.json",
            r#"{ "files": [], "references": [{ "path": "./tsconfig.app.json" }, { "path": "lib" }, { "path": "gone" }] }"#,
        );
        write(
            &dir.0,
            "tsconfig.app.json",
            r#"{ "references": [{ "path": "lib/tsconfig.json" }] }"#,
        );
        write(&dir.0, "lib/tsconfig.json", "{}");

        assert_eq!(
            ready(&dir.0).0,
            vec![path(&dir.0, "lib/tsconfig.json"), path(&dir.0, "tsconfig.app.json")]
        );
    }

    #[test]
    fn leaves_out_what_git_ignores() {
        let dir = TemporaryDir::new();
        install(&dir.0, "");
        write(&dir.0, ".git/HEAD", "ref: refs/heads/main\n");
        write(&dir.0, ".gitignore", "dist/\n");
        write(&dir.0, "tsconfig.json", "{}");
        write(&dir.0, "dist/tsconfig.json", "{}");

        assert_eq!(ready(&dir.0).0, vec![path(&dir.0, "tsconfig.json")]);
    }

    #[test]
    fn reads_a_configuration_with_comments_and_trailing_commas() {
        let text = "\u{feff}{\n  // one\n  \"files\": [ /* none */ ],\n  \"a\": \"//, }\",\n  \"references\": [{ \"path\": \"./x\", },\n  ], // end\n}";

        let value: Value = serde_json::from_str(&plain_json(text)).unwrap();

        assert_eq!(value["files"], serde_json::json!([]));
        assert_eq!(value["a"], "//, }");
        assert_eq!(value["references"][0]["path"], "./x");
    }

    #[test]
    fn tells_what_is_missing() {
        let dir = TemporaryDir::new();
        assert_eq!(setup(&dir.0, None, || true).unwrap(), TypeSetup::NoConfig);

        write(&dir.0, "web/tsconfig.json", "{}");
        assert_eq!(
            setup(&dir.0, None, || true).unwrap(),
            TypeSetup::NoTypescript {
                missing: vec![path(&dir.0, "web/tsconfig.json")]
            }
        );

        install(&dir.0, "api");
        write(&dir.0, "api/tsconfig.json", "{}");
        assert_eq!(setup(&dir.0, None, || false).unwrap(), TypeSetup::NoNode);
        assert_eq!(
            ready(&dir.0),
            (
                vec![path(&dir.0, "api/tsconfig.json")],
                vec![path(&dir.0, "web/tsconfig.json")]
            )
        );
    }

    #[test]
    fn uses_the_typescript_of_a_parent_folder_but_none_above_the_project() {
        let dir = TemporaryDir::new();
        install(&dir.0, "");
        write(&dir.0, "project/packages/web/tsconfig.json", "{}");
        let project = dir.0.join("project");

        assert!(matches!(
            setup(&project, None, || true).unwrap(),
            TypeSetup::NoTypescript { .. }
        ));
        install(&dir.0, "project");
        assert_eq!(ready(&project).0.len(), 1);
    }

    fn error(path: &str, line: u32, column: u32, code: &str, message: &str) -> CodeError {
        CodeError {
            path: path.to_owned(),
            line,
            column,
            code: code.to_owned(),
            message: message.to_owned(),
            problem: None,
            severity: "error",
            source: "typescript",
        }
    }

    #[test]
    fn reads_the_errors_of_the_output() {
        let output = "src/a b (x)/año(1).ts(3,7): error TS2322: Type 'A' is not assignable to type 'B'.\n  Property 'x' is missing.\n    More.\n../shared/b.ts(1,1): error TS2304: Cannot find name '(1,2): error TS1'.\nC:/code/web/c.ts(2,3): error TS1005: ';' expected.\nerror TS5023: Unknown option.\nsomething else\n  indented noise\n";

        assert_eq!(
            parse_errors(Path::new("/code/web"), Path::new("/code/web/tsconfig.json"), output),
            vec![
                error(
                    &path(Path::new("/code/web"), "src/a b (x)/año(1).ts"),
                    3,
                    7,
                    "TS2322",
                    "Type 'A' is not assignable to type 'B'.\n  Property 'x' is missing.\n    More."
                ),
                error(&path(Path::new("/code"), "shared/b.ts"), 1, 1, "TS2304", "Cannot find name '(1,2): error TS1'."),
                error("C:/code/web/c.ts", 2, 3, "TS1005", "';' expected."),
                error("/code/web/tsconfig.json", 1, 1, "TS5023", "Unknown option."),
            ]
        );
    }

    #[test]
    fn allows_only_a_project_with_permission() {
        let dir = TemporaryDir::new();
        let allowed = |path: &str| is_allowed(&dir.0, Path::new(path));
        let projects = r#"[{"path":"/code","checkErrors":true},{"path":"/off","checkErrors":false},{"path":"/unset"}]"#;
        assert!(!allowed("/code"));

        write(&dir.0, "data.json", &format!(r#"{{"projects":{projects}}}"#));
        assert!(allowed("/code"));
        assert!(allowed("/code/"));
        assert!(!allowed("/off"));
        assert!(allowed("/unset"));
        assert!(!allowed("/other"));

        let asking = format!(r#"{{"askErrorCheck":true,"projects":{projects}}}"#);
        write(&dir.0, "data.json", &asking);
        assert!(!allowed("/unset"));
        assert!(allowed("/code"));
        assert!(!allowed("/off"));
        assert!(!allowed("/other"));
    }

    #[test]
    fn gives_a_worktree_the_permission_of_its_original() {
        let dir = TemporaryDir::new();
        let allowed = |path: &str| is_allowed(&dir.0, Path::new(path));
        let projects = r#"[{"path":"/on-fix","worktreeOf":"/on"},{"path":"/on","checkErrors":true},
            {"path":"/off","checkErrors":false},{"path":"/off-fix","worktreeOf":"/off","checkErrors":true},
            {"path":"/loose","worktreeOf":"/gone","checkErrors":true}]"#;
        write(
            &dir.0,
            "data.json",
            &format!(r#"{{"askErrorCheck":true,"projects":{projects}}}"#),
        );

        assert!(allowed("/on-fix"));
        assert!(!allowed("/off-fix"));
        assert!(allowed("/loose"));
    }

    #[test]
    fn keeps_one_build_information_file_for_each_configuration() {
        let cache = Path::new("/cache");
        let app = build_info(cache, Path::new("/code/tsconfig.app.json"));

        assert_eq!(app, build_info(cache, Path::new("/code/tsconfig.app.json")));
        assert_ne!(app, build_info(cache, Path::new("/code/tsconfig.spec.json")));
        assert_eq!(app.parent(), Some(cache));
    }

    #[test]
    fn cancels_a_running_check_with_its_children() {
        let dir = TemporaryDir::new();
        let checks = TypeChecks::default();
        let file = dir.0.join("pid");
        #[cfg(unix)]
        let waiting = {
            let script = format!("sleep 30 & echo $! > '{}'; wait", file.display());
            ("sh", ["-c".to_owned(), script])
        };
        #[cfg(windows)]
        let waiting = {
            let script = format!(
                "const child = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {{}}, 30000)'], {{ detached: true, stdio: 'ignore' }}); \
                 require('fs').writeFileSync('{}', child.pid + '\\n'); setInterval(() => {{}}, 1000)",
                file.display().to_string().replace('\\', "/")
            );
            ("node", ["-e".to_owned(), script])
        };
        let running = checks.clone();
        let started = thread::spawn(move || {
            running
                .run(5, Command::new(waiting.0).args(waiting.1))
                .unwrap()
        });
        let pid = loop {
            match fs::read_to_string(&file) {
                Ok(pid) if pid.ends_with('\n') => break pid,
                _ => thread::sleep(WAIT_STEP),
            }
        };

        checks.cancel(5);

        assert!(started.join().unwrap().is_none());
        for _ in 0..100 {
            if !is_running(&pid) {
                break;
            }
            thread::sleep(WAIT_STEP);
        }
        assert!(!is_running(&pid));
        let nothing = || {
            let mut command = Command::new("node");
            command.args(["-e", ""]);
            command
        };
        assert!(checks.run(5, &mut nothing()).unwrap().is_none());
        assert!(checks.run(6, &mut nothing()).unwrap().is_some());
        checks.close();
        assert!(checks.run(7, &mut nothing()).unwrap().is_none());
    }

    fn angular_app(files: &[(&str, &str)]) -> TemporaryDir {
        let dir = TemporaryDir::new();
        let installed = Path::new(env!("CARGO_MANIFEST_DIR")).join("../node_modules");
        #[cfg(unix)]
        std::os::unix::fs::symlink(installed, dir.0.join(DEPENDENCIES)).unwrap();
        #[cfg(windows)]
        crate::windows::files::links::junction(&normalize(&installed), &dir.0.join(DEPENDENCIES)).unwrap();
        write(
            &dir.0,
            TSCONFIG,
            r#"{"compilerOptions":{"strict":true,"target":"ES2022","module":"preserve","skipLibCheck":true,"experimentalDecorators":true,"types":[]},"angularCompilerOptions":{"strictTemplates":true},"include":["src/**/*.ts"]}"#,
        );
        for (name, contents) in files {
            write(&dir.0, name, contents);
        }
        dir
    }

    fn checked(dir: &Path, with_angular: bool) -> Vec<(String, u32, String, &'static str)> {
        let checks = TypeChecks::default();
        *lock(&checks.0.user_path) = std::env::var("PATH").ok();
        let cache = dir.join("cache");
        let TypeCheck::Ok { errors } =
            check(&checks, dir, &dir.join(TSCONFIG), &cache, 1, with_angular).unwrap()
        else {
            panic!();
        };
        let mut found: Vec<_> = errors
            .into_iter()
            .map(|error| {
                let file = Path::new(&error.path).strip_prefix(dir).unwrap();
                let file = file.to_string_lossy().replace('\\', "/");
                (file, error.line, error.code, error.source)
            })
            .collect();
        found.sort();
        found
    }

    #[test]
    fn gives_template_and_typescript_errors_in_one_pass_without_writing() {
        let dir = angular_app(&[
            (
                "src/card.ts",
                "import { Component, input } from '@angular/core';\n\n@Component({ selector: 'app-card', templateUrl: './card.html' })\nexport class Card {\n  readonly name = input.required<string>();\n}\n",
            ),
            ("src/card.html", "<p>{{ name() }}</p>\n<p>{{ nme() }}</p>\n"),
            (
                "src/app.ts",
                "import { Component } from '@angular/core';\nimport { Card } from './card';\n\n@Component({\n  selector: 'app-root',\n  imports: [Card],\n  template: `\n    <app-card />\n  `,\n})\nexport class App {\n  units: number = 'tres';\n}\n",
            ),
        ]);
        let entry = |file: &str, line, code: &str, source| (file.to_owned(), line, code.to_owned(), source);

        assert_eq!(
            checked(&dir.0, true),
            [
                entry("src/app.ts", 8, "NG8008", "angular"),
                entry("src/app.ts", 12, "TS2322", "typescript"),
                entry("src/card.html", 2, "TS2551", "angular"),
            ]
        );
        assert!(!dir.0.join("cache").exists());
        let mut names: Vec<_> = fs::read_dir(&dir.0)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        assert_eq!(names, ["node_modules", "src", "tsconfig.json"]);
        assert_eq!(checked(&dir.0, false), [entry("src/app.ts", 12, "TS2322", "typescript")]);
    }

    #[test]
    fn says_why_angular_failed_and_cancels_it() {
        let checks = TypeChecks::default();
        let run = |id, script: &str| {
            check_angular(&checks, id, Command::new("node").args(["-e", script]))
        };

        assert_eq!(run(1, "console.log('\\n[]')"), Ok(TypeCheck::Ok { errors: Vec::new() }));
        assert_eq!(
            run(2, "console.error('The Angular Compiler requires TypeScript'); process.exit(1)"),
            Err(Failure::AngularFailed {
                cause: Box::new(Failure::system("The Angular Compiler requires TypeScript"))
            })
        );
        checks.cancel(3);
        assert_eq!(run(3, "console.log('[]')"), Ok(TypeCheck::Cancelled));
    }

    #[test]
    fn says_where_angular_is_declared_but_not_installed() {
        let dir = TemporaryDir::new();
        install(&dir.0, "web");
        write(&dir.0, "web/tsconfig.json", "{}");
        write(&dir.0, "web/package.json", r#"{"dependencies":{"@angular/core":"22.3.4"}}"#);
        install(&dir.0, "api");
        write(&dir.0, "api/tsconfig.json", "{}");
        let lacking = |dir: &Path| match setup(dir, None, || true).unwrap() {
            TypeSetup::Ready { angular_missing, .. } => angular_missing,
            other => panic!("{other:?}"),
        };

        assert_eq!(lacking(&dir.0), [path(&dir.0, "web/tsconfig.json")]);

        write(&dir.0, "web/node_modules/@angular/compiler-cli/package.json", "{}");
        assert!(lacking(&dir.0).is_empty());
    }

    #[test]
    fn lists_the_web_files_without_dependencies_or_ignored_ones() {
        let dir = TemporaryDir::new();
        write(&dir.0, ".git/HEAD", "ref: refs/heads/main\n");
        write(&dir.0, ".gitignore", "dist/\n");
        for name in ["index.HTML", "styles/a.scss", "styles/b.css", "main.ts", "dist/c.css"] {
            write(&dir.0, name, "");
        }
        write(&dir.0, "node_modules/lib/d.css", "");

        assert_eq!(
            web_files(&dir.0, None).unwrap(),
            [
                path(&dir.0, "index.HTML"),
                path(&dir.0, "styles/a.scss"),
                path(&dir.0, "styles/b.css"),
            ]
        );
    }

    #[test]
    fn reads_the_errors_and_warnings_of_the_web_script() {
        let output = "noise\n[{\"path\":\"/a/b.css\",\"line\":2,\"column\":3,\"message\":\"x\",\"severity\":\"warning\"}]\n";

        let found = parse_report(output, |_| "web").unwrap();

        assert_eq!(found[0].severity, "warning");
        assert_eq!(found[0].source, "web");
        assert_eq!(found[0].code, "");
    }

    #[test]
    fn checks_html_and_scss_without_writing_in_the_project() {
        let dir = TemporaryDir::new();
        let project = dir.0.join("web");
        write(&project, "index.html", "<div>\n  <span>x\n</div>\n<ul><li>a<li>b</ul>\n");
        write(&project, "a.scss", "@use 'part';\n.a { color: part.$none; }\n");
        write(&project, "_part.scss", "");
        let installed = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
        let request = dir.0.join("request.json");
        let files: Vec<_> = ["_part.scss", "a.scss", "index.html"]
            .map(|name| path(&project, name))
            .into();
        let contents = serde_json::json!({
            "root": project,
            "files": files,
            "packages": { "html": installed, "css": installed, "scss": installed },
        });
        fs::write(&request, contents.to_string()).unwrap();

        let output = Command::new("node")
            .args(["--input-type=module", "--eval", WEB_SCRIPT, "--", "--check"])
            .arg(&request)
            .output()
            .unwrap();

        let found: Vec<_> = parse_report(&String::from_utf8_lossy(&output.stdout), |_| "web")
            .unwrap()
            .into_iter()
            .map(|error| (error.path, error.line, error.problem.unwrap()))
            .collect();
        assert_eq!(
            found,
            [
                (
                    path(&project, "index.html"),
                    2,
                    serde_json::json!({ "code": "unclosedTag", "tag": "span" })
                ),
                (
                    path(&project, "a.scss"),
                    2,
                    serde_json::json!({ "code": "undefinedVariable" })
                ),
            ]
        );
        assert_eq!(fs::read_dir(&project).unwrap().count(), 3);
    }

    #[cfg(windows)]
    #[test]
    fn reads_the_styles_of_a_project_written_with_other_capitals() {
        let dir = TemporaryDir::new();
        let project = dir.0.join("Mi Web ñ");
        write(&project, "a.scss", "@use 'Part';\n");
        write(&project, "_part.scss", "\n.b { color: $none; }\n");
        let installed = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
        let request = dir.0.join("request.json");
        let contents = serde_json::json!({
            "root": project.to_str().unwrap().to_uppercase(),
            "files": [path(&project, "a.scss")],
            "packages": { "css": installed, "scss": installed },
        });
        fs::write(&request, contents.to_string()).unwrap();

        let output = Command::new("node")
            .args(["--input-type=module", "--eval", WEB_SCRIPT, "--", "--check"])
            .arg(&request)
            .output()
            .unwrap();

        let found: Vec<_> = parse_report(&String::from_utf8_lossy(&output.stdout), |_| "web")
            .unwrap()
            .into_iter()
            .map(|error| (error.path.to_lowercase(), error.line))
            .collect();
        assert_eq!(found, [(path(&project, "_part.scss").to_lowercase(), 2)]);
    }
}
