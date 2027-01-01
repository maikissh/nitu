use std::collections::{BTreeMap, HashSet};
use std::fs;
use std::io::{ErrorKind, Read, Write};
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Output, Stdio};

use serde::Serialize;

use crate::system::failure::Failure;
use crate::git::repository::repository_root;

const GIT: &str = "git";
const DIFF: [&str; 5] = ["diff", "--no-ext-diff", "--no-textconv", "--no-color", "--numstat"];
const PATCH: [&str; 5] = [
    "diff",
    "--no-ext-diff",
    "--no-textconv",
    "--no-color",
    "--unified=100000000",
];
const MAX_COUNTED_SIZE: u64 = 1024 * 1024;
const MAX_DIFF_SIZE: u64 = 10 * 1024 * 1024;

#[derive(Debug, PartialEq, Serialize)]
pub struct GitChange {
    path: String,
    kind: &'static str,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct LineCount {
    added: u64,
    removed: u64,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ListedChange {
    path: String,
    previous_path: Option<String>,
    kind: &'static str,
    lines: Option<LineCount>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum ChangeList {
    Ok { changes: Vec<ListedChange> },
    NoRepository,
    NoGit,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum DiffContent {
    Diff { text: String },
    Unchanged,
    NotText,
    TooLarge,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct FileDiff {
    deleted: bool,
    #[serde(flatten)]
    content: DiffContent,
}

pub(crate) enum GitError {
    Missing,
    Failed(String),
}

#[tauri::command(async)]
pub fn git_changes(path: PathBuf) -> Result<Vec<GitChange>, Failure> {
    let Some(root) = repository_root(&path) else {
        return Ok(Vec::new());
    };
    let output = git(GIT, root)
        .args(["status", "--porcelain=v1", "-z", "--untracked-files=normal"])
        .output()
        .map_err(|error| Failure::GitRunFailed {
            cause: Box::new(error.into()),
        })?;
    if !output.status.success() {
        return Err(Failure::ChangesUnreadable);
    }
    Ok(parse(root, &String::from_utf8_lossy(&output.stdout)))
}

#[tauri::command(async)]
pub fn git_change_list(path: PathBuf) -> Result<ChangeList, Failure> {
    change_list(GIT, &path)
}

#[tauri::command(async)]
pub fn git_init(path: PathBuf) -> Result<(), Failure> {
    init_repository(GIT, &path)
}

#[tauri::command(async)]
pub fn git_file_diff(
    project: PathBuf,
    path: PathBuf,
    previous_path: Option<PathBuf>,
) -> Result<FileDiff, Failure> {
    if repository_root(&project).is_none() {
        return Err(Failure::NotARepository);
    }
    let outside = || Failure::FileOutsideProject;
    let relative = inside(&project, &path).ok_or_else(outside)?;
    let previous = match &previous_path {
        Some(previous) => Some(inside(&project, previous).ok_or_else(outside)?),
        None => None,
    };
    file_diff(GIT, &project, &path, &relative, previous.as_deref()).map_err(|error| match error {
        GitError::Missing => Failure::ProgramMissing {
            program: GIT.to_owned(),
        },
        GitError::Failed(reason) => Failure::DiffFailed {
            cause: Box::new(Failure::system(reason)),
        },
    })
}

fn inside(project: &Path, path: &Path) -> Option<String> {
    let parts = path
        .strip_prefix(project)
        .ok()?
        .components()
        .map(|part| match part {
            Component::Normal(name) => name.to_str(),
            _ => None,
        })
        .collect::<Option<Vec<_>>>()?;
    let folder = path.ancestors().skip(1).find(|folder| folder.exists())?;
    let real = fs::canonicalize(folder).ok()?;
    if parts.is_empty() || !real.starts_with(fs::canonicalize(project).ok()?) {
        return None;
    }
    Some(parts.join("/"))
}

fn committed_size(
    program: &str,
    folder: &Path,
    base: &str,
    relative: &str,
) -> Result<Option<u64>, GitError> {
    let output = git(program, folder)
        .args(["cat-file", "-s", &format!("{base}:./{relative}")])
        .output()
        .map_err(run_failed)?;
    Ok(output
        .status
        .success()
        .then(|| String::from_utf8_lossy(&output.stdout).trim().parse().ok())
        .flatten())
}

fn file_diff(
    program: &str,
    folder: &Path,
    path: &Path,
    relative: &str,
    previous: Option<&str>,
) -> Result<FileDiff, GitError> {
    let base = last_commit(program, folder)?;
    let previous = match previous {
        Some(previous) if committed_size(program, folder, &base, previous)?.is_some() => {
            Some(previous)
        }
        _ => None,
    };
    let source = previous.unwrap_or(relative);
    let committed = committed_size(program, folder, &base, source)?;
    let disk = fs::symlink_metadata(path).ok();
    let deleted = disk.is_none();
    let answer = |content| Ok(FileDiff { deleted, content });
    let size = disk
        .as_ref()
        .filter(|disk| disk.is_file())
        .map_or(0, |disk| disk.len());
    if size.max(committed.unwrap_or(0)) > MAX_DIFF_SIZE {
        return answer(DiffContent::TooLarge);
    }
    let indexed = !read(git(program, folder).args([
        "--literal-pathspecs",
        "ls-files",
        "-z",
        "--",
        relative,
    ]))?
    .is_empty();
    let compare = || compared_patch(program, folder, &base, committed.map(|_| source), path);
    let patch = if indexed || deleted {
        let mut command = git(program, folder);
        command
            .arg("--literal-pathspecs")
            .args(PATCH)
            .args(["-M", base.as_str(), "--", relative])
            .args(previous);
        let output = command.output().map_err(run_failed)?;
        if !output.status.success() {
            return Err(exit_failed(&output));
        }
        let sections = output
            .stdout
            .split(|&byte| byte == b'\n')
            .filter(|line| line.starts_with(b"diff --git "))
            .count();
        if previous.is_some() && sections > 1 && !deleted {
            compare()?
        } else {
            output.stdout
        }
    } else if disk.is_some_and(|disk| disk.is_dir()) {
        return answer(DiffContent::NotText);
    } else {
        compare()?
    };
    let Ok(text) = String::from_utf8(patch) else {
        return answer(DiffContent::NotText);
    };
    if text.lines().any(|line| line.starts_with("Binary files ")) {
        return answer(DiffContent::NotText);
    }
    if text.lines().any(|line| line.starts_with("@@")) {
        return answer(DiffContent::Diff { text });
    }
    if committed.is_some() != deleted {
        return answer(DiffContent::Unchanged);
    }
    answer(DiffContent::Diff { text: String::new() })
}

fn compared_patch(
    program: &str,
    folder: &Path,
    base: &str,
    committed: Option<&str>,
    path: &Path,
) -> Result<Vec<u8>, GitError> {
    let before = match committed {
        Some(relative) => {
            let output = git(program, folder)
                .args(["cat-file", "blob", &format!("{base}:./{relative}")])
                .output()
                .map_err(run_failed)?;
            if !output.status.success() {
                return Err(exit_failed(&output));
            }
            output.stdout
        }
        None => Vec::new(),
    };
    let output = no_index_diff(program, folder, &PATCH, &before, path)?;
    match output.status.code() {
        Some(0 | 1) => Ok(output.stdout),
        _ => Err(exit_failed(&output)),
    }
}

fn no_index_diff(
    program: &str,
    folder: &Path,
    options: &[&str],
    before: &[u8],
    path: &Path,
) -> Result<Output, GitError> {
    let mut command = git(program, folder);
    command.args(options);
    #[cfg(windows)]
    command.arg("--ignore-cr-at-eol");
    let mut child = command
        .args(["--no-index", "--", "-"])
        .arg(path)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(run_failed)?;
    if let Some(mut input) = child.stdin.take() {
        input.write_all(before).map_err(run_failed)?;
    }
    child.wait_with_output().map_err(run_failed)
}

pub(crate) fn git_command(program: &str) -> Command {
    #[cfg(target_os = "macos")]
    return crate::macos::git::command(program);
    #[cfg(not(target_os = "macos"))]
    crate::system::environment::command(program)
}

pub(crate) fn git(program: &str, folder: &Path) -> Command {
    let mut command = git_command(program);
    command
        .arg("-C")
        .arg(folder)
        .args(["-c", "core.fsmonitor=false", "--no-optional-locks"]);
    #[cfg(windows)]
    {
        crate::windows::files::folders::long_paths(&mut command);
        crate::windows::system::processes::in_own_group(&mut command);
    }
    command
}

fn init_repository(program: &str, folder: &Path) -> Result<(), Failure> {
    if !folder.is_dir() {
        return Err(Failure::FolderMissing);
    }
    if repository_root(folder).is_some() {
        return Ok(());
    }
    read(git(program, folder).args(["init", "--quiet"]))
        .map(drop)
        .map_err(|error| match error {
            GitError::Missing => Failure::ProgramMissing {
                program: program.to_owned(),
            },
            GitError::Failed(reason) => Failure::CreateFailed {
                cause: Box::new(Failure::system(reason)),
            },
        })
}

fn change_list(program: &str, folder: &Path) -> Result<ChangeList, Failure> {
    if repository_root(folder).is_none() {
        return Ok(ChangeList::NoRepository);
    }
    match list_changes(program, folder) {
        Ok(changes) => Ok(ChangeList::Ok { changes }),
        Err(GitError::Missing) => Ok(ChangeList::NoGit),
        Err(GitError::Failed(reason)) => Err(Failure::ChangesFailed {
            cause: Box::new(Failure::system(reason)),
        }),
    }
}

fn run_failed(error: std::io::Error) -> GitError {
    if error.kind() == ErrorKind::NotFound {
        GitError::Missing
    } else {
        GitError::Failed(error.to_string())
    }
}

fn exit_failed(output: &Output) -> GitError {
    let error = String::from_utf8_lossy(&output.stderr);
    GitError::Failed(error.lines().next().unwrap_or_default().to_owned())
}

pub(crate) fn read(command: &mut Command) -> Result<String, GitError> {
    let output = command.output().map_err(run_failed)?;
    if !output.status.success() {
        return Err(exit_failed(&output));
    }
    Ok(String::from_utf8_lossy(&output.stdout).into_owned())
}

fn last_commit(program: &str, folder: &Path) -> Result<String, GitError> {
    let head = git(program, folder)
        .args(["rev-parse", "--verify", "--quiet", "HEAD"])
        .output()
        .map_err(run_failed)?;
    if head.status.success() {
        return Ok("HEAD".to_owned());
    }
    let empty = read(git(program, folder).args(["hash-object", "-t", "tree", "--stdin"]))?;
    Ok(empty.trim().to_owned())
}

#[derive(Default)]
struct Entry {
    committed: bool,
    previous: Option<String>,
    compare_apart: bool,
}

fn entries(status: &str) -> BTreeMap<String, Entry> {
    let mut entries: BTreeMap<String, Entry> = BTreeMap::new();
    let mut untracked = Vec::new();
    let mut moved_away = HashSet::new();
    let mut records = status.split('\0');
    while let Some(record) = records.next() {
        let (Some(code), Some(path)) = (record.get(..2), record.get(3..)) else {
            continue;
        };
        if code == "??" {
            untracked.push(path.to_owned());
            continue;
        }
        let previous = if code.contains(['R', 'C']) {
            records.next().map(str::to_owned)
        } else {
            None
        };
        if code == "RD" {
            if let Some(previous) = previous {
                entries.entry(previous).or_default().committed = true;
            }
            continue;
        }
        let previous = previous.filter(|_| code.contains('R'));
        if let Some(previous) = &previous {
            moved_away.insert(previous.clone());
        }
        let added = code.starts_with('A') && code != "AU" && code != "AA";
        let unknown = matches!(code, "DD" | "UA" | "DU" | " A" | " C") || code.starts_with('C');
        let entry = entries.entry(path.to_owned()).or_default();
        entry.committed = !(added || unknown || previous.is_some());
        entry.previous = previous;
    }
    for path in untracked {
        let replaces = entries.contains_key(&path) || moved_away.contains(&path);
        let entry = entries.entry(path).or_default();
        entry.committed |= replaces;
        entry.compare_apart = replaces;
    }
    entries
}

fn list_changes(program: &str, folder: &Path) -> Result<Vec<ListedChange>, GitError> {
    let prefix = read(git(program, folder).args(["rev-parse", "--show-prefix"]))?;
    let prefix = prefix.trim_end_matches(['\n', '\r']);
    let status = read(git(program, folder).args([
        "status",
        "--porcelain=v1",
        "-z",
        "--untracked-files=all",
        "--renames",
        "--",
        ".",
    ]))?;
    let base = last_commit(program, folder)?;
    let numstat = read(
        git(program, folder)
            .args(DIFF)
            .args(["-z", "-M", "--no-relative", base.as_str(), "--", "."]),
    )?;
    let counts = line_counts(&numstat);
    let absolute = |relative: &str| -> PathBuf {
        let relative = relative.strip_prefix(prefix).unwrap_or(relative);
        folder.join(relative).components().collect()
    };
    let mut changes = Vec::new();
    for (relative, entry) in entries(&status) {
        let path = absolute(&relative);
        let on_disk = fs::symlink_metadata(&path).is_ok();
        let kind = match (entry.committed || entry.previous.is_some(), on_disk) {
            (true, true) => "modified",
            (true, false) if entry.previous.is_none() => "deleted",
            (false, true) => "new",
            _ => continue,
        };
        let lines = if entry.compare_apart {
            compared_lines(program, folder, &relative, &path)?
        } else {
            match counts.get(relative.as_str()) {
                Some(lines) => *lines,
                None if kind == "new" => added_lines(&path),
                None => Some(LineCount { added: 0, removed: 0 }),
            }
        };
        changes.push(ListedChange {
            path: path.to_string_lossy().into_owned(),
            previous_path: entry
                .previous
                .map(|previous| absolute(&previous).to_string_lossy().into_owned()),
            kind,
            lines,
        });
    }
    Ok(changes)
}

fn count(added: &str, removed: &str) -> Option<LineCount> {
    Some(LineCount {
        added: added.parse().ok()?,
        removed: removed.parse().ok()?,
    })
}

fn line_counts(numstat: &str) -> BTreeMap<&str, Option<LineCount>> {
    let mut counts: BTreeMap<&str, Option<LineCount>> = BTreeMap::new();
    let mut records = numstat.split('\0');
    while let Some(record) = records.next() {
        let mut fields = record.splitn(3, '\t');
        let (Some(added), Some(removed), Some(path)) = (fields.next(), fields.next(), fields.next())
        else {
            continue;
        };
        let path = if path.is_empty() {
            records.next();
            records.next().unwrap_or_default()
        } else {
            path
        };
        let lines = count(added, removed);
        let known = counts.entry(path).or_insert(lines);
        if let (Some(known), Some(lines)) = (known.as_mut(), lines)
            && lines.added + lines.removed > known.added + known.removed
        {
            *known = lines;
        }
    }
    counts
}

fn added_lines(path: &Path) -> Option<LineCount> {
    let metadata = fs::symlink_metadata(path).ok()?;
    if metadata.is_symlink() {
        return Some(LineCount { added: 1, removed: 0 });
    }
    if !metadata.is_file() || metadata.len() > MAX_COUNTED_SIZE {
        return None;
    }
    let mut bytes = Vec::new();
    fs::File::open(path)
        .ok()?
        .take(MAX_COUNTED_SIZE)
        .read_to_end(&mut bytes)
        .ok()?;
    if bytes.contains(&0) {
        return None;
    }
    let complete = bytes.iter().filter(|&&byte| byte == b'\n').count() as u64;
    let open = bytes.last().is_some_and(|&byte| byte != b'\n');
    Some(LineCount {
        added: complete + u64::from(open),
        removed: 0,
    })
}

fn compared_lines(
    program: &str,
    folder: &Path,
    relative: &str,
    path: &Path,
) -> Result<Option<LineCount>, GitError> {
    if !fs::symlink_metadata(path).is_ok_and(|metadata| metadata.is_file()) {
        return Ok(None);
    }
    let committed = git(program, folder)
        .args(["cat-file", "blob", &format!("HEAD:{relative}")])
        .output()
        .map_err(run_failed)?;
    if !committed.status.success() {
        return Ok(None);
    }
    let output = no_index_diff(program, folder, &DIFF, &committed.stdout, path)?;
    match output.status.code() {
        Some(0) => Ok(Some(LineCount { added: 0, removed: 0 })),
        Some(1) => {
            let numstat = String::from_utf8_lossy(&output.stdout);
            let mut fields = numstat.splitn(3, '\t');
            Ok(count(
                fields.next().unwrap_or_default(),
                fields.next().unwrap_or_default(),
            ))
        }
        _ => Err(exit_failed(&output)),
    }
}

fn parse(root: &Path, status: &str) -> Vec<GitChange> {
    let mut entries = status.split('\0');
    let mut changes = Vec::new();
    while let Some(entry) = entries.next() {
        let (Some(code), Some(relative)) = (entry.get(..2), entry.get(3..)) else {
            continue;
        };
        if code.contains(['R', 'C']) {
            entries.next();
        }
        let kind = if code == "??" || code.starts_with('A') {
            "new"
        } else if code.contains('D') {
            "deleted"
        } else {
            "modified"
        };
        let path: PathBuf = root.join(relative).components().collect();
        changes.push(GitChange {
            path: path.to_string_lossy().into_owned(),
            kind,
        });
    }
    changes
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn git(dir: &Path, args: &[&str]) {
        let status = crate::system::environment::command("git").arg("-C").arg(dir).args(args).output().unwrap();
        assert!(status.status.success());
    }

    fn change(dir: &Path, name: &str, kind: &'static str) -> GitChange {
        let path: PathBuf = dir.join(name).components().collect();
        GitChange {
            path: path.to_string_lossy().into_owned(),
            kind,
        }
    }

    #[test]
    fn reports_modified_and_new_files_but_not_the_ignored_ones() {
        let dir = TemporaryDir::new();
        git(&dir.0, &["init", "-q"]);
        git(&dir.0, &["config", "user.email", "test@example.com"]);
        git(&dir.0, &["config", "user.name", "test"]);
        fs::write(dir.0.join("a.txt"), "a").unwrap();
        fs::write(dir.0.join(".gitignore"), "skip.txt\n").unwrap();
        git(&dir.0, &["add", "."]);
        git(&dir.0, &["commit", "-qm", "first"]);
        fs::write(dir.0.join("a.txt"), "changed").unwrap();
        fs::create_dir(dir.0.join("new")).unwrap();
        fs::write(dir.0.join("new").join("b.txt"), "b").unwrap();
        fs::write(dir.0.join("skip.txt"), "x").unwrap();

        assert_eq!(
            git_changes(dir.0.clone()).unwrap(),
            vec![change(&dir.0, "a.txt", "modified"), change(&dir.0, "new", "new")]
        );
    }

    #[test]
    fn skips_the_previous_name_of_a_renamed_file() {
        let root = Path::new("/code");

        assert_eq!(
            parse(root, "R  new name.txt\0old.txt\0 D gone.txt\0"),
            vec![
                change(root, "new name.txt", "modified"),
                change(root, "gone.txt", "deleted")
            ]
        );
    }

    fn repository() -> TemporaryDir {
        let dir = TemporaryDir::new();
        git(&dir.0, &["init", "-q", "-b", "main"]);
        git(&dir.0, &["config", "user.email", "test@example.com"]);
        git(&dir.0, &["config", "user.name", "test"]);
        git(&dir.0, &["config", "core.autocrlf", "false"]);
        dir
    }

    fn write(dir: &Path, name: &str, contents: impl AsRef<[u8]>) {
        let path = dir.join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, contents).unwrap();
    }

    fn commit(dir: &Path) {
        git(dir, &["add", "-A"]);
        git(dir, &["commit", "-qm", "step"]);
    }

    type Listed = (String, &'static str, Option<(u64, u64)>, Option<String>);

    fn listed(dir: &Path) -> Vec<Listed> {
        let ChangeList::Ok { changes } = git_change_list(dir.to_path_buf()).unwrap() else {
            panic!("not a list");
        };
        let relative = |path: &str| {
            Path::new(path)
                .strip_prefix(dir)
                .unwrap()
                .to_string_lossy()
                .replace('\\', "/")
        };
        changes
            .into_iter()
            .map(|change| {
                (
                    relative(&change.path),
                    change.kind,
                    change.lines.map(|lines| (lines.added, lines.removed)),
                    change.previous_path.as_deref().map(relative),
                )
            })
            .collect()
    }

    fn row(
        path: &str,
        kind: &'static str,
        lines: Option<(u64, u64)>,
    ) -> Listed {
        (path.to_owned(), kind, lines, None)
    }

    #[test]
    fn lists_modified_new_and_deleted_files_with_their_lines() {
        let dir = repository();
        write(&dir.0, "a.txt", "one\ntwo\n");
        write(&dir.0, "gone.txt", "1\n2\n3\n");
        write(&dir.0, ".gitignore", "skip.txt\n");
        commit(&dir.0);
        write(&dir.0, "a.txt", "one\nTWO\nthree\n");
        fs::remove_file(dir.0.join("gone.txt")).unwrap();
        write(&dir.0, "new/b.txt", "b\nc");
        write(&dir.0, "new/deep/c.txt", "");
        write(&dir.0, "skip.txt", "x");

        assert_eq!(
            listed(&dir.0),
            vec![
                row("a.txt", "modified", Some((2, 1))),
                row("gone.txt", "deleted", Some((0, 3))),
                row("new/b.txt", "new", Some((2, 0))),
                row("new/deep/c.txt", "new", Some((0, 0))),
            ]
        );
    }

    #[cfg(windows)]
    #[test]
    fn does_not_take_a_path_over_260_letters_for_deleted() {
        let dir = TemporaryDir::new();
        let folder = "d".repeat(100);
        let deep = dir.0.join(&folder).join(&folder).join(&folder);
        fs::create_dir_all(&deep).unwrap();
        fs::write(deep.join("file.txt"), "a\n").unwrap();
        git(&dir.0, &["init", "-q", "-b", "main"]);
        git(&dir.0, &["config", "user.email", "test@example.com"]);
        git(&dir.0, &["config", "user.name", "test"]);
        git(&dir.0, &["config", "core.longpaths", "false"]);
        git(&dir.0, &["-c", "core.longpaths=true", "add", "."]);
        git(&dir.0, &["commit", "-qm", "first"]);

        assert!(git_changes(dir.0.clone()).unwrap().is_empty());
        assert!(list_changes(GIT, &dir.0).is_ok_and(|changes| changes.is_empty()));
    }

    #[cfg(windows)]
    #[test]
    fn compares_a_modified_file_over_260_letters() {
        let dir = TemporaryDir::new();
        let folder = "d".repeat(100);
        let relative = format!("{folder}/{folder}/{folder}/file.txt");
        let file = dir.0.join(&folder).join(&folder).join(&folder).join("file.txt");
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(&file, "a\n").unwrap();
        git(&dir.0, &["init", "-q", "-b", "main"]);
        git(&dir.0, &["config", "user.email", "test@example.com"]);
        git(&dir.0, &["config", "user.name", "test"]);
        git(&dir.0, &["config", "core.autocrlf", "false"]);
        git(&dir.0, &["config", "core.longpaths", "false"]);
        git(&dir.0, &["-c", "core.longpaths=true", "add", "."]);
        git(&dir.0, &["commit", "-qm", "first"]);
        fs::write(&file, "a\nb\n").unwrap();

        assert_eq!(listed(&dir.0), vec![row(&relative, "modified", Some((1, 0)))]);
        let diff = diff_of(&dir.0, &relative, None);
        assert!(!diff.deleted);
        assert!(matches!(diff.content, DiffContent::Diff { text } if text.contains("\n+b\n")));
    }

    #[test]
    fn keeps_the_previous_name_of_a_file_moved_with_git() {
        let dir = repository();
        write(&dir.0, "old.txt", "1\n2\n3\n4\n5\n");
        commit(&dir.0);
        git(&dir.0, &["mv", "old.txt", "new name.txt"]);
        write(&dir.0, "new name.txt", "1\n2\n3\n4\n5\n6\n");

        assert_eq!(
            listed(&dir.0),
            vec![(
                "new name.txt".to_owned(),
                "modified",
                Some((1, 0)),
                Some("old.txt".to_owned())
            )]
        );
    }

    #[test]
    fn lists_the_old_name_as_deleted_when_the_moved_file_is_removed() {
        let dir = repository();
        write(&dir.0, "old.txt", "1\n2\n");
        commit(&dir.0);
        git(&dir.0, &["mv", "old.txt", "new.txt"]);
        fs::remove_file(dir.0.join("new.txt")).unwrap();

        assert_eq!(listed(&dir.0), vec![row("old.txt", "deleted", Some((0, 2)))]);
    }

    #[test]
    fn lists_a_path_once_whatever_is_staged() {
        let dir = repository();
        write(&dir.0, "kept.txt", "1\n2\n");
        commit(&dir.0);
        git(&dir.0, &["rm", "-q", "--cached", "kept.txt"]);
        write(&dir.0, "kept.txt", "1\n2\n3\n");
        write(&dir.0, "passing.txt", "x\n");
        git(&dir.0, &["add", "passing.txt"]);
        fs::remove_file(dir.0.join("passing.txt")).unwrap();

        assert_eq!(listed(&dir.0), vec![row("kept.txt", "modified", Some((1, 0)))]);
    }

    #[test]
    fn gives_no_lines_for_binary_or_very_large_files() {
        let dir = repository();
        write(&dir.0, "image.bin", [0u8, 1, 2]);
        commit(&dir.0);
        write(&dir.0, "image.bin", [0u8, 9]);
        write(&dir.0, "other.bin", [0u8]);
        write(&dir.0, "huge.txt", vec![b'a'; MAX_COUNTED_SIZE as usize + 1]);

        assert_eq!(
            listed(&dir.0),
            vec![
                row("huge.txt", "new", None),
                row("image.bin", "modified", None),
                row("other.bin", "new", None),
            ]
        );
    }

    #[test]
    fn keeps_names_with_spaces_and_accents() {
        let dir = repository();
        write(&dir.0, "año nuevo/canción uno.txt", "a\n");
        commit(&dir.0);
        write(&dir.0, "año nuevo/canción uno.txt", "b\n");

        assert_eq!(
            listed(&dir.0),
            vec![row("año nuevo/canción uno.txt", "modified", Some((1, 1)))]
        );
    }

    #[test]
    fn lists_everything_as_new_before_the_first_commit() {
        let dir = repository();
        write(&dir.0, "staged.txt", "a\n");
        git(&dir.0, &["add", "staged.txt"]);
        write(&dir.0, "loose.txt", "b\nc\n");

        assert_eq!(
            listed(&dir.0),
            vec![
                row("loose.txt", "new", Some((2, 0))),
                row("staged.txt", "new", Some((1, 0))),
            ]
        );
    }

    #[test]
    fn lists_only_what_is_inside_a_project_that_is_a_subfolder() {
        let dir = repository();
        write(&dir.0, "app/a.txt", "a\n");
        write(&dir.0, "outside.txt", "a\n");
        commit(&dir.0);
        write(&dir.0, "app/a.txt", "b\n");
        write(&dir.0, "app/new.txt", "n\n");
        write(&dir.0, "outside.txt", "b\n");
        write(&dir.0, "loose.txt", "b\n");

        assert_eq!(
            listed(&dir.0.join("app")),
            vec![
                row("a.txt", "modified", Some((1, 1))),
                row("new.txt", "new", Some((1, 0))),
            ]
        );
    }

    #[test]
    fn lists_a_file_with_a_merge_conflict_once_as_modified() {
        let dir = repository();
        write(&dir.0, "a.txt", "base\n");
        commit(&dir.0);
        git(&dir.0, &["checkout", "-qb", "other"]);
        write(&dir.0, "a.txt", "theirs\n");
        commit(&dir.0);
        git(&dir.0, &["checkout", "-q", "main"]);
        write(&dir.0, "a.txt", "ours\n");
        commit(&dir.0);
        let merge = crate::system::environment::command("git").arg("-C").arg(&dir.0).args(["merge", "other"]).output().unwrap();
        assert!(!merge.status.success());

        assert_eq!(listed(&dir.0), vec![row("a.txt", "modified", Some((4, 0)))]);
    }

    #[test]
    fn tells_apart_no_repository_no_git_and_a_failure() {
        let plain = TemporaryDir::new();
        assert_eq!(git_change_list(plain.0.clone()).unwrap(), ChangeList::NoRepository);

        let dir = repository();
        assert_eq!(change_list("nitu-missing-git", &dir.0).unwrap(), ChangeList::NoGit);

        fs::write(dir.0.join(".git").join("index"), "broken").unwrap();
        let failure = git_change_list(dir.0.clone()).unwrap_err();
        assert!(matches!(
            failure,
            Failure::ChangesFailed { cause } if matches!(&*cause, Failure::System { detail } if !detail.is_empty())
        ));
    }

    fn diff_of(dir: &Path, name: &str, previous: Option<&str>) -> FileDiff {
        git_file_diff(
            dir.to_path_buf(),
            dir.join(name),
            previous.map(|previous| dir.join(previous)),
        )
        .unwrap()
    }

    fn patch_of(diff: FileDiff) -> String {
        let DiffContent::Diff { text } = diff.content else {
            panic!("not a diff: {:?}", diff.content);
        };
        text[text.find("@@").unwrap_or(text.len())..].to_owned()
    }

    #[cfg(windows)]
    #[test]
    fn shows_only_the_changed_lines_of_files_with_crlf() {
        for stored_with_crlf in [false, true] {
            let dir = repository();
            let path = &dir.0;
            let autocrlf = if stored_with_crlf { "false" } else { "true" };
            git(path, &["config", "core.autocrlf", autocrlf]);
            for name in ["edited", "moved", "split", "unstaged"] {
                write(path, name, format!("{name}\r\ntwo\r\nthree\r\nfour\r\n"));
            }
            commit(path);
            git(path, &["config", "core.autocrlf", "true"]);

            write(path, "edited", "edited\r\nTWO\r\nthree\r\nfour\r\n");
            git(path, &["mv", "moved", "renamed"]);
            write(path, "renamed", "moved\r\nTWO\r\nthree\r\nfour\r\n");
            git(path, &["mv", "split", "apart"]);
            write(path, "split", "split\r\nTWO\r\nthree\r\nfour\r\n");
            git(path, &["rm", "-q", "--cached", "unstaged"]);
            write(path, "unstaged", "unstaged\r\nTWO\r\nthree\r\nfour\r\n");
            write(path, "new", "one\r\ntwo\r\n");

            for (name, _, lines, _) in listed(path) {
                let expected = match name.as_str() {
                    "apart" => (0, 0),
                    "new" => (2, 0),
                    _ => (1, 1),
                };
                assert_eq!(lines, Some(expected), "{name}, CRLF stored: {stored_with_crlf}");
            }
            let changed = |name, previous| {
                patch_of(diff_of(path, name, previous))
                    .lines()
                    .filter(|line| line.starts_with(['+', '-']))
                    .map(|line| line.trim_end().to_owned())
                    .collect::<Vec<_>>()
            };
            for (name, previous) in
                [("edited", None), ("renamed", Some("moved")), ("split", None), ("unstaged", None)]
            {
                assert_eq!(changed(name, previous), ["-two", "+TWO"], "{name}, {stored_with_crlf}");
            }
            assert_eq!(changed("new", None), ["+one", "+two"]);
        }
    }

    #[test]
    fn gives_the_whole_file_as_context_of_a_modified_file() {
        let dir = repository();
        let lines: String = (1..=40).map(|number| format!("{number}\n")).collect();
        write(&dir.0, "a.txt", &lines);
        commit(&dir.0);
        write(&dir.0, "a.txt", lines.replace("20\n", "twenty\n"));

        let diff = diff_of(&dir.0, "a.txt", None);

        assert!(!diff.deleted);
        let patch = patch_of(diff);
        assert!(patch.starts_with("@@ -1,40 +1,40 @@\n 1\n"));
        assert!(patch.contains("-20\n+twenty\n 21\n"));
        assert!(patch.ends_with(" 40\n"));
    }

    #[test]
    fn gives_every_line_of_an_untracked_or_just_added_file() {
        let dir = repository();
        write(&dir.0, "kept.txt", "k\n");
        commit(&dir.0);
        write(&dir.0, "new/loose [1].txt", "a\nb\n");
        write(&dir.0, "staged.txt", "c\n");
        git(&dir.0, &["add", "staged.txt"]);
        write(&dir.0, "empty.txt", "");

        assert_eq!(patch_of(diff_of(&dir.0, "new/loose [1].txt", None)), "@@ -0,0 +1,2 @@\n+a\n+b\n");
        assert_eq!(patch_of(diff_of(&dir.0, "staged.txt", None)), "@@ -0,0 +1 @@\n+c\n");
        assert_eq!(patch_of(diff_of(&dir.0, "empty.txt", None)), "");
    }

    #[test]
    fn works_before_the_first_commit() {
        let dir = repository();
        write(&dir.0, "staged.txt", "a\n");
        git(&dir.0, &["add", "staged.txt"]);
        write(&dir.0, "loose.txt", "b\n");

        assert_eq!(patch_of(diff_of(&dir.0, "staged.txt", None)), "@@ -0,0 +1 @@\n+a\n");
        assert_eq!(patch_of(diff_of(&dir.0, "loose.txt", None)), "@@ -0,0 +1 @@\n+b\n");
    }

    #[test]
    fn gives_the_removed_lines_of_a_deleted_file() {
        let dir = repository();
        write(&dir.0, "plain.txt", "1\n2\n");
        write(&dir.0, "staged.txt", "3\n");
        commit(&dir.0);
        fs::remove_file(dir.0.join("plain.txt")).unwrap();
        git(&dir.0, &["rm", "-q", "staged.txt"]);

        let diff = diff_of(&dir.0, "plain.txt", None);
        assert!(diff.deleted);
        assert_eq!(patch_of(diff), "@@ -1,2 +0,0 @@\n-1\n-2\n");
        assert_eq!(patch_of(diff_of(&dir.0, "staged.txt", None)), "@@ -1 +0,0 @@\n-3\n");
    }

    #[test]
    fn compares_a_renamed_file_with_its_previous_name() {
        let dir = repository();
        write(&dir.0, "old.txt", "1\n2\n3\n4\n5\n");
        write(&dir.0, "same.txt", "s\n");
        commit(&dir.0);
        git(&dir.0, &["mv", "old.txt", "new name.txt"]);
        git(&dir.0, &["mv", "same.txt", "moved.txt"]);
        write(&dir.0, "new name.txt", "1\n2\n3\n4\n5\n6\n");

        assert_eq!(
            patch_of(diff_of(&dir.0, "new name.txt", Some("old.txt"))),
            "@@ -1,5 +1,6 @@\n 1\n 2\n 3\n 4\n 5\n+6\n"
        );
        assert_eq!(diff_of(&dir.0, "moved.txt", Some("same.txt")).content, DiffContent::Unchanged);

        write(&dir.0, "new name.txt", "all\nother\n");
        assert_eq!(
            patch_of(diff_of(&dir.0, "new name.txt", Some("old.txt"))),
            "@@ -1,5 +1,2 @@\n-1\n-2\n-3\n-4\n-5\n+all\n+other\n"
        );
    }

    #[test]
    fn compares_a_file_removed_only_from_the_index_with_the_disk() {
        let dir = repository();
        write(&dir.0, "kept.txt", "1\n2\n");
        commit(&dir.0);
        git(&dir.0, &["rm", "-q", "--cached", "kept.txt"]);
        write(&dir.0, "kept.txt", "1\n2\n3\n");

        assert_eq!(patch_of(diff_of(&dir.0, "kept.txt", None)), "@@ -1,2 +1,3 @@\n 1\n 2\n+3\n");
    }

    #[test]
    fn marks_a_missing_final_line_break_and_keeps_crlf() {
        let dir = repository();
        write(&dir.0, "open.txt", "a\nb");
        write(&dir.0, "windows.txt", "a\r\nb\r\n");
        commit(&dir.0);
        write(&dir.0, "open.txt", "a\nc");
        write(&dir.0, "windows.txt", "a\r\nc\r\n");

        assert_eq!(
            patch_of(diff_of(&dir.0, "open.txt", None)),
            "@@ -1,2 +1,2 @@\n a\n-b\n\\ No newline at end of file\n+c\n\\ No newline at end of file\n"
        );
        assert_eq!(
            patch_of(diff_of(&dir.0, "windows.txt", None)),
            "@@ -1,2 +1,2 @@\n a\r\n-b\r\n+c\r\n"
        );
    }

    #[test]
    fn shows_a_merge_conflict_as_added_lines_around_ours() {
        let dir = repository();
        write(&dir.0, "a.txt", "base\n");
        commit(&dir.0);
        git(&dir.0, &["checkout", "-qb", "other"]);
        write(&dir.0, "a.txt", "theirs\n");
        commit(&dir.0);
        git(&dir.0, &["checkout", "-q", "main"]);
        write(&dir.0, "a.txt", "ours\n");
        commit(&dir.0);
        let merge = crate::system::environment::command("git").arg("-C").arg(&dir.0).args(["merge", "other"]).output().unwrap();
        assert!(!merge.status.success());

        assert_eq!(
            patch_of(diff_of(&dir.0, "a.txt", None)),
            "@@ -1 +1,5 @@\n+<<<<<<< HEAD\n ours\n+=======\n+theirs\n+>>>>>>> other\n"
        );
    }

    #[test]
    fn says_when_there_is_nothing_new_it_is_not_text_or_too_large() {
        let dir = repository();
        write(&dir.0, "a.txt", "a\n");
        write(&dir.0, "image.bin", [0u8, 1]);
        write(&dir.0, "latin.txt", "a\n");
        write(&dir.0, "shrunk.txt", vec![b'a'; MAX_DIFF_SIZE as usize + 1]);
        commit(&dir.0);
        write(&dir.0, "image.bin", [0u8, 2]);
        write(&dir.0, "loose.bin", [0u8]);
        write(&dir.0, "latin.txt", [0xe9u8, b'\n']);
        write(&dir.0, "huge.txt", vec![b'a'; MAX_DIFF_SIZE as usize + 1]);
        write(&dir.0, "shrunk.txt", "a\n");

        let content = |name: &str| diff_of(&dir.0, name, None).content;
        assert_eq!(content("a.txt"), DiffContent::Unchanged);
        assert_eq!(content("image.bin"), DiffContent::NotText);
        assert_eq!(content("loose.bin"), DiffContent::NotText);
        assert_eq!(content("latin.txt"), DiffContent::NotText);
        assert_eq!(content("huge.txt"), DiffContent::TooLarge);
        assert_eq!(content("shrunk.txt"), DiffContent::TooLarge);
    }

    #[test]
    fn works_in_a_project_that_is_a_subfolder() {
        let dir = repository();
        write(&dir.0, "app/a.txt", "a\n");
        commit(&dir.0);
        write(&dir.0, "app/a.txt", "b\n");

        assert_eq!(patch_of(diff_of(&dir.0.join("app"), "a.txt", None)), "@@ -1 +1 @@\n-a\n+b\n");
    }

    #[test]
    fn rejects_paths_outside_the_project_and_reports_git_failures() {
        let dir = repository();
        write(&dir.0, "app/a.txt", "a\n");
        write(&dir.0, "outside.txt", "secret\n");
        let app = dir.0.join("app");
        let ask = |path: PathBuf, previous| git_file_diff(app.clone(), path, previous);

        assert!(ask(dir.0.join("outside.txt"), None).is_err());
        assert!(ask(app.join("..").join("outside.txt"), None).is_err());
        assert!(ask(app.join("a.txt"), Some(dir.0.join("outside.txt"))).is_err());
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(&dir.0, app.join("up")).unwrap();
            assert!(ask(app.join("up").join("outside.txt"), None).is_err());
        }
        let plain = TemporaryDir::new();
        assert!(git_file_diff(plain.0.clone(), plain.0.join("a"), None).is_err());
        fs::write(dir.0.join(".git").join("index"), "broken").unwrap();
        let failure = ask(app.join("a.txt"), None).unwrap_err();
        assert!(matches!(
            failure,
            Failure::DiffFailed { cause } if matches!(&*cause, Failure::System { detail } if !detail.is_empty())
        ));
    }

    #[test]
    fn has_no_changes_outside_a_repository() {
        let dir = TemporaryDir::new();

        assert_eq!(git_changes(dir.0.clone()).unwrap(), Vec::new());
    }

    #[test]
    fn creates_a_repository_without_adding_files() {
        let dir = TemporaryDir::new();
        fs::write(dir.0.join("a.txt"), "a").unwrap();

        git_init(dir.0.clone()).unwrap();

        assert!(dir.0.join(".git").join("HEAD").is_file());
        assert_eq!(fs::read_dir(&dir.0).unwrap().count(), 2);
        assert_eq!(git_changes(dir.0.clone()).unwrap(), vec![change(&dir.0, "a.txt", "new")]);
    }

    #[test]
    fn creates_a_repository_in_a_path_with_spaces() {
        let dir = TemporaryDir::new();
        let folder = dir.0.join("my project");
        fs::create_dir(&folder).unwrap();

        git_init(folder.clone()).unwrap();

        assert!(folder.join(".git").join("HEAD").is_file());
    }

    #[test]
    fn leaves_a_folder_that_is_already_in_a_repository() {
        let dir = repository();
        let folder = dir.0.join("src");
        fs::create_dir(&folder).unwrap();
        let head = fs::read_to_string(dir.0.join(".git").join("HEAD")).unwrap();

        git_init(dir.0.clone()).unwrap();
        git_init(folder.clone()).unwrap();

        assert!(!folder.join(".git").exists());
        assert_eq!(fs::read_to_string(dir.0.join(".git").join("HEAD")).unwrap(), head);
    }

    #[test]
    fn does_not_create_a_folder_that_is_missing() {
        let dir = TemporaryDir::new();
        let folder = dir.0.join("gone");

        assert_eq!(git_init(folder.clone()), Err(Failure::FolderMissing));
        assert!(!folder.exists());
    }

    #[test]
    fn says_that_git_is_missing_when_creating_a_repository() {
        let dir = TemporaryDir::new();

        assert_eq!(
            init_repository("nitu-missing-git", &dir.0),
            Err(Failure::ProgramMissing {
                program: "nitu-missing-git".to_owned()
            })
        );
    }

    #[cfg(unix)]
    #[test]
    fn gives_the_reason_when_git_cannot_create_the_repository() {
        let dir = TemporaryDir::new();
        fs::write(dir.0.join("file"), "").unwrap();
        std::os::unix::fs::symlink("file/child", dir.0.join(".git")).unwrap();

        let Err(Failure::CreateFailed { cause }) = git_init(dir.0.clone()) else {
            panic!("it did not fail");
        };
        assert!(matches!(*cause, Failure::System { detail } if !detail.is_empty()));
    }
}
