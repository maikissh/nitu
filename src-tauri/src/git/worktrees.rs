use std::ffi::OsString;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde::{Deserialize, Serialize};

use crate::git::changes::{GitError, git, read};
use crate::system::failure::Failure;
use crate::files::folders::{describe, exists, real};
use crate::git::repository::{SHORT_HASH, common_git_dir, git_dir, repository_root};
#[cfg(windows)]
use crate::windows::files::names::folder_name;
use crate::git::worktree_include::{NotCopied, copy_included};

#[derive(Debug, PartialEq, Serialize)]
pub struct Worktree {
    path: String,
    root: String,
    branch: Option<String>,
    commit: String,
    original: bool,
    locked: Option<String>,
    missing: bool,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Branch {
    name: String,
    remote: bool,
    local: String,
    worktree: Option<String>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum Branches {
    NoGit,
    NoRepository,
    NoCommits,
    Ok {
        folder: String,
        current: Option<String>,
        branches: Vec<Branch>,
    },
}

#[derive(Deserialize)]
pub struct BranchRef {
    name: String,
    remote: bool,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum WorktreeBranch {
    New { name: String, base: BranchRef },
    Local { name: String },
    Remote { name: String },
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NewWorktree {
    worktree: Worktree,
    not_copied: Vec<NotCopied>,
}

struct Repository {
    root: PathBuf,
    current: Option<String>,
}

#[derive(Default)]
struct Record {
    folder: PathBuf,
    branch: Option<String>,
    commit: String,
    bare: bool,
    locked: Option<String>,
    prunable: bool,
}

#[tauri::command(async)]
pub fn git_worktrees(path: PathBuf, known: Vec<PathBuf>) -> Result<Vec<Worktree>, Failure> {
    list("git", &path, &known)
}

#[tauri::command(async)]
pub fn git_branches(path: PathBuf) -> Result<Branches, Failure> {
    branch_list("git", &path)
}

#[tauri::command(async)]
pub fn git_add_worktree(path: PathBuf, branch: WorktreeBranch) -> Result<NewWorktree, Failure> {
    add("git", &path, &branch)
}

#[tauri::command(async)]
pub fn git_remove_worktree(path: PathBuf, root: PathBuf, force: bool) -> Result<(), Failure> {
    remove("git", &path, &root, force)
}

#[tauri::command(async)]
pub fn git_worktree_has_submodules(root: PathBuf) -> Result<bool, Failure> {
    has_submodules("git", &root)
}

fn has_submodules(program: &str, root: &Path) -> Result<bool, Failure> {
    let kept = git_dir(root)
        .and_then(|own| fs::read_dir(own.join("modules")).ok())
        .is_some_and(|mut entries| entries.next().is_some());
    if kept {
        return Ok(true);
    }
    let index = answer(program, git(program, root).args(["ls-files", "--stage", "-z"]))?;
    Ok(index
        .split('\0')
        .filter(|entry| entry.starts_with("160000 "))
        .filter_map(|entry| entry.split_once('\t'))
        .any(|(_, path)| root.join(path).join(".git").exists()))
}

fn branch_list(program: &str, project: &Path) -> Result<Branches, Failure> {
    let repository = match repository(program, project) {
        Ok(repository) => repository,
        Err(Failure::ProgramMissing { .. }) => return Ok(Branches::NoGit),
        Err(Failure::NotARepository) => return Ok(Branches::NoRepository),
        Err(Failure::RepositoryWithoutCommits) => return Ok(Branches::NoCommits),
        Err(failure) => return Err(failure),
    };
    Ok(Branches::Ok {
        folder: worktrees_folder(&repository.root)
            .to_string_lossy()
            .into_owned(),
        current: repository.current,
        branches: branches(program, &repository.root)?,
    })
}

fn repository(program: &str, project: &Path) -> Result<Repository, Failure> {
    let real_project = real(project).map_err(|error| describe(&error))?;
    let current = repository_root(&real_project).ok_or(Failure::NotARepository)?;
    let commit = answer(
        program,
        git(program, current).args(["rev-list", "--max-count=1", "--all"]),
    )?;
    if commit.is_empty() {
        return Err(Failure::RepositoryWithoutCommits);
    }
    let original = list(program, project, &[])?
        .into_iter()
        .find(|worktree| worktree.original);
    Ok(match original {
        Some(original) => Repository {
            root: PathBuf::from(original.root),
            current: original.branch,
        },
        None => Repository {
            root: current.to_path_buf(),
            current: None,
        },
    })
}

fn answer(program: &str, command: &mut Command) -> Result<String, Failure> {
    read(command).map_err(|error| match error {
        GitError::Missing => Failure::ProgramMissing {
            program: program.to_owned(),
        },
        GitError::Failed(reason) => Failure::GitRunFailed {
            cause: Box::new(Failure::system(reason)),
        },
    })
}

fn branches(program: &str, root: &Path) -> Result<Vec<Branch>, Failure> {
    let remotes = answer(program, git(program, root).arg("remote"))?;
    let refs = answer(
        program,
        git(program, root).args([
            "for-each-ref",
            "--format=%(refname)%00%(symref)%00%(worktreepath)",
            "refs/heads",
            "refs/remotes",
        ]),
    )?;
    Ok(refs
        .lines()
        .filter_map(|line| {
            let mut fields = line.split('\0');
            let reference = fields.next()?;
            let symbolic = fields.next().is_some_and(|target| !target.is_empty());
            let worktree = fields.next().filter(|folder| !folder.is_empty());
            if let Some(name) = reference.strip_prefix("refs/heads/") {
                return Some(Branch {
                    name: name.to_owned(),
                    remote: false,
                    local: name.to_owned(),
                    worktree: worktree
                        .map(|folder| Path::new(folder).components().collect::<PathBuf>())
                        .map(|folder| folder.to_string_lossy().into_owned()),
                });
            }
            let name = reference.strip_prefix("refs/remotes/")?;
            (!symbolic).then(|| Branch {
                name: name.to_owned(),
                remote: true,
                local: without_remote(name, &remotes).to_owned(),
                worktree: None,
            })
        })
        .collect())
}

fn without_remote<'a>(branch: &'a str, remotes: &str) -> &'a str {
    remotes
        .lines()
        .filter_map(|remote| branch.strip_prefix(remote)?.strip_prefix('/'))
        .min_by_key(|local| local.len())
        .unwrap_or(branch)
}

fn add(program: &str, project: &Path, wanted: &WorktreeBranch) -> Result<NewWorktree, Failure> {
    let root = repository(program, project)?.root;
    let branches = branches(program, &root)?;
    let find = |name: &str, remote: bool| {
        branches
            .iter()
            .find(|branch| branch.remote == remote && branch.name == name)
    };
    let name = match wanted {
        WorktreeBranch::New { name, .. } | WorktreeBranch::Local { name } => name,
        WorktreeBranch::Remote { name } => match find(name, true) {
            Some(branch) => &branch.local,
            None => return Err(Failure::BranchGone { branch: name.clone() }),
        },
    };
    check_branch_name(program, &root, name)?;
    let creates = !matches!(wanted, WorktreeBranch::Local { .. });
    match find(name, false) {
        Some(_) if creates => {
            return Err(Failure::BranchExists {
                branch: name.clone(),
            });
        }
        Some(Branch {
            worktree: Some(folder),
            ..
        }) => {
            return Err(Failure::BranchInUse {
                branch: name.clone(),
                path: folder.clone(),
            });
        }
        None if !creates => {
            return Err(Failure::BranchGone {
                branch: name.clone(),
            });
        }
        _ => {}
    }
    let parent = worktrees_folder(&root);
    let folder = parent.join(folder_name(name));
    if folder.symlink_metadata().is_ok() {
        return Err(Failure::FolderExists {
            path: folder.to_string_lossy().into_owned(),
        });
    }
    let had_parent = parent.exists();
    let mut command = git(program, &root);
    #[cfg(windows)]
    crate::windows::files::folders::long_paths(&mut command);
    command
        .env("GIT_TERMINAL_PROMPT", "0")
        .args(["worktree", "add", "--quiet"]);
    let start = match wanted {
        WorktreeBranch::New { base, .. } => {
            command.args(["--no-track", "-b", name]);
            let kind = if base.remote { "remotes" } else { "heads" };
            format!("refs/{kind}/{}", base.name)
        }
        WorktreeBranch::Remote { name: remote } => {
            command.args(["--track", "-b", name]);
            format!("refs/remotes/{remote}")
        }
        WorktreeBranch::Local { .. } => name.clone(),
    };
    command.arg("--").arg(&folder).arg(start);
    if let Err(failure) = run_add(program, &mut command) {
        undo_add(program, &root, &folder, creates.then_some(name.as_str()));
        if !had_parent {
            let _ = fs::remove_dir(&parent);
        }
        return Err(failure);
    }
    let not_copied = copy_included(program, &root, &folder);
    let real_folder = real_path(&folder);
    list(program, project, &[])?
        .into_iter()
        .find(|worktree| real_path(Path::new(&worktree.root)) == real_folder)
        .map(|worktree| NewWorktree {
            worktree,
            not_copied,
        })
        .ok_or(Failure::WorktreeFailed {
            cause: Box::new(Failure::NoReason),
        })
}

fn remove(program: &str, project: &Path, root: &Path, force: bool) -> Result<(), Failure> {
    let worktrees = list(program, project, &[])?;
    let wanted = real_path(root);
    let target = worktrees
        .iter()
        .find(|worktree| !worktree.original && real_path(Path::new(&worktree.root)) == wanted)
        .ok_or(Failure::NotAWorktree)?;
    if let Some(reason) = &target.locked {
        return Err(Failure::WorktreeLocked {
            reason: reason.clone(),
        });
    }
    let folder = Path::new(&target.root);
    if folder.symlink_metadata().is_err() {
        return Err(Failure::FolderMissing);
    }
    let common = shared_git_folder(project).ok_or(Failure::NotAWorktree)?;
    let linked = git_dir(folder).is_some_and(|own| own.join("commondir").is_file());
    if !linked || shared_git_folder(folder).as_ref() != Some(&common) {
        return Err(Failure::NotAWorktree);
    }
    let held = worktrees
        .iter()
        .map(|worktree| real_path(Path::new(&worktree.root)))
        .chain([common.clone()])
        .find(|other| *other != wanted && other.starts_with(&wanted));
    if let Some(other) = held {
        return Err(Failure::WorktreeHoldsRepository {
            path: other.to_string_lossy().into_owned(),
        });
    }
    #[cfg(windows)]
    if crate::windows::files::folders::is_in_use(folder) {
        return Err(Failure::FolderInUse {
            programs: Vec::new(),
        });
    }
    remove_folder(program, &common, folder, force)
}

fn remove_folder(program: &str, common: &Path, folder: &Path, force: bool) -> Result<(), Failure> {
    let mut command = git(program, common);
    #[cfg(windows)]
    crate::windows::files::folders::long_paths(&mut command);
    command.args(["-c", "status.showUntrackedFiles=all", "worktree", "remove"]);
    if force {
        command.arg("--force");
    }
    command.arg("--").arg(folder);
    let failed = |cause| Failure::WorktreeNotRemoved {
        cause: Box::new(cause),
    };
    #[cfg(windows)]
    let registration = crate::windows::files::folders::Registration::of(folder);
    let output = command.output().map_err(|error| failed(error.into()))?;
    #[cfg(windows)]
    if output.status.success() && folder.symlink_metadata().is_ok() {
        return fs::remove_dir_all(folder).map_err(|error| {
            registration.restore();
            failed(error.into())
        });
    }
    if output.status.success() || folder.symlink_metadata().is_err() {
        return Ok(());
    }
    #[cfg(windows)]
    registration.restore();
    Err(failed(reason(&String::from_utf8_lossy(&output.stderr))))
}

fn shared_git_folder(folder: &Path) -> Option<PathBuf> {
    let folder = real(folder).ok()?;
    real(&common_git_dir(repository_root(&folder)?)?).ok()
}

#[cfg(not(windows))]
fn folder_name(branch: &str) -> String {
    branch.replace('/', "-")
}

fn worktrees_folder(root: &Path) -> PathBuf {
    let mut folder = OsString::from(root);
    folder.push(".worktrees");
    PathBuf::from(folder)
}

fn check_branch_name(program: &str, root: &Path, name: &str) -> Result<(), Failure> {
    let output = git(program, root)
        .args(["check-ref-format", "--branch"])
        .arg(name)
        .output()
        .map_err(|error| Failure::GitRunFailed {
            cause: Box::new(error.into()),
        })?;
    let expanded = String::from_utf8_lossy(&output.stdout);
    if output.status.success() && expanded.trim_end_matches(['\n', '\r']) == name {
        Ok(())
    } else {
        Err(Failure::BranchNameInvalid)
    }
}

fn run_add(program: &str, command: &mut Command) -> Result<(), Failure> {
    let failed = |cause| Failure::WorktreeFailed {
        cause: Box::new(cause),
    };
    let output = command.output().map_err(|error| match error.kind() {
        ErrorKind::NotFound => Failure::ProgramMissing {
            program: program.to_owned(),
        },
        _ => failed(error.into()),
    })?;
    if output.status.success() {
        return Ok(());
    }
    Err(failed(reason(&String::from_utf8_lossy(&output.stderr))))
}

fn reason(errors: &str) -> Failure {
    let lines: Vec<&str> = errors
        .split(['\n', '\r'])
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .collect();
    let mut told: Vec<&str> = lines
        .iter()
        .filter_map(|line| {
            line.strip_prefix("fatal: ")
                .or_else(|| line.strip_prefix("error: "))
        })
        .collect();
    if told.is_empty() {
        told = lines;
    }
    if told.is_empty() {
        Failure::NoReason
    } else {
        Failure::system(told.join(" "))
    }
}

fn undo_add(program: &str, root: &Path, folder: &Path, branch: Option<&str>) {
    if folder.symlink_metadata().is_ok() {
        let _ = git(program, root)
            .args(["worktree", "remove", "--force", "--force", "--"])
            .arg(folder)
            .output();
        let _ = fs::remove_dir_all(folder);
    }
    if let Some(branch) = branch {
        let _ = git(program, root)
            .args(["branch", "-D", "--", branch])
            .output();
    }
}

fn list(program: &str, project: &Path, known: &[PathBuf]) -> Result<Vec<Worktree>, Failure> {
    let real_project = real(project).map_err(|error| describe(&error))?;
    let Some(current) = repository_root(&real_project) else {
        return Ok(Vec::new());
    };
    let output = match read(git(program, current).args(["worktree", "list", "--porcelain", "-z"])) {
        Ok(output) => output,
        Err(GitError::Missing) => return Ok(Vec::new()),
        Err(GitError::Failed(reason)) => {
            return Err(Failure::GitRunFailed {
                cause: Box::new(Failure::system(reason)),
            });
        }
    };
    let offset = real_project.strip_prefix(current).unwrap_or(Path::new(""));
    let current_as_opened = project.ancestors().nth(offset.components().count());
    let known: Vec<(PathBuf, &Path)> = [project]
        .into_iter()
        .chain(known.iter().map(PathBuf::as_path))
        .chain(current_as_opened)
        .map(|path| (real_path(path), path))
        .collect();
    let as_known = |folder: &Path| {
        let real = real_path(folder);
        known
            .iter()
            .find(|(candidate, _)| *candidate == real)
            .map(|(_, path)| *path)
    };
    let mut worktrees = Vec::new();
    for (position, mut record) in parse(&output).into_iter().enumerate() {
        if record.bare {
            continue;
        }
        let original = position == 0;
        if original && is_git_folder(&record.folder) {
            match main_folder(program, &record.folder, current)? {
                Some(folder) => record.folder = folder,
                None => continue,
            }
        }
        let root: PathBuf = record.folder.components().collect();
        #[cfg(windows)]
        if crate::windows::files::folders::recover(&root) {
            record.prunable = false;
        }
        let inside: PathBuf = root.join(offset).components().collect();
        let opened = as_known(&inside)
            .or_else(|| as_known(&root))
            .unwrap_or(if inside.is_dir() { &inside } else { &root });
        worktrees.push(Worktree {
            path: opened.to_string_lossy().into_owned(),
            root: as_known(&root)
                .unwrap_or(&root)
                .to_string_lossy()
                .into_owned(),
            branch: record.branch,
            commit: record.commit,
            original,
            locked: record.locked,
            missing: record.prunable || !exists(&root),
        });
    }
    Ok(worktrees)
}

fn parse(output: &str) -> Vec<Record> {
    let mut records = Vec::new();
    let mut record = Record::default();
    for line in output.split('\0') {
        let (label, value) = line.split_once(' ').unwrap_or((line, ""));
        match label {
            "" if !record.folder.as_os_str().is_empty() => {
                records.push(std::mem::take(&mut record));
            }
            "worktree" => record.folder = PathBuf::from(value),
            "HEAD" => record.commit = value.chars().take(SHORT_HASH).collect(),
            "branch" => {
                let branch = value.strip_prefix("refs/heads/").unwrap_or(value);
                record.branch = Some(branch.to_owned());
            }
            "bare" => record.bare = true,
            "locked" => record.locked = Some(value.to_owned()),
            "prunable" => record.prunable = true,
            _ => {}
        }
    }
    records
}

fn is_git_folder(folder: &Path) -> bool {
    folder.join("HEAD").is_file() && !folder.join(".git").exists()
}

fn main_folder(
    program: &str,
    git_folder: &Path,
    current: &Path,
) -> Result<Option<PathBuf>, Failure> {
    let output = git(program, git_folder)
        .args(["config", "--get", "core.worktree"])
        .output()
        .map_err(|error| Failure::GitRunFailed {
            cause: Box::new(error.into()),
        })?;
    let configured = String::from_utf8_lossy(&output.stdout);
    let configured = configured.trim_end_matches(['\n', '\r']);
    if output.status.success() && !configured.is_empty() {
        return Ok(Some(real_path(&git_folder.join(configured))));
    }
    let linked = git_dir(current).is_some_and(|folder| folder.join("commondir").is_file());
    Ok((!linked).then(|| current.to_path_buf()))
}

fn real_path(path: &Path) -> PathBuf {
    path.ancestors()
        .find_map(|ancestor| {
            let found = real(ancestor).ok()?;
            Some(found.join(path.strip_prefix(ancestor).ok()?))
        })
        .unwrap_or_else(|| path.to_path_buf())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn run(dir: &Path, args: &[&str]) {
        let output = crate::system::environment::command("git")
            .arg("-C")
            .arg(dir)
            .args(["-c", "user.email=test@example.com", "-c", "user.name=test"])
            .args(["-c", "protocol.file.allow=always"])
            .args(args)
            .output()
            .unwrap();
        assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    }

    fn repository(dir: &Path, name: &str) -> PathBuf {
        let path = dir.join(name);
        fs::create_dir_all(path.join("app")).unwrap();
        fs::write(path.join("app").join("main.ts"), "").unwrap();
        run(&path, &["init", "-q", "-b", "main"]);
        run(&path, &["add", "-A"]);
        run(&path, &["commit", "-qm", "first"]);
        path
    }

    fn add(repository: &Path, folder: &Path, args: &[&str]) {
        let folder = folder.to_str().unwrap();
        run(repository, &[&["worktree", "add", "-q", folder], args].concat());
    }

    fn worktrees(project: &Path, known: &[PathBuf]) -> Vec<Worktree> {
        git_worktrees(project.to_path_buf(), known.to_vec()).unwrap()
    }

    fn text(path: &Path) -> String {
        path.to_string_lossy().into_owned()
    }

    fn paths(found: &[Worktree]) -> Vec<&str> {
        found.iter().map(|worktree| worktree.path.as_str()).collect()
    }

    #[test]
    fn lists_the_original_first_and_then_every_worktree_with_its_branch() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let [first, second] = ["first one", "second"].map(|name| dir.0.join(name));
        add(&main, &first, &["-b", "dev/first"]);
        add(&main, &second, &["--detach"]);

        for project in [&main, &first] {
            let found = worktrees(project, &[]);

            assert_eq!(paths(&found), [text(&main), text(&first), text(&second)]);
            let branches: Vec<_> = found.iter().map(|one| one.branch.as_deref()).collect();
            assert_eq!(branches, [Some("main"), Some("dev/first"), None]);
            let originals: Vec<_> = found.iter().map(|one| one.original).collect();
            assert_eq!(originals, [true, false, false]);
            assert!(found.iter().all(|one| one.root == one.path));
            assert!(found.iter().all(|one| one.commit.len() == SHORT_HASH));
            assert!(found.iter().all(|one| one.locked.is_none() && !one.missing));
        }
    }

    #[test]
    fn says_which_worktrees_are_locked_and_why() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let [silent, explained] = ["a", "b"].map(|name| dir.0.join(name));
        add(&main, &silent, &[]);
        add(&main, &explained, &[]);
        run(&main, &["worktree", "lock", silent.to_str().unwrap()]);
        run(&main, &["worktree", "lock", "--reason", "on a USB", explained.to_str().unwrap()]);

        let locked: Vec<_> = worktrees(&main, &[]).into_iter().map(|one| one.locked).collect();

        assert_eq!(locked, [None, Some(String::new()), Some("on a USB".to_owned())]);
    }

    #[test]
    fn marks_as_missing_a_worktree_deleted_by_hand() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let [gone, locked] = ["gone", "locked"].map(|name| dir.0.join(name));
        add(&main, &gone, &[]);
        add(&main, &locked, &[]);
        run(&main, &["worktree", "lock", locked.to_str().unwrap()]);
        fs::remove_dir_all(&gone).unwrap();
        fs::remove_dir_all(&locked).unwrap();

        let found = worktrees(&main.join("app"), &[gone.join("app")]);

        assert_eq!(
            paths(&found),
            [text(&main.join("app")), text(&gone.join("app")), text(&locked)]
        );
        let missing: Vec<_> = found.iter().map(|one| one.missing).collect();
        assert_eq!(missing, [false, true, true]);
    }

    #[test]
    fn opens_the_same_subfolder_or_the_root_when_it_is_not_there() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let [with, without] = ["with", "without"].map(|name| dir.0.join(name));
        add(&main, &with, &[]);
        add(&main, &without, &[]);
        fs::remove_dir_all(without.join("app")).unwrap();

        let found = worktrees(&main.join("app"), &[]);

        assert_eq!(
            paths(&found),
            [text(&main.join("app")), text(&with.join("app")), text(&without)]
        );
        assert_eq!(found[1].root, text(&with));
        assert_eq!(found[0].root, text(&main));
    }

    #[test]
    fn keeps_the_path_of_an_open_folder_whatever_it_has_now() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let [loose, switched] = ["loose", "switched"].map(|name| dir.0.join(name));
        add(&main, &loose, &[]);
        add(&main, &switched, &[]);
        fs::remove_dir_all(switched.join("app")).unwrap();

        let known = [loose.clone(), switched.join("app")];
        let found = worktrees(&main.join("app"), &known);

        assert_eq!(
            paths(&found),
            [text(&main.join("app")), text(&loose), text(&switched.join("app"))]
        );
    }

    #[cfg(unix)]
    #[test]
    fn answers_with_the_paths_that_are_saved_through_symbolic_links() {
        use std::os::unix::fs::symlink;

        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let [gone, open] = ["gone", "open"].map(|name| dir.0.join(name));
        add(&main, &gone, &[]);
        add(&main, &open, &[]);
        fs::remove_dir_all(&gone).unwrap();
        let linked = dir.0.join("linked");
        symlink(&dir.0, &linked).unwrap();

        let known = [linked.join("gone"), linked.join("open")];
        let found = worktrees(&linked.join("repo"), &known);

        assert_eq!(
            paths(&found),
            [text(&linked.join("repo")), text(&known[0]), text(&known[1])]
        );
        assert_eq!(found[0].root, text(&linked.join("repo")));

        let shortcut = dir.0.join("shortcut");
        symlink(main.join("app"), &shortcut).unwrap();
        let found = worktrees(&shortcut, &[]);

        assert_eq!(found[0].path, text(&shortcut));
        assert_eq!(found[0].root, text(&main));
        assert_eq!(found[2].path, text(&open.join("app")));
    }

    #[test]
    fn does_not_take_a_submodule_for_a_worktree() {
        let dir = TemporaryDir::new();
        let library = repository(&dir.0, "library");
        let main = repository(&dir.0, "repo");
        run(&main, &["submodule", "add", "-q", library.to_str().unwrap(), "sub"]);
        let submodule = main.join("sub");

        let found = worktrees(&submodule, &[]);
        assert_eq!(paths(&found), [text(&submodule)]);
        assert!(found[0].original);

        let copy = dir.0.join("copy");
        add(&submodule, &copy, &[]);
        let found = worktrees(&copy, &[]);
        assert_eq!(paths(&found), [text(&submodule), text(&copy)]);
    }

    #[test]
    fn finds_the_folder_of_a_repository_that_keeps_its_data_apart() {
        let dir = TemporaryDir::new();
        let main = dir.0.join("repo");
        let data = dir.0.join("data.git");
        fs::create_dir_all(&main).unwrap();
        run(&main, &["init", "-q", "--separate-git-dir", data.to_str().unwrap()]);

        assert_eq!(paths(&worktrees(&main, &[])), [text(&main)]);
    }

    #[test]
    fn does_not_show_a_bare_repository() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let bare = dir.0.join("bare.git");
        run(&main, &["clone", "-q", "--bare", ".", bare.to_str().unwrap()]);
        let copy = dir.0.join("copy");
        add(&bare, &copy, &[]);

        let found = worktrees(&copy, &[]);

        assert_eq!(paths(&found), [text(&copy)]);
        assert!(!found[0].original);
        assert_eq!(worktrees(&bare, &[]), Vec::new());
    }

    #[test]
    fn answers_an_empty_list_without_a_repository_or_without_git() {
        let plain = TemporaryDir::new();
        assert_eq!(worktrees(&plain.0, &[]), Vec::new());

        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        assert_eq!(list("nitu-missing-git", &main, &[]), Ok(Vec::new()));
    }

    #[test]
    fn fails_when_git_cannot_answer_so_nothing_is_taken_as_gone() {
        let dir = TemporaryDir::new();
        fs::create_dir(dir.0.join(".git")).unwrap();

        assert!(matches!(
            list("git", &dir.0, &[]),
            Err(Failure::GitRunFailed { .. })
        ));
        assert_eq!(
            list("git", &dir.0.join("gone"), &[]),
            Err(Failure::FolderMissing)
        );
    }

    fn new_branch(name: &str, base: &str, remote: bool) -> WorktreeBranch {
        WorktreeBranch::New {
            name: name.to_owned(),
            base: BranchRef {
                name: base.to_owned(),
                remote,
            },
        }
    }

    fn local(name: &str) -> WorktreeBranch {
        WorktreeBranch::Local {
            name: name.to_owned(),
        }
    }

    fn remote(name: &str) -> WorktreeBranch {
        WorktreeBranch::Remote {
            name: name.to_owned(),
        }
    }

    fn create(project: &Path, branch: WorktreeBranch) -> Result<Worktree, Failure> {
        git_add_worktree(project.to_path_buf(), branch).map(|new| new.worktree)
    }

    fn output(dir: &Path, args: &[&str]) -> String {
        read(git("git", dir).args(args))
            .ok()
            .unwrap_or_default()
            .trim()
            .to_owned()
    }

    fn local_branches(dir: &Path) -> String {
        output(dir, &["for-each-ref", "--format=%(refname:short)", "refs/heads"])
    }

    fn with_remote(dir: &Path) -> PathBuf {
        let source = repository(dir, "source");
        run(&source, &["switch", "-qc", "dev/shared"]);
        run(&source, &["commit", "-qm", "shared", "--allow-empty"]);
        run(&source, &["switch", "-q", "main"]);
        run(dir, &["clone", "-q", "source", "repo"]);
        dir.join("repo")
    }

    #[test]
    fn lists_local_and_remote_branches_and_where_they_are_open() {
        let dir = TemporaryDir::new();
        let main = with_remote(&dir.0);
        let other = dir.0.join("other");
        add(&main, &other, &["-b", "dev/open"]);
        run(&main, &["branch", "free"]);
        let branch = |name: &str, is_remote: bool, local: &str, folder: Option<&Path>| Branch {
            name: name.to_owned(),
            remote: is_remote,
            local: local.to_owned(),
            worktree: folder.map(text),
        };

        for project in [&main, &other] {
            assert_eq!(
                git_branches(project.clone()),
                Ok(Branches::Ok {
                    folder: format!("{}.worktrees", text(&main)),
                    current: Some("main".to_owned()),
                    branches: vec![
                        branch("dev/open", false, "dev/open", Some(&other)),
                        branch("free", false, "free", None),
                        branch("main", false, "main", Some(&main)),
                        branch("origin/dev/shared", true, "dev/shared", None),
                        branch("origin/main", true, "main", None),
                    ],
                })
            );
        }
    }

    #[test]
    fn says_why_there_are_no_branches_to_offer() {
        let dir = TemporaryDir::new();
        assert_eq!(git_branches(dir.0.clone()), Ok(Branches::NoRepository));

        run(&dir.0, &["init", "-q"]);
        assert_eq!(git_branches(dir.0.clone()), Ok(Branches::NoCommits));
        assert_eq!(
            create(&dir.0, new_branch("task", "main", false)),
            Err(Failure::RepositoryWithoutCommits)
        );
        assert_eq!(
            branch_list("nitu-missing-git", &dir.0),
            Ok(Branches::NoGit)
        );
    }

    #[test]
    fn creates_a_new_branch_next_to_the_repository() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");

        let made = create(&main.join("app"), new_branch("dev/task", "main", false)).unwrap();

        let folder = dir.0.join("repo.worktrees").join("dev-task");
        assert_eq!(made.root, text(&folder));
        assert_eq!(made.path, text(&folder.join("app")));
        assert_eq!(made.branch.as_deref(), Some("dev/task"));

        let again = create(&folder, new_branch("second", "dev/task", false)).unwrap();
        assert_eq!(again.root, text(&dir.0.join("repo.worktrees").join("second")));
    }

    #[test]
    fn copies_the_included_files_of_the_original_folder() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        fs::write(main.join(".gitignore"), ".env\n").unwrap();
        fs::write(main.join(".worktreeinclude"), ".env\n").unwrap();
        fs::write(main.join(".env"), "original").unwrap();
        let first = create(&main, new_branch("first", "main", false)).unwrap();
        let first = PathBuf::from(first.root);
        fs::write(first.join(".env"), "changed").unwrap();

        let made = git_add_worktree(first, new_branch("second", "main", false)).unwrap();

        let env = PathBuf::from(made.worktree.root).join(".env");
        assert_eq!(fs::read_to_string(env).unwrap(), "original");
        assert_eq!(made.not_copied, []);
    }

    #[test]
    fn copies_what_a_list_with_crlf_and_accents_says() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "mi año");
        fs::write(main.join(".gitignore"), "*.local\r\nconfiguración/\r\n").unwrap();
        fs::write(main.join(".worktreeinclude"), "*.local\r\nconfiguración/\r\n").unwrap();
        fs::create_dir_all(main.join("configuración")).unwrap();
        fs::write(main.join("configuración").join("clave año.txt"), "a").unwrap();
        fs::write(main.join("app").join("uno.local"), "b").unwrap();

        let new = create(&main, new_branch("otra", "main", false)).unwrap();

        let root = Path::new(&new.root);
        assert_eq!(fs::read_to_string(root.join("configuración").join("clave año.txt")).unwrap(), "a");
        assert_eq!(fs::read_to_string(root.join("app").join("uno.local")).unwrap(), "b");
    }

    #[test]
    fn does_not_follow_a_remote_base() {
        let dir = TemporaryDir::new();
        let main = with_remote(&dir.0);

        let made = create(&main, new_branch("task", "origin/dev/shared", true)).unwrap();

        let folder = PathBuf::from(made.root);
        assert_eq!(output(&folder, &["log", "-1", "--format=%s"]), "shared");
        assert_eq!(output(&main, &["config", "--get", "branch.task.merge"]), "");
    }

    #[test]
    fn opens_a_local_branch_and_creates_a_remote_one_following_it() {
        let dir = TemporaryDir::new();
        let main = with_remote(&dir.0);
        run(&main, &["branch", "free"]);

        let free = create(&main, local("free")).unwrap();
        let shared = create(&main, remote("origin/dev/shared")).unwrap();

        assert_eq!(free.branch.as_deref(), Some("free"));
        assert_eq!(shared.branch.as_deref(), Some("dev/shared"));
        assert_eq!(
            output(&main, &["config", "--get", "branch.dev/shared.merge"]),
            "refs/heads/dev/shared"
        );
    }

    #[test]
    fn refuses_a_name_that_is_not_a_branch_name() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        run(&main, &["switch", "-qc", "other"]);
        run(&main, &["switch", "-q", "main"]);

        for name in ["", "two words", "a..b", "-f", "--detach", "-h", "@{-1}", "end/"] {
            for wanted in [new_branch(name, "main", false), local(name)] {
                assert_eq!(create(&main, wanted), Err(Failure::BranchNameInvalid), "{name}");
            }
        }
        assert!(!dir.0.join("repo.worktrees").exists());
    }

    #[test]
    fn refuses_a_branch_that_exists_is_open_or_is_gone() {
        let dir = TemporaryDir::new();
        let main = with_remote(&dir.0);
        let branch = "main".to_owned();

        for wanted in [new_branch("main", "main", false), remote("origin/main")] {
            assert_eq!(
                create(&main, wanted),
                Err(Failure::BranchExists {
                    branch: branch.clone()
                })
            );
        }
        assert_eq!(
            create(&main, local("main")),
            Err(Failure::BranchInUse {
                branch,
                path: text(&main)
            })
        );
        for (wanted, gone) in [
            (local("dev/shared"), "dev/shared"),
            (remote("origin/nope"), "origin/nope"),
        ] {
            assert_eq!(
                create(&main, wanted),
                Err(Failure::BranchGone {
                    branch: gone.to_owned()
                })
            );
        }
        assert_eq!(local_branches(&main), "main");
    }

    #[test]
    fn refuses_a_folder_that_exists_and_leaves_it_alone() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let folder = dir.0.join("repo.worktrees").join("task");
        fs::create_dir_all(&folder).unwrap();

        assert_eq!(
            create(&main, new_branch("task", "main", false)),
            Err(Failure::FolderExists {
                path: text(&folder)
            })
        );
        assert!(folder.is_dir());
        assert_eq!(local_branches(&main), "main");
    }

    #[test]
    fn gives_the_reason_of_git_and_not_its_progress() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");

        let failed = create(&main, new_branch("task", "--detach", false));

        let Err(Failure::WorktreeFailed { cause }) = failed else {
            panic!("{failed:?}");
        };
        let Failure::System { detail } = *cause else {
            panic!("{cause:?}");
        };
        assert!(detail.contains("refs/heads/--detach"), "{detail}");
        assert!(!detail.contains("worktree"), "{detail}");
        assert_eq!(local_branches(&main), "main");
        assert!(!dir.0.join("repo.worktrees").exists());

        assert_eq!(
            reason("a line before\nfatal: no space\n"),
            Failure::system("no space")
        );
        assert_eq!(
            reason("hook\nsays no\n"),
            Failure::system("hook says no")
        );
        assert_eq!(reason(" \n"), Failure::NoReason);
    }

    #[cfg(unix)]
    #[test]
    fn leaves_nothing_half_made_when_creating_fails_late() {
        use std::os::unix::fs::PermissionsExt;

        let dir = TemporaryDir::new();
        let main = with_remote(&dir.0);
        run(&main, &["branch", "free"]);
        let hook = main.join(".git").join("hooks").join("post-checkout");
        fs::create_dir_all(hook.parent().unwrap()).unwrap();
        fs::write(&hook, "#!/bin/sh\necho 'the hook says no' >&2\nexit 1\n").unwrap();
        fs::set_permissions(&hook, fs::Permissions::from_mode(0o755)).unwrap();
        let parent = dir.0.join("repo.worktrees");

        for wanted in [
            new_branch("task", "main", false),
            local("free"),
            remote("origin/dev/shared"),
        ] {
            assert_eq!(
                create(&main, wanted),
                Err(Failure::WorktreeFailed {
                    cause: Box::new(Failure::system("the hook says no"))
                })
            );
            assert!(!parent.exists());
            assert_eq!(local_branches(&main), "free\nmain");
            assert_eq!(worktrees(&main, &[]).len(), 1);
        }
    }

    fn delete(project: &Path, root: &Path, force: bool) -> Result<(), Failure> {
        git_remove_worktree(project.to_path_buf(), root.to_path_buf(), force)
    }

    #[test]
    fn creates_lists_and_removes_with_plain_paths_in_a_folder_with_spaces_and_accents() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "mi código año");
        let plain = |path: &str| !path.starts_with(r"\\?\");

        let new = create(&main, new_branch("dev/café", "main", false)).unwrap();

        let folder = dir.0.join("mi código año.worktrees").join("dev-café");
        assert_eq!(new.root, text(&folder));
        let found = worktrees(&main.join("app"), &[]);
        assert_eq!(found.len(), 2);
        assert!(found.iter().all(|one| plain(&one.path) && plain(&one.root)));
        let Ok(Branches::Ok { folder: parent, branches, .. }) = branch_list("git", &main) else {
            panic!("there are branches");
        };
        assert!(plain(&parent));
        assert!(branches.iter().filter_map(|one| one.worktree.as_deref()).all(plain));
        delete(&main, &folder, false).unwrap();
        assert!(!folder.exists());
    }

    #[test]
    fn creates_a_worktree_for_a_repository_without_an_original_folder() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let bare = dir.0.join("bare.git");
        run(&main, &["clone", "-q", "--bare", ".", bare.to_str().unwrap()]);
        let copy = dir.0.join("copy");
        add(&bare, &copy, &[]);

        let new = create(&copy, new_branch("next", "main", false)).unwrap();

        assert_eq!(new.root, text(&dir.0.join("copy.worktrees").join("next")));
    }

    fn with_worktree(dir: &Path) -> (PathBuf, PathBuf) {
        let project = repository(dir, "code");
        let folder = dir.join("fix");
        add(&project, &folder, &["-b", "fix"]);
        (project, folder)
    }

    #[test]
    fn removes_a_clean_worktree_with_its_ignored_files_and_keeps_the_branch() {
        let dir = TemporaryDir::new();
        let (project, folder) = with_worktree(&dir.0);
        fs::write(project.join(".git").join("info").join("exclude"), ".env\n").unwrap();
        fs::write(folder.join(".env"), "A=1").unwrap();

        delete(&project.join("app"), &folder, false).unwrap();

        assert!(!folder.exists());
        assert!(local_branches(&project).contains("fix"));
        assert_eq!(worktrees(&project, &[]).len(), 1);
    }

    #[test]
    fn removes_a_worktree_from_inside_itself() {
        let dir = TemporaryDir::new();
        let (project, folder) = with_worktree(&dir.0);

        delete(&folder.join("app"), &folder, false).unwrap();

        assert!(!folder.exists());
        assert!(project.join("app").join("main.ts").exists());
    }

    #[test]
    fn removes_changes_only_when_forced_even_if_git_is_set_to_hide_them() {
        let dir = TemporaryDir::new();
        let (project, folder) = with_worktree(&dir.0);
        run(&project, &["config", "status.showUntrackedFiles", "no"]);
        fs::write(folder.join("new.txt"), "new").unwrap();

        let refused = delete(&project, &folder, false);

        assert!(matches!(refused, Err(Failure::WorktreeNotRemoved { .. })));
        assert!(folder.join("new.txt").exists());
        delete(&project, &folder, true).unwrap();
        assert!(!folder.exists());
    }

    fn add_submodule(repository: &Path, folder: &Path) {
        let library = self::repository(folder, "library");
        run(
            repository,
            &["-c", "protocol.file.allow=always", "submodule", "--quiet", "add", &text(&library), "lib"],
        );
        run(repository, &["commit", "-qm", "submodule"]);
    }

    fn update_submodules(root: &Path) {
        run(
            root,
            &["-c", "protocol.file.allow=always", "submodule", "--quiet", "update", "--init"],
        );
    }

    #[test]
    fn removes_a_worktree_with_submodules_only_when_forced() {
        let dir = TemporaryDir::new();
        let project = repository(&dir.0, "code");
        add_submodule(&project, &dir.0);
        let root = dir.0.join("fix");
        add(&project, &root, &["-b", "fix"]);

        assert!(!git_worktree_has_submodules(root.clone()).unwrap());
        update_submodules(&root);
        assert!(git_worktree_has_submodules(root.clone()).unwrap());
        assert!(matches!(
            delete(&project, &root, false),
            Err(Failure::WorktreeNotRemoved { .. })
        ));
        run(&root, &["submodule", "--quiet", "deinit", "--all"]);
        assert!(git_worktree_has_submodules(root.clone()).unwrap());

        delete(&project, &root, true).unwrap();

        assert!(!root.exists());
        assert!(local_branches(&project).contains("fix"));
    }

    #[test]
    fn counts_a_repository_recorded_inside_as_a_submodule() {
        let dir = TemporaryDir::new();
        let (_, root) = with_worktree(&dir.0);
        let inner = repository(&root, "inner");

        assert!(!git_worktree_has_submodules(root.clone()).unwrap());
        run(&root, &["add", &text(&inner)]);

        assert!(git_worktree_has_submodules(root).unwrap());
    }

    #[test]
    fn never_forces_a_locked_worktree() {
        let dir = TemporaryDir::new();
        let (project, folder) = with_worktree(&dir.0);
        run(&project, &["worktree", "lock", "--reason", "on a stick", folder.to_str().unwrap()]);

        let refused = delete(&project, &folder, true);

        assert_eq!(
            refused,
            Err(Failure::WorktreeLocked {
                reason: "on a stick".to_owned()
            })
        );
        assert!(folder.join("app").join("main.ts").exists());
    }

    #[test]
    fn never_removes_the_original_folder_or_a_folder_of_something_else() {
        let dir = TemporaryDir::new();
        let (project, folder) = with_worktree(&dir.0);
        let other = repository(&dir.0, "other");
        let foreign = dir.0.join("foreign");
        add(&other, &foreign, &["-b", "foreign"]);
        let plain = dir.0.join("plain");
        fs::create_dir(&plain).unwrap();

        for root in [&project, &other, &foreign, &plain, &folder.join("app"), &dir.0] {
            assert_eq!(delete(&project, root, true), Err(Failure::NotAWorktree));
        }
        assert_eq!(delete(&folder, &project, true), Err(Failure::NotAWorktree));
        for kept in [&project, &other, &foreign, &plain, &folder] {
            assert!(kept.exists());
        }
    }

    #[test]
    fn does_not_remove_a_worktree_that_holds_another_one() {
        let dir = TemporaryDir::new();
        let (project, folder) = with_worktree(&dir.0);
        let inner = folder.join("inner");
        add(&project, &inner, &["-b", "inner"]);

        let refused = delete(&project, &folder, true);

        assert!(matches!(refused, Err(Failure::WorktreeHoldsRepository { .. })));
        assert!(inner.join("app").join("main.ts").exists());
    }

    fn join_folder(target: &Path, link: &Path) {
        #[cfg(windows)]
        crate::windows::files::links::junction(target, link).unwrap();
        #[cfg(unix)]
        std::os::unix::fs::symlink(target, link).unwrap();
    }

    fn outside(dir: &Path) -> PathBuf {
        let outside = dir.join("de fuera");
        fs::create_dir_all(outside.join("sub")).unwrap();
        fs::write(outside.join("main.ts"), "main").unwrap();
        fs::write(outside.join("sub").join("b.txt"), "b").unwrap();
        outside
    }

    fn intact(outside: &Path) {
        assert_eq!(fs::read_to_string(outside.join("main.ts")).unwrap(), "main");
        assert_eq!(fs::read_to_string(outside.join("sub").join("b.txt")).unwrap(), "b");
    }

    fn link_outside(worktree: &Path, outside: &Path) {
        fs::create_dir_all(worktree.join("deep")).unwrap();
        join_folder(outside, &worktree.join("node_modules"));
        join_folder(outside, &worktree.join("deep").join("joined"));
        #[cfg(windows)]
        let _ = std::os::windows::fs::symlink_dir(outside, worktree.join("linked"));
        #[cfg(unix)]
        std::os::unix::fs::symlink(outside, worktree.join("linked")).unwrap();
    }

    fn ignore_node_modules(project: &Path) {
        let exclude = project.join(".git").join("info").join("exclude");
        fs::write(exclude, "node_modules\n").unwrap();
    }

    #[test]
    fn removing_a_worktree_deletes_nothing_behind_its_junctions_and_links() {
        let dir = TemporaryDir::new();
        let outside = outside(&dir.0);
        let (project, folder) = with_worktree(&dir.0);
        ignore_node_modules(&project);
        link_outside(&folder, &outside);

        assert!(delete(&project, &folder, false).is_err());
        intact(&outside);
        delete(&project, &folder, true).unwrap();

        intact(&outside);
        assert!(folder.symlink_metadata().is_err());
        assert_eq!(worktrees(&project, &[]).len(), 1);
    }

    #[test]
    fn removing_without_force_leaves_no_ignored_junction_behind() {
        let dir = TemporaryDir::new();
        let outside = outside(&dir.0);
        let (project, folder) = with_worktree(&dir.0);
        ignore_node_modules(&project);
        join_folder(&outside, &folder.join("node_modules"));

        delete(&project, &folder, false).unwrap();

        intact(&outside);
        assert!(folder.symlink_metadata().is_err());
    }

    #[test]
    fn removing_deletes_nothing_behind_a_tracked_folder_turned_into_a_junction() {
        let dir = TemporaryDir::new();
        let outside = outside(&dir.0);
        let (project, folder) = with_worktree(&dir.0);
        fs::remove_dir_all(folder.join("app")).unwrap();
        join_folder(&outside, &folder.join("app"));

        delete(&project, &folder, true).unwrap();

        intact(&outside);
        assert!(folder.symlink_metadata().is_err());
    }

    #[test]
    fn undoing_a_failed_creation_deletes_nothing_behind_its_junctions() {
        let dir = TemporaryDir::new();
        let outside = outside(&dir.0);
        let (project, folder) = with_worktree(&dir.0);
        link_outside(&folder, &outside);

        undo_add("git", &project, &folder, Some("fix"));

        intact(&outside);
        assert!(folder.symlink_metadata().is_err());
        assert_eq!(local_branches(&project), "main");
    }

    #[cfg(windows)]
    fn held(file: &Path) -> fs::File {
        use std::os::windows::fs::OpenOptionsExt;
        const SHARE_READ: u32 = 1;
        fs::OpenOptions::new().read(true).share_mode(SHARE_READ).open(file).unwrap()
    }

    #[cfg(windows)]
    #[test]
    fn deletes_nothing_of_a_worktree_that_another_program_is_using() {
        let dir = TemporaryDir::new();
        let (project, folder) = with_worktree(&dir.0);
        let file = held(&folder.join("app").join("main.ts"));

        let refused = delete(&project, &folder, true);

        assert_eq!(refused, Err(Failure::FolderInUse { programs: Vec::new() }));
        assert!(folder.join(".git").is_file());
        drop(file);
        delete(&project, &folder, false).unwrap();
        assert!(folder.symlink_metadata().is_err());
    }

    #[cfg(windows)]
    #[test]
    fn can_try_again_when_git_leaves_a_worktree_half_removed() {
        let dir = TemporaryDir::new();
        let outside = outside(&dir.0);
        let (project, folder) = with_worktree(&dir.0);
        join_folder(&outside, &folder.join("node_modules"));
        let file = held(&folder.join("app").join("main.ts"));
        let common = shared_git_folder(&project).unwrap();

        let half = remove_folder("git", &common, &folder, true);

        assert!(matches!(half, Err(Failure::WorktreeNotRemoved { .. })));
        assert_eq!(worktrees(&project, &[]).len(), 2);
        intact(&outside);
        drop(file);
        delete(&project, &folder, true).unwrap();
        intact(&outside);
        assert!(folder.symlink_metadata().is_err());
    }

    #[cfg(windows)]
    #[test]
    fn brings_back_a_worktree_left_with_the_name_of_the_check() {
        let dir = TemporaryDir::new();
        let (project, folder) = with_worktree(&dir.0);
        fs::rename(&folder, dir.0.join("fix.nitu-closing")).unwrap();

        let found = worktrees(&project, &[]);

        assert!(!found[1].missing);
        assert!(folder.join(".git").is_file());
    }

    #[cfg(windows)]
    #[test]
    fn creates_and_removes_a_worktree_with_paths_of_more_than_260_letters() {
        let dir = TemporaryDir::new();
        let main = repository(&dir.0, "repo");
        let deep: PathBuf = std::iter::repeat_n("una carpeta larga de año", 10).collect();
        fs::create_dir_all(main.join(&deep)).unwrap();
        fs::write(main.join(&deep).join("archivo.txt"), "largo").unwrap();
        run(&main, &["-c", "core.longpaths=true", "add", "-A"]);
        run(&main, &["commit", "-qm", "long"]);

        let new = create(&main, new_branch("larga", "main", false)).unwrap();

        let file = Path::new(&new.root).join(&deep).join("archivo.txt");
        assert!(file.as_os_str().len() > 260);
        assert_eq!(fs::read_to_string(&file).unwrap(), "largo");
        delete(&main, Path::new(&new.root), false).unwrap();
        assert!(Path::new(&new.root).symlink_metadata().is_err());
    }

}
